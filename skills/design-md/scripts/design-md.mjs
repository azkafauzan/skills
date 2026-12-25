#!/usr/bin/env node
/**
 * design_md.mjs <command> [path] [--dry-run]
 *
 *   scan  [root]        repo layout, packages, theme files, DESIGN.md files (JSON)
 *   merge <DESIGN.md>   print the effective document (resolves `extends`)
 *   check [root]        lint every DESIGN.md (override files are linted merged)
 *   sync  [root]        write tokens into theme CSS as described by design.sync.json
 *
 * Exit codes: 0 ok, 1 error, 2 (`sync --dry-run` only) theme code differs.
 *
 * The first run of merge/check/sync installs a pinned @google/design.md into the
 * OS temp dir, so the user's package.json and lockfile are never touched.
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { execFileSync } from "node:child_process"
import { createRequire } from "node:module"
import { pathToFileURL } from "node:url"

const VERSION = process.env.DESIGN_MD_VERSION || "0.5.0"
const SKIP = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "out",
  ".next",
  ".turbo",
  ".nuxt",
  ".svelte-kit",
  "coverage",
  "vendor",
  "target",
  ".venv",
  "Pods",
])
const SECTIONS = [
  ["Overview", "Brand & Style"],
  ["Colors"],
  ["Typography"],
  ["Layout", "Layout & Spacing"],
  ["Elevation & Depth", "Elevation"],
  ["Shapes"],
  ["Motion & Micro-interaction", "Motion & Micro-interactions", "Motion"],
  ["Voice & Content Strategy"],
  ["Components"],
  ["Do's and Don'ts"],
]
// Tailwind v4: --spacing-md would also change what max-w-md / w-md mean.
const CONTAINER_NAMES = new Set([
  "3xs",
  "2xs",
  "xs",
  "sm",
  "md",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
  "5xl",
  "6xl",
  "7xl",
])
const START =
  "/* design-md:start (generated from DESIGN.md, do not edit by hand) */"
const END = "/* design-md:end */"

class Fail extends Error {}
const fail = (msg) => {
  throw new Fail(msg)
}
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v)
const read = (f) => fs.readFileSync(f, "utf8")

let YAML, lint
async function loadDeps() {
  const cache = path.join(os.tmpdir(), `design-md-skill-${VERSION}`)
  const pkg = path.join(cache, "node_modules", "@google", "design.md")
  if (!fs.existsSync(path.join(pkg, "package.json"))) {
    const win = process.platform === "win32"
    fs.mkdirSync(cache, { recursive: true })
    execFileSync(
      win ? "npm.cmd" : "npm",
      [
        "install",
        "--prefix",
        win ? `"${cache}"` : cache,
        "--no-audit",
        "--no-fund",
        `@google/design.md@${VERSION}`,
      ],
      { stdio: ["ignore", "ignore", "inherit"], shell: win },
    )
  }
  YAML = createRequire(path.join(pkg, "package.json"))("yaml")
  ;({ lint } = await import(
    pathToFileURL(path.join(pkg, "dist", "linter", "index.js"))
  ))
}

// ---------- discovery ----------
function walk(root, visit, depth = 0, nested = []) {
  if (depth > 8) return nested
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, e.name)
    if (e.isDirectory()) {
      if (SKIP.has(e.name)) continue
      // A nested .git means submodule or separate repo: report it, don't touch it.
      if (fs.existsSync(path.join(full, ".git"))) {
        nested.push(full)
        continue
      }
      walk(full, visit, depth + 1, nested)
    } else if (e.isFile()) visit(full)
  }
  return nested
}

const designFiles = (root) => {
  const found = []
  walk(root, (f) => {
    if (path.basename(f) === "DESIGN.md") found.push(f)
  })
  return found.sort()
}

function scan(root) {
  const manifests =
    /^(package\.json|pubspec\.yaml|Package\.swift|build\.gradle(\.kts)?|composer\.json|pyproject\.toml)$/
  const packages = [],
    themes = [],
    designs = []
  const nested = walk(root, (f) => {
    const name = path.basename(f),
      rel = path.relative(root, f)
    if (name === "DESIGN.md") designs.push(rel)
    if (manifests.test(name))
      packages.push({ dir: path.dirname(rel), manifest: name })
    if (
      /^tailwind\.config\.[cm]?[jt]s$/.test(name) ||
      name === "components.json" ||
      /^(theme\.(ts|js|dart)|Theme\.(kt|swift)|colors\.xml)$/.test(name)
    )
      themes.push(rel)
    if (
      /\.(css|scss)$/.test(name) &&
      !name.includes(".min.") &&
      fs.statSync(f).size < 500_000
    ) {
      if (/@theme|@import\s+["']tailwindcss|:root[^{]*\{[^}]*--/.test(read(f)))
        themes.push(rel)
    }
  })
  const markers = [
    "pnpm-workspace.yaml",
    "turbo.json",
    "nx.json",
    "lerna.json",
    "rush.json",
    "melos.yaml",
    "go.work",
  ].filter((m) => fs.existsSync(path.join(root, m)))
  const has = (f, re) =>
    fs.existsSync(path.join(root, f)) && re.test(read(path.join(root, f)))
  if (has("package.json", /"workspaces"\s*:/))
    markers.push("package.json#workspaces")
  if (has("Cargo.toml", /^\[workspace\]/m)) markers.push("Cargo.toml#workspace")
  return {
    root: path.resolve(root),
    layout: markers.length
      ? "monorepo"
      : "single-repo (verify: several manifests may still mean monorepo)",
    markers,
    packages,
    themeFiles: themes,
    designFiles: designs,
    nestedRepos: nested.map((d) => path.relative(root, d)),
  }
}

// ---------- parsing and merging ----------
function parseDoc(file) {
  let body = read(file)
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
  const tokens = {}
  const addYaml = (src) => {
    const data = YAML.parse(src) ?? {}
    if (!isObj(data)) fail(`${file}: a YAML block is not a mapping`)
    for (const [k, v] of Object.entries(data)) {
      if (k in tokens) fail(`${file}: duplicate top-level key "${k}"`)
      tokens[k] = v
    }
  }
  const fm = body.match(/^---\n([\s\S]*?)\n---[ \t]*(\n|$)/)
  if (fm) {
    addYaml(fm[1])
    body = body.slice(fm[0].length)
  }

  const sections = []
  let current = { heading: null, lines: [] },
    fence = null,
    yaml = null
  for (const line of body.split("\n")) {
    const m = line.match(/^\s*(`{3,}|~{3,})\s*(\S*)/)
    if (fence) {
      const closes =
        m && m[1][0] === fence[0] && m[1].length >= fence.length && !m[2]
      if (closes && yaml) {
        addYaml(yaml.join("\n"))
        yaml = null
        fence = null
        continue
      }
      ;(yaml ?? current.lines).push(line)
      if (closes) fence = null
      continue
    }
    if (m) {
      fence = m[1]
      if (/^ya?ml$/i.test(m[2])) yaml = []
      else current.lines.push(line)
      continue
    }
    const h = line.match(/^##\s+(.+?)\s*$/)
    if (h) {
      sections.push(current)
      current = { heading: h[1], lines: [] }
      continue
    }
    current.lines.push(line)
  }
  sections.push(current)
  return { file: path.resolve(file), tokens, sections }
}

function loadChain(file, seen = new Set()) {
  const abs = path.resolve(file)
  if (seen.has(abs)) fail(`extends cycle at ${abs}`)
  seen.add(abs)
  const doc = parseDoc(abs)
  if (!doc.tokens.extends) return [doc]
  const base = path.resolve(path.dirname(abs), doc.tokens.extends)
  if (!fs.existsSync(base)) fail(`${abs}: extends target not found: ${base}`)
  return [...loadChain(base, seen), doc]
}

// JSON-merge-patch semantics: maps merge, scalars replace, null deletes.
function deepMerge(a, b) {
  if (!isObj(a) || !isObj(b)) return b
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) {
    if (v === null) delete out[k]
    else out[k] = k in out ? deepMerge(out[k], v) : v
  }
  return out
}

function effective(file) {
  const chain = loadChain(file)
  const leaf = chain.at(-1)
  const tokens = chain.reduce((acc, d) => deepMerge(acc, d.tokens), {})
  delete tokens.extends
  const canonical = (h) => SECTIONS.find((s) => s.includes(h))?.[0] ?? h
  const parts = new Map()
  for (const doc of chain) {
    const inherited = doc !== leaf,
      seen = new Set()
    for (const s of doc.sections) {
      if (!s.heading) continue
      const key = canonical(s.heading)
      if (seen.has(key)) fail(`${doc.file}: duplicate section "${key}"`)
      seen.add(key)
      let text = s.lines.join("\n").trim()
      // Inherited @refs resolve from the base dir; keep them as plain paths.
      if (inherited) {
        text = text.replace(
          /`@([^\s`#]+\.\w+)(#[^\s`]*)?`/g,
          (_, p, frag = "") => {
            const rel = path.relative(
              path.dirname(leaf.file),
              path.resolve(path.dirname(doc.file), p),
            )
            return `\`${rel.split(path.sep).join("/")}${frag}\``
          },
        )
      }
      if (!parts.has(key)) parts.set(key, [])
      parts.get(key).push(text)
    }
  }
  const rank = (k) => {
    const i = SECTIONS.findIndex((s) => s[0] === k)
    return i < 0 ? 99 : i
  }
  const body = [...parts.keys()]
    .sort((a, b) => rank(a) - rank(b))
    .map((k) => {
      const [first, ...rest] = parts.get(k)
      return [
        `## ${k}`,
        first,
        ...rest.map((t) => `### Overrides\n\n${t}`),
      ].join("\n\n")
    })
  const title = leaf.sections[0].lines.join("\n").trim()
  const md = `---\n${YAML.stringify(tokens)}---\n\n${[title, ...body].filter(Boolean).join("\n\n")}\n`
  return { chain, leaf, tokens, md }
}

// ---------- lint ----------
function check(root) {
  let errors = 0
  const files = designFiles(root)
  if (!files.length) fail(`no DESIGN.md under ${root}`)
  for (const file of files) {
    const rel = path.relative(root, file)
    try {
      const eff = effective(file)
      const content = eff.chain.length > 1 ? eff.md : read(file)
      const report = lint(content, { baseDir: path.dirname(file) })
      errors += report.summary.errors
      console.log(
        `${rel}${eff.chain.length > 1 ? " (merged)" : ""}: ` +
          `${report.summary.errors} errors, ${report.summary.warnings} warnings`,
      )
      for (const f of report.findings) {
        if (f.severity !== "info")
          console.log(`  [${f.severity}] ${f.path ?? ""} ${f.message}`)
      }
    } catch (e) {
      errors++
      console.log(`${rel}: ${e.message}`)
    }
  }
  return errors ? 1 : 0
}

// ---------- sync ----------
const getPath = (obj, dotted) => dotted.split(".").reduce((o, k) => o?.[k], obj)
function resolve(tokens, value, seen = new Set()) {
  if (typeof value !== "string") return value
  const m = value.match(/^\{([^}]+)\}$/)
  if (!m) return value
  if (seen.has(m[1])) fail(`reference cycle: ${value}`)
  const next = getPath(tokens, m[1])
  if (next === undefined) fail(`broken reference ${value}`)
  return resolve(tokens, next, seen.add(m[1]))
}

function leaves(node, isLeaf, prefix = []) {
  return Object.entries(node ?? {}).flatMap(([k, v]) =>
    isObj(v) && !isLeaf(v)
      ? leaves(v, isLeaf, [...prefix, k])
      : [[[...prefix, k], v]],
  )
}

const GENERIC =
  /^(serif|sans-serif|monospace|system-ui|cursive|ui-[a-z-]+|inherit)$/
const family = (v) => (/[,"'(]/.test(v) || GENERIC.test(v) ? v : `"${v}"`)

function generate(tokens, target) {
  const tw = (target.format ?? "tailwind-v4") === "tailwind-v4"
  const theme = [],
    root = [],
    dark = [],
    inline = [],
    notes = []
  const themed = tw ? theme : root
  const val = (v) => resolve(tokens, v)

  const modes = new Map()
  for (const [p, v] of leaves(tokens.colors, () => false)) {
    const mode = p[0] === "light" || p[0] === "dark" ? p[0] : "base"
    const name = (mode === "base" ? p : p.slice(1)).join("-")
    modes.set(name, { ...modes.get(name), [mode]: val(v) })
  }
  for (const [name, m] of modes) {
    if (m.base !== undefined && m.light !== undefined)
      fail(`colors.${name} and colors.light.${name} both set`)
    const light = m.light ?? m.base
    if (m.light === undefined && m.dark === undefined) {
      themed.push([`--color-${name}`, light])
      continue
    }
    const v = tw ? `--ds-color-${name}` : `--color-${name}`
    if (light !== undefined) root.push([v, light])
    else notes.push(`color "${name}" has a dark value only`)
    if (m.dark !== undefined) dark.push([v, m.dark])
    if (tw) inline.push([`--color-${name}`, `var(${v})`])
  }

  const typoProps = [
    "fontFamily",
    "fontSize",
    "fontWeight",
    "lineHeight",
    "letterSpacing",
  ]
  const isTypo = (o) =>
    [...typoProps, "fontFeature", "fontVariation"].some((k) => k in o)
  for (const [p, raw] of leaves(tokens.typography, isTypo)) {
    const n = p.join("-"),
      t = val(raw)
    if (t.fontFamily) themed.push([`--font-${n}`, family(val(t.fontFamily))])
    if (t.fontSize) themed.push([`--text-${n}`, val(t.fontSize)])
    for (const [key, suffix] of [
      ["lineHeight", "line-height"],
      ["letterSpacing", "letter-spacing"],
      ["fontWeight", "font-weight"],
    ]) {
      if (t[key] !== undefined)
        themed.push([`--text-${n}--${suffix}`, val(t[key])])
    }
    if (t.fontFeature || t.fontVariation)
      notes.push(`typography.${n}: fontFeature/fontVariation not emitted`)
  }
  for (const [p, v] of leaves(tokens.rounded, () => false))
    themed.push([`--radius-${p.join("-")}`, val(v)])
  for (const [p, raw] of leaves(tokens.spacing, () => false)) {
    let n = p.join("-")
    const v = val(raw)
    if (typeof v === "number") {
      root.push([`--layout-${n}`, v])
      continue
    }
    if (tw && CONTAINER_NAMES.has(n)) n = `space-${n}`
    themed.push([`--spacing-${n}`, v])
  }
  if (
    tw &&
    Object.keys(tokens.spacing ?? {}).some((k) => CONTAINER_NAMES.has(k))
  ) {
    notes.push(
      "spacing names that collide with container sizes are emitted as space-* (e.g. p-space-md)",
    )
  }
  for (const [n, m] of Object.entries(tokens.motion ?? {})) {
    if (m.timingFunction) themed.push([`--ease-${n}`, val(m.timingFunction)])
    if (m.duration) root.push([`--duration-${n}`, val(m.duration)])
    if (m.delay) root.push([`--delay-${n}`, val(m.delay)])
  }

  const block = (selector, decls, pad = "") =>
    decls.length
      ? `${pad}${selector} {\n${decls.map(([k, v]) => `${pad}  ${k}: ${v};`).join("\n")}\n${pad}}`
      : ""
  const sel = target.darkSelector ?? ".dark"
  const darkCss = !dark.length
    ? ""
    : sel.startsWith("@media")
      ? `${sel} {\n${block(":root", dark, "  ")}\n}`
      : block(sel, dark)
  const css = [
    START,
    block("@theme", theme),
    block(":root", root),
    darkCss,
    block("@theme inline", inline),
    END,
  ]
    .filter(Boolean)
    .join("\n")
  return { css, notes }
}

// Blank out comments and string contents without shifting any offsets.
const mask = (css) =>
  css.replace(
    /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g,
    (s) =>
      s[0] === "/"
        ? s.replace(/[^\n]/g, " ")
        : s[0] + "x".repeat(s.length - 2) + s[0],
  )

function cssBlocks(masked) {
  const blocks = [],
    stack = []
  let last = 0
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i]
    if (c === "{") {
      const selector = masked.slice(last, i).trim().replace(/\s+/g, " ")
      stack.push({
        selector,
        start: i + 1,
        parents: stack.map((b) => b.selector),
        children: [],
      })
    } else if (c === "}" && stack.length) {
      const b = stack.pop()
      b.end = i
      stack.at(-1)?.children.push(b)
      blocks.push(b)
    }
    if (c === "{" || c === "}" || c === ";") last = i + 1
  }
  return blocks
}

function applyMap(css, tokens, target, report) {
  const masked = mask(css)
  const darkSel = target.darkSelector ?? ".dark"
  const blocks = cssBlocks(masked)
  const plain = (b) => b.parents.every((p) => p.startsWith("@layer"))
  const lightBlocks = blocks.filter(
    (b) => plain(b) && /^(:root|@theme( inline| static)?)$/.test(b.selector),
  )
  const darkBlocks = blocks.filter((b) =>
    darkSel.startsWith("@media")
      ? b.selector === ":root" && b.parents.includes(darkSel)
      : b.selector === darkSel && plain(b),
  )
  const edits = new Map()
  for (const [token, vars] of Object.entries(target.map ?? {})) {
    const raw = getPath(tokens, token)
    if (raw === undefined) fail(`map: token "${token}" does not exist`)
    let value = resolve(tokens, raw)
    if (isObj(value)) fail(`map: "${token}" is a group; map a single value`)
    if (token.endsWith(".fontFamily")) value = family(value)
    const isDark = token.split(".").includes("dark")
    for (const name of [vars].flat()) {
      let hits = 0
      for (const b of isDark ? darkBlocks : lightBlocks) {
        const re = new RegExp(
          `(?<![\\w-])${name.replace(/[^\w-]/g, "\\$&")}\\s*:`,
          "g",
        )
        re.lastIndex = b.start
        for (let m; (m = re.exec(masked)) && m.index < b.end; ) {
          if (b.children.some((ch) => m.index >= ch.start && m.index < ch.end))
            continue
          let s = re.lastIndex,
            e = s
          while (e < b.end && masked[e] !== ";") e++
          while (s < e && /\s/.test(masked[s])) s++
          while (e > s && /\s/.test(masked[e - 1])) e--
          hits++
          const old = css.slice(s, e)
          if (old !== String(value)) {
            edits.set(s, { e, value: String(value) })
            report.push(`${b.selector} ${name}: ${old} -> ${value}  (${token})`)
          }
        }
      }
      if (!hits)
        fail(
          `map: ${name} is not declared in the ${isDark ? darkSel : ":root/@theme"} block`,
        )
    }
  }
  return [...edits]
    .sort((a, b) => b[0] - a[0])
    .reduce(
      (out, [s, { e, value }]) => out.slice(0, s) + value + out.slice(e),
      css,
    )
}

function applyBlock(css, tokens, target, report) {
  const gen = generate(tokens, target)
  const a = css.indexOf(START),
    z = css.indexOf(END)
  if (a < 0 !== z < 0 || z < a)
    fail("design-md markers are broken; restore both or remove both")
  const old = a < 0 ? "" : css.slice(a, z + END.length)
  if (old === gen.css) return css
  const lines = (s) =>
    new Set(
      s
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.startsWith("--")),
    )
  const before = lines(old),
    after = lines(gen.css)
  for (const l of before) if (!after.has(l)) report.push(`- ${l}`)
  for (const l of after) if (!before.has(l)) report.push(`+ ${l}`)
  if (!report.length) report.push("block structure changed")
  report.push(...gen.notes.map((n) => `note: ${n}`))
  if (a >= 0) return css.slice(0, a) + gen.css + css.slice(z + END.length)
  return `${css}${css && !css.endsWith("\n") ? "\n" : ""}${css ? "\n" : ""}${gen.css}\n`
}

function sync(root, dryRun) {
  const jobs = [],
    owners = new Map()
  for (const file of designFiles(root)) {
    const cfg = path.join(path.dirname(file), "design.sync.json")
    if (!fs.existsSync(cfg)) {
      console.log(
        `${path.relative(root, file)}: no design.sync.json, not synced`,
      )
      continue
    }
    for (const target of JSON.parse(read(cfg)).targets ?? []) {
      const out = path.resolve(path.dirname(file), target.file)
      if (owners.has(out))
        fail(`${out} is targeted by both ${owners.get(out)} and ${file}`)
      owners.set(out, file)
      jobs.push({ file, out, target })
    }
  }
  // Compute everything first so one bad target leaves no file half-synced.
  const results = jobs.map(({ file, out, target }) => {
    const mode = target.mode ?? "block"
    if (mode === "map" && !fs.existsSync(out))
      fail(`map target missing: ${out}`)
    const css = fs.existsSync(out) ? read(out) : ""
    const report = []
    const next = (mode === "map" ? applyMap : applyBlock)(
      css,
      effective(file).tokens,
      target,
      report,
    )
    return { out, css, next, report }
  })
  let pending = 0
  for (const { out, css, next, report } of results) {
    const rel = path.relative(root, out)
    if (next === css) {
      console.log(`${rel}: in sync`)
      continue
    }
    pending++
    if (!dryRun) {
      fs.mkdirSync(path.dirname(out), { recursive: true })
      fs.writeFileSync(out, next)
    }
    console.log(`${rel}: ${dryRun ? "differs" : "updated"}`)
    for (const line of report) console.log(`  ${line}`)
  }
  return dryRun && pending ? 2 : 0
}

// ---------- cli ----------
const args = process.argv.slice(2)
const dryRun = args.includes("--dry-run")
const [command, target = "."] = args.filter((a) => !a.startsWith("--"))
try {
  if (command === "scan") console.log(JSON.stringify(scan(target), null, 2))
  else if (["merge", "check", "sync"].includes(command)) {
    await loadDeps()
    if (command === "merge") process.stdout.write(effective(target).md)
    else
      process.exitCode =
        command === "check" ? check(target) : sync(target, dryRun)
  } else fail("usage: design_md.mjs scan|merge|check|sync [path] [--dry-run]")
} catch (e) {
  console.error(e instanceof Fail ? `error: ${e.message}` : e)
  process.exitCode = 1
}
