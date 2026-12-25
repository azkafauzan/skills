# skills

Agent skills I use. Each skill lives in its own folder under `skills/` with a `SKILL.md` file and any helper scripts or reference docs it needs.

## Skills

### [`design-md`](skills/design-md)

Creates and updates `DESIGN.md` files (in the `google-labs-code/design.md` format) from a prompt, existing codebase styles, or web references, and keeps CSS and Tailwind theme code in sync. Works across single repos, monorepos (via `extends`), and polyrepos.

When sources disagree on a value, it asks before writing instead of picking one silently. Use it for design docs and token syncing; it does not build UI components or pages.

The folder contains [`SKILL.md`](skills/design-md/SKILL.md), an offline format summary in [`references/format.md`](skills/design-md/references/format.md), and [`scripts/design-md.mjs`](skills/design-md/scripts/design-md.mjs) (Node 18+). The script supports `scan`, `merge`, `check`, and `sync` (plus `--dry-run` on `sync`). On the first `merge`, `check`, or `sync`, it installs a pinned `@google/design.md` package into the OS temp directory without touching the target project's `package.json` or lockfile.

## Setup

Install with [skills.sh](https://skills.sh):

```sh
npx skills add azkafauzan/skills
```

To install only `design-md`:

```sh
npx skills add https://github.com/azkafauzan/skills --skill design-md
```

You can also clone the repo and copy a folder from `skills/` into your coding agent's skills directory, or point your agent straight at its `SKILL.md`:

```sh
git clone https://github.com/azkafauzan/skills.git
cp -r skills/skills/design-md /path/to/your-agent/skills/
```

## Layout

```text
skills/
  <skill-name>/
    SKILL.md
    references/   # optional offline specs or notes
    scripts/      # optional helper scripts
```

## License

[MIT](LICENSE)
