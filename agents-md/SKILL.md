---
name: agents-md
description: Turn a user's free-text project description (tech stack, rules, conventions, folder structure, etc.) into a well-structured AGENTS.md file for AI coding agents, formatted as a markdown block in chat. Use this whenever the user asks to create, generate, write, or update an "agents.md" / "AGENTS.md" file, asks for "instructions for AI agents", or describes project rules/conventions and wants them turned into an agent-instructions file — even if they don't say the filename explicitly but clearly want a structured instruction doc for coding agents (e.g. "buatkan aturan buat AI coding assistant", "bikin file instruksi untuk Claude Code/Cursor"). Always trigger on explicit mentions of AGENTS.md, agents.md, or CLAUDE.md-style agent instruction files.
---

# AGENTS.md Generator

Converts whatever the user tells you about their project — tech stack, coding
rules, conventions, folder structure, workflow, anything — into a clean,
structured `AGENTS.md` file written in English, delivered as a markdown code
block in chat (never as a created/downloaded file, never as an HTML artifact,
unless the user explicitly asks to save it as a file).

## When to interview vs. when to generate directly

- If the user's message already contains enough concrete detail (stack,
  at least one or two rules/conventions) — generate directly, no questions.
- If the message is thin, vague, or just says "buatkan agents.md buat
  proyek saya" with little else — do a **short** interview (max 3-4
  questions, single message, not one-by-one) covering:
  1. Tech stack / framework(s) used
  2. Key rules or conventions the agent must follow (coding style, forbidden
     patterns, testing, commit style, etc.)
  3. Anything else worth telling an AI agent (folder structure, env setup,
     things to avoid, deployment notes)
- Never block on a perfect answer — if the user gives a partial answer,
  generate with what you have and note assumptions briefly outside the
  code block.
- Don't over-interview. One round of questions is the ceiling unless the
  user's answer raises a genuine new ambiguity.

## Output format (always)

Output is a single fenced markdown code block (` ```markdown ... ``` `)
containing the AGENTS.md content. Do not wrap it in an artifact or create
an actual file unless the user explicitly asks to save/download it.

Structure:

```markdown
## Overview

<1-3 sentences: what the project is, its purpose, and that this file
instructs AI coding agents working in this repo>

## <Section Title, e.g. Tech Stack>

...

## <Section Title, e.g. Rules>

...

## <Section Title, e.g. Project Structure>

...
```

Rules for sections:

- `## Overview` is **mandatory** and always comes first.
- There is no fixed list of other sections — derive section titles and
  count directly from what the user actually told you. Common ones you'll
  likely use when relevant: Tech Stack, Rules / Conventions, Project
  Structure, Setup / Environment, Testing, Commit / Workflow, Things to
  Avoid — but only include a section if the user gave content for it.
  Don't invent sections with no real content; don't ask the user to pick
  from a fixed list (the user decides what matters).
- Within each section, use concise bullet points or short paragraphs —
  whichever reads more naturally for that content. Prefer bullets for
  discrete rules, short prose for a paragraph like Overview.
- Write everything in **English**, regardless of the language the user
  used to describe it (translate/rephrase their input into clear,
  imperative, unambiguous instructions — AI agents follow directives
  better than vague descriptions).
- Phrase instructions as direct, unambiguous directives an agent must
  follow (e.g. "Always use TypeScript strict mode." / "Never use `any`."
  / "Run `bun test` before committing.") rather than passive descriptions.

## Process

1. Read the user's message (and interview answer, if any).
2. Group the information into logical sections.
3. Write the Overview section summarizing the project in your own words.
4. Write each remaining section as clear, structured, imperative
   instructions — rewritten and organized, not just pasted verbatim from
   the user's wording.
5. Output the whole thing as one markdown code block. Add a one-line
   note after the block only if you made a notable assumption (e.g. "Saya
   asumsikan testing pakai Jest karena tidak disebutkan — sesuaikan kalau
   beda.").
6. If the user asks for edits/additions afterward, regenerate the full
   updated code block (don't give a diff/patch description).
