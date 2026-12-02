---
name: agents-md
description: Create or update an AGENTS.md file (instructions for AI coding agents) from the user's free-text description of a project's tech stack, rules, conventions, architecture, or folder structure, and on request consolidate CLAUDE.md / GEMINI.md-style files into it. Use this whenever the user asks to create, generate, write, or update an "agents.md" / "AGENTS.md" file, mentions @AGENTS.md alongside a change request (e.g. change the architecture, add or replace a stack item, add a rule), asks for "instructions for AI agents", or describes project rules and wants them turned into an agent-instructions file, even if they don't say the filename explicitly (e.g. "write rules for my AI coding assistant", "update agents.md, switch the backend stack to Hono", "make an instruction file for Claude Code or Cursor"). Always trigger on explicit mentions of AGENTS.md, agents.md, or CLAUDE.md-style agent instruction files. Works for any workspace (software, monorepos, docs, research, writing), not only code projects.
license: MIT
---

# AGENTS.md

Turns what the user tells you about a workspace into a clean, structured
AGENTS.md, keeps it up to date as the workspace changes, and can make it the
single source of truth for all agent instructions. The skill is
tool-agnostic and project-agnostic. It has two modes (create, update) and two
delivery channels (agent environment, chat). Work through the steps in order.

## Step 1: Find the target file and pick the mode

### The target is always AGENTS.md

1. **The user names an AGENTS.md** (`@AGENTS.md`, `@apps/web/AGENTS.md`):
   that file is the target.
2. **The user names another agent instruction file** (`CLAUDE.md`,
   `GEMINI.md`, `.cursorrules`, etc.) as the thing to create or update: treat
   it as shorthand. The target is the AGENTS.md in the same directory
   (created if missing), and the named file goes through the migration
   described below.
3. **Otherwise, look for existing AGENTS.md files in the workspace:**
   - Exactly one exists: it is the target.
   - Several exist (nested, monorepo): choose by the scope of the user's
     instruction. A repo-wide change goes to the root file. A change scoped
     to a directory, package, or app goes to the AGENTS.md closest to that
     directory. If the scoped location has no file yet, ask once: create one
     there, or add it to the root file?
   - None exists: create it at the workspace root unless the user says
     otherwise.

### Other agent instruction files (opt-in migration)

Files such as `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, and
`.github/copilot-instructions.md` are only changed when the user opts in.

**Never touch these:**
- `CLAUDE.local.md` and similar personal, machine-local files: do not read,
  merge, or modify them.
- Glob-scoped or conditional rule files such as `.cursor/rules/*.mdc`: do not
  merge or modify them unless the user explicitly asks. If asked, keep their
  scope (state the glob or description next to the rules, or place them in the
  nested AGENTS.md for that path) and never replace these files with a
  pointer.

**When to migrate:** only if (a) the user asks to consolidate, migrate, or
merge such files, or (b) the user explicitly names one of them as the file to
create or update. Otherwise leave them untouched. If you notice any during a
normal run, add one line to the summary listing them and offering to migrate.
If AGENTS.md does not exist yet and such a file has content, read it as
source material for the new AGENTS.md without modifying it, and offer to
migrate.

**How to migrate each file (agent environment):**

1. **Check for symlinks first.** Resolve the real paths of the instruction
   file and its paired AGENTS.md (e.g. `readlink -f`). If they resolve to the
   same real file (either one is a symlink to the other, directly or
   indirectly), skip the file: they are already in sync, and writing would
   overwrite AGENTS.md or create a circular reference. Also, if AGENTS.md
   itself is a symlink to some other file, tell the user and ask before
   writing through it.
2. **Pair it** with the AGENTS.md of its scope: the one in the same directory
   (for files inside config folders such as `.github/`, the one at the
   workspace root). Create that AGENTS.md if it does not exist.
3. **Merge its content** into the paired AGENTS.md, following the structure,
   size, and writing rules below (English directives, no duplicates, proper
   sections, no sensitive data). If the file contradicts AGENTS.md, keep
   AGENTS.md's version unless the user's instruction says otherwise, and
   mention the conflict in the summary.
4. **Replace the file's content only after AGENTS.md was written
   successfully**, and only if everything in the file was merged:
   - `CLAUDE.md` and `GEMINI.md` (these support the import syntax): replace
     the entire content with the single line `@AGENTS.md`.
   - Any other file (these tools may not expand imports): replace the entire
     content with one explicit reference line, e.g. `Follow all instructions
     in AGENTS.md at the workspace root.` (adjust the location to the paired
     file). Offer in the summary to replace the file with a symlink to
     AGENTS.md instead, but never create a symlink unless the user asks.
   - Never delete the file itself.
5. **If anything could not be merged** (sensitive data, machine-local
   content), leave the file unchanged and tell the user what was left out,
   by category only, never the value.
6. Skip a file that already contains only the pointer or reference line. If a
   file is empty, just write the pointer or reference line.
7. List every migrated and skipped file in the change summary.

In chat there is no file access, so you cannot change those files. If the
user pasted such a file, merge its content into the AGENTS.md code block and
tell the user in one line how to replace that file's content (`@AGENTS.md`
for CLAUDE.md / GEMINI.md).

### Which mode

- **Update mode**: the target AGENTS.md exists and the user's message is a
  change instruction (switch architecture, add or replace a stack item, add
  or drop a rule, restructure). Words like "update", "change", "add",
  "replace", "remove", "switch" aimed at the file are strong signals.
- **Create mode**: no AGENTS.md exists and the user describes a workspace and
  wants a new file (other instruction files, if any, are source material as
  described above).
- **Create requested but AGENTS.md already exists**: never overwrite it.
  Treat it as update mode, unless the user clearly says to replace it or
  rewrite it from scratch. If unclear, ask one short question.
- If the mode is still unclear, ask one short question.

## Step 2: Pick the delivery channel

- **Agent environment** (any setup where you can read and edit files in the
  user's workspace): write the result **directly into the files**. Do not
  print the whole file in a code block. Afterwards reply with a short summary
  of what changed (a few bullets at most), including any migrated files.
  - Create mode: create the file at the location from Step 1.
  - Update mode: edit the target file in place with targeted edits, not a
    full rewrite.
- **Chat** (no file access): return a **single markdown code block**
  (` ```markdown ... ``` `). Never produce an HTML page, artifact, or
  downloadable file unless the user explicitly asks for one.
  - Update mode: return the **full updated file** in the code block, then a
    brief "what changed" list below it. If the user did not paste the
    existing file, ask them to paste it. If they pasted several files, ask
    which one is the AGENTS.md to update.

## Step 3a: Create mode

### Gather the facts

1. **In an agent environment, inspect the workspace first.** Look at the
   README, dependency or build manifests (e.g. `package.json`,
   `pyproject.toml`, `go.mod`, `Cargo.toml`), lockfiles, linter / formatter /
   test / CI config, and the top-level folder layout. Use this only for facts
   that are actually present.
2. **Never invent** rules, conventions, or commands that neither the user nor
   the workspace supports. If the user's statement conflicts with what you
   found, follow the user and mention the conflict in one line.
3. **Decide whether to interview.**
   - If the user's message plus the workspace already give concrete detail
     (what the project is, and at least one or two rules or conventions),
     generate directly with no questions.
   - Otherwise do one **short** interview (max 3-4 questions, one message)
     covering only what is still missing:
     1. What the workspace is and its purpose
     2. Tools, stack, or methods in use (skip if you detected them)
     3. Key rules or conventions the agent must follow
     4. Anything else worth telling an agent (structure, setup, terminology,
        things to avoid)
   - If the user answers partially or says to skip, generate with what you
     have and state any assumption in one line outside the file content.
   - One round of questions is the ceiling unless an answer exposes a real
     new ambiguity.
4. **Adapt to the kind of workspace.** For a non-software workspace (docs,
   research, writing, data, design, operations), ask about purpose,
   structure, terminology, style, review or approval flow, and things to
   avoid, instead of stack and coding conventions.

### Structure

```markdown
## Overview
<1-3 sentences: what the workspace is, and that this file instructs AI
agents working in it>

## <Section Title, e.g. Tech Stack>
...

## <Section Title, e.g. Rules>
...
```

- `## Overview` is **mandatory** and always first.
- There is no fixed list of other sections. Derive titles and count from
  what the user said and what the workspace shows. Common ones, used only
  when there is real content for them: Tech Stack, Rules / Conventions,
  Project Structure, Setup / Environment, Testing, Workflow, Terminology,
  Style Guide, Things to Avoid. Never invent an empty section, and never make
  the user pick from a preset list.
- Use concise bullets for discrete rules and short prose for Overview.
- In a nested file (scoped to a package, app, or directory), include only
  what is specific to that scope. Do not repeat rules from the root file.

## Step 3b: Update mode

1. **Read the whole target file first.** Understand its sections before
   changing anything.
2. **Interpret the instruction** as one or more changes: replace, add,
   remove, or restructure.
3. **Ask before guessing** if the instruction is too ambiguous to apply
   safely (e.g. "change the architecture" with no target) or would delete a
   large amount of content. One short question, then proceed.
4. **Apply the change with minimal blast radius:**
   - Keep every untouched section and line exactly as it was (wording, order,
     formatting, language).
   - Propagate the change everywhere it matters. If a tool or stack item is
     replaced, also fix rules, structure, setup, commands, and testing notes
     that refer to the old one, so the file does not contradict itself.
   - Update `## Overview` if the change alters what the workspace is or how
     it is built. If the file has no Overview, add a short one at the top
     (derived from the file's content) and list it in the change summary.
   - Add a new section only when the change introduces a topic with no home
     yet. Remove content that the change makes obsolete.
   - If the new instruction conflicts with an existing rule, follow the
     user's new instruction, replace the old rule, and mention it in the
     summary.
   - Do not verify the change against the workspace's current state. The
     file may legitimately describe a target that the code has not reached
     yet.
5. **Audit nested AGENTS.md files.** If the change replaces or removes a
   tech stack item or a core rule, and AGENTS.md files exist below the edited
   file (monorepo packages, apps, subdirectories), scan them for rules that
   now conflict with the change or still refer to the replaced item. Report
   each conflict in the summary (file path and the rule). Do not edit those
   nested files unless the user asks you to align them.
6. **Deliver** through the channel from Step 2, with a short list of what
   changed.

## Size and progressive disclosure (both modes)

- Aim for roughly 150-200 lines per AGENTS.md, short enough for an agent to
  load into context on every run.
- Keep long guides, specs, API references, and runbooks out of AGENTS.md.
  Point to them with a relative path and a one-line note on when to read
  them (e.g. "Read `docs/api.md` before changing API endpoints."). If the
  long content exists only in the user's message, keep the essentials in
  AGENTS.md and offer in one line to save the full text as a separate doc.
- In update mode, if the result would pass roughly 200 lines, still apply the
  change, then suggest in the summary which sections could move to separate
  docs. Do not restructure unasked.

## Never include sensitive or machine-specific data (both modes)

- Never copy secrets, API keys, tokens, passwords, private keys, credentials,
  or connection strings that contain credentials into AGENTS.md.
- Never include absolute paths from the user's machine (e.g.
  `/Users/<name>/...`, `C:\Users\<name>\...`). Use relative paths,
  placeholders, or environment variable names (names only, never values).
- This applies to everything you read: the user's message, workspace files,
  and migrated files. Omit such content, and mention in the summary that
  something was omitted, by category only, never echoing the value.

## Writing rules (both modes)

- Write new files in **English**, even when the user writes in another
  language. Exceptions: the user explicitly asks for a different language, or
  you are updating an existing file written in another language (keep that
  file's language).
- Phrase instructions as direct directives an agent must follow ("Always use
  strict typing.", "Never edit generated files.", "Run the test suite before
  committing.", "Use sentence case for all headings.") rather than passive
  descriptions.
- Do not paste the user's wording verbatim. Organize and sharpen it.
- Conversation around the file (questions, change summaries, assumptions)
  follows the user's language. The file itself follows the rule above.
