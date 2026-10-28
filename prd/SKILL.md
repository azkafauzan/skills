---
name: prd
description: Create or update a Product Requirements Document (PRD.md) with seven fixed sections - Problem Statement, Goals, Target Users, User Stories, Functional Requirements, Non-Functional Requirements, and Scope (In/Out). Manual trigger only - use it when the user explicitly invokes it, for example "/prd", "use the prd skill", "run prd", or "pakai skill prd", whether they want a brand-new PRD or want to update an existing PRD.md (pasted in chat, uploaded, or mentioned as a file). Do not trigger it for general discussion about PRDs, explaining what a PRD is, or reviewing a PRD without changing it.
---

# PRD

Create a new PRD, or update an existing one, in one fixed structure. The structure is fixed on purpose: the user wants every PRD to look the same so they can compare, reuse, and hand them to others without reformatting.

## Step 0: New PRD or update?

- If the user supplies an existing PRD (pasted in chat, an uploaded file, or a file they mention, such as `@PRD.md` in a coding agent), this is an **update**. Go to "Updating an existing PRD".
- Otherwise it is a **new PRD**. Continue with "Creating a new PRD".
- If the user refers to a PRD file but you cannot see its content (nothing pasted, nothing in `/mnt/user-data/uploads/`, no file access), say so and ask them to paste or upload it. Do not guess what it contains.

## Creating a new PRD

### Step 1: Make sure you have what you need

Never fill a gap with a guess. A PRD with invented details looks authoritative, so wrong details slip into planning unnoticed, and the user prefers confirming a question over correcting a guess afterwards.

Check that the input answers what the sections need: what the product is and the problem it solves, who the users are and what they need, what the product should do, what quality is expected (performance, privacy, devices, scale), and what is deliberately out of scope. Anything missing: ask.

How to ask:

- One message, most important question first, as few questions as close the gaps. A one-line idea usually needs 3 to 5. A detailed brief may need none, or one or two.
- If the user said nothing about quality expectations, ask one question about which matter and whether they have targets. Do not invent numbers.
- Ask in the user's own language (if they write Indonesian, ask in Indonesian).
- Do not re-ask what the user already said, and do not interrogate someone who gave a detailed brief.
- If gaps that block a section remain after the user answers, ask a short follow-up. If the user says they do not know yet, write "TBD" for that item instead of a guess, and mention it when you deliver.

### Step 2: Write the PRD

The PRD itself is always written in **English**, even when the conversation is in another language.

Use exactly this format: seven `##` sections, in this order, with these exact titles, and nothing before the first section (no `#` title, no preamble inside the document).

```
## Problem Statement
...

## Goals
...

## Target Users
...

## User Stories
...

## Functional Requirements
...

## Non-Functional Requirements
...

## Scope (In/Out)
...
```

What belongs in each section:

- **Problem Statement**: 1 to 2 short paragraphs. Who has the problem, what it is, why it matters now, and what happens if it stays unsolved. Describe the problem, not the solution.
- **Goals**: 3 to 5 bullets, outcome-oriented and measurable where the user gave numbers. Goals say what success looks like; they are not features.
- **Target Users**: one short entry per user group (primary first): who they are, what they need, and what frustrates them today.
- **User Stories**: "As a [user], I want [action], so that [benefit]." Group by user type when there is more than one. Each story should map to something in Functional Requirements.
- **Functional Requirements**: a numbered list (FR-1, FR-2, ...). Each one is a testable statement of what the system does ("The system sends a reminder 24 hours before a deadline"). Keep each to one behavior so it can be verified on its own.
- **Non-Functional Requirements**: quality attributes such as performance, security, privacy, accessibility, reliability, compatibility, and scalability. Include only the categories the user gave you something for. Use their targets; where a target is unknown write "TBD" rather than a number of your own.
- **Scope (In/Out)**: two bold labels, `**In Scope**` and `**Out of Scope**`, each with a bullet list. Out of Scope is the more valuable half: list what the user explicitly excluded. Use bold labels instead of sub-headings so the document keeps exactly seven `##` headings.

Keep the writing tight. Bullets and short sentences beat long prose here, because a PRD gets scanned far more often than read.

### Step 3: Deliver

- **Default**: put the PRD in the chat as a markdown block, so the user can copy it directly. Wrap it in a fence with four backticks (````markdown) so any code formatting inside the PRD cannot break the block.
- **If the user asks for a file** (for example "save it as PRD.md", "buat filenya"): write it to `/mnt/user-data/outputs/PRD.md` with the same content and format, then share it with `present_files`. Do not also paste the whole document into the chat; a one-line note is enough.

After delivering, add at most one or two lines in the user's language, such as any TBD items and an offer to adjust. Do not restate the PRD.

## Updating an existing PRD

A PRD is a living document and gets updated periodically. An update changes what the change requires and nothing else, so the product's identity and everything the user already settled stay intact. Rewriting parts that did not need to change makes the user re-review the whole document and can quietly undo earlier decisions.

1. **Read the whole existing PRD first.** Treat it as the source of truth for what the product is.
2. **Understand the change.** If the user did not say what should change, ask. If the change is vague or needs details you do not have (for example "add payments" without saying how), ask; the same no-guessing rule applies as for a new PRD. If the change conflicts with the existing content (for example it asks for something listed under Out of Scope, or contradicts a goal), point out the conflict and confirm how to resolve it before editing anything.
3. **Edit minimally.**
   - Leave every sentence the change does not touch exactly as written. Do not reword, reorder, or "improve" it.
   - Carry the change through to everything it implies: a new feature gets a functional requirement, a matching user story, and an entry under In Scope (moved out of Out of Scope if it was there); a changed rule is updated everywhere it appears.
   - Keep requirement IDs stable. Do not renumber. New items continue from the highest existing number, and numbers of removed items are not reused, so references to them elsewhere stay valid.
   - Do not touch the problem, target users, or goals unless the change is about them.
4. **Structure.** If the document is already in the seven-section format, keep it as is. If it differs (an extra title, a missing section, other section names), map its content into the seven sections without dropping anything, ask the user for the content of any section that is missing instead of inventing it, and say what structural changes you made.
5. **Deliver in the way the PRD came in.**
   - Pasted in chat: return the full updated PRD as a four-backtick markdown block, so the user can replace the whole file.
   - A file (uploaded, or mentioned in an agent): if you can write to that file, edit it in place and do not print the whole PRD in chat. If you cannot (for example an uploaded file in a read-only folder), write the updated PRD to `/mnt/user-data/outputs/PRD.md` and share it with `present_files`.
   - The user can always override this by asking for the other form.
6. **Add a short change summary** in the user's language, outside the PRD: a few bullets saying what changed per section, plus any conflict you resolved or TBD that remains. This lets the user review the update without diffing the whole document.
