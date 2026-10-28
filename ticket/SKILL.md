---
name: ticket
description: Turn a requirement ID (default FR-xxx from PRD.md, or an equivalent ID/document) plus the user's detailed explanation into a detailed, step-by-step ticket draft that a junior developer or AI agent can follow, then push it to a GitHub issue via the GitHub CLI (`gh`) after the user approves. Manual trigger only - use when the user invokes "/ticket", "use the ticket skill", "gunakan skill ticket", "buat ticket FR-001", or similar, followed by a requirement ID. Do not trigger for general discussion about tickets or issues, or for editing/closing existing GitHub issues.
---

# Ticket

Convert a requirement reference into a detailed, implementation-ready ticket, show the draft, and only push to GitHub after approval. The ticket must be specific enough that a junior programmer or an AI agent can implement it step by step without guessing.

## Inputs

1. **Requirement ID** - default `FR-xxx` (functional requirement). Equivalents (e.g. `US-003`, `NFR-002`) are fine if the user gives them.
2. **Source document** - default `PRD.md`. If missing, look for a similar doc (`docs/PRD.md`, `requirements.md`). If still not found, ask the user for the path.
3. **User explanation** - the detailed description written by the user (fields, data model, endpoints, behavior, rules). PRD entries are usually one line, so this is the main source of detail.

If the user gives an ID but no explanation, do not invent details. Ask for what's missing (fields, model, endpoints, rules, error cases) before drafting. Keep any explanation the user already gave while waiting for answers, so they never have to retype it.

## Workflow

1. Read the source document and find the entry for the given ID. If the ID doesn't exist, tell the user, list the closest IDs, and offer to add it to the PRD first. Do not create a ticket for a nonexistent ID.
2. Inspect the project when one is available (folder structure, `package.json`, existing routes/services/schema files, ORM and framework in use) so file paths, commands, and naming in the steps match the real codebase. Reading files is fine; see "Command safety" for what you may run.
3. Combine the PRD entry with the user's explanation. If they conflict, follow the user's explanation and flag the difference to the user.
4. **Ask before drafting if anything is ambiguous** (see "Clarify first"). Do not draft until the answers are in.
5. Write the draft using the template below.
6. **Show the draft in chat and stop.** Ask whether to push, edit, or cancel. Never push without explicit approval.
7. On approval, push with GitHub CLI (see "Pushing").
8. Report the resulting issue URL.

## Clarify first

When something that changes the content of the ticket is unclear, ask the user first. Do not fill the gap with a guess, a generic placeholder, or a command the user never mentioned.

Ask when you can't determine from the user's explanation, the PRD, or the project files:

- the tech stack: framework, ORM/database, auth mechanism, test tooling
- file paths or folder conventions to follow
- field types, constraints, error messages, or status codes
- business rules that could reasonably go two ways
- which tool to push with, if `gh` isn't the obvious choice

How to ask:

- Collect every question into **one** message, numbered, short, answerable in a few words. Offer likely options where you can ("ORM: Drizzle, Prisma, or other?").
- State what you already understood so the user only fills the gaps.
- Keep what the user already wrote while waiting, so they never retype it.
- Only truly minor, non-blocking questions (e.g. a nice-to-have edge case) may go under "Open Questions" in the draft, and only if the user hasn't asked to be consulted on everything.

## Command safety

Before the user approves the draft, only run read-only commands: reading files, listing folders, `gh --version`, `gh auth status`. Never run project commands (install, migrate, build, dev server, tests) or anything that changes files, git state, or GitHub. Commands such as migrations belong inside the ticket as instructions for the implementer, not as something you run now. If you are unsure whether a command is safe or wanted, ask first.

## Language

- Write the ticket, including its headings, in the user's language (the language of their explanation).
- Keep field names, endpoints, file paths, commands, code identifiers, and standard technical terms in English (`authentication`, `middleware`, `user_id`). Never translate them.
- If the user asks for a specific language, use that instead.

## Writing style

- High level and plain: a junior programmer should understand what to build without guessing.
- Each step is one concrete action ("Open `src/routes/users-route.ts`", "Add a `sessions` table"), written as an imperative.
- Say why a rule exists when it's non-obvious (e.g. "use the same error message for wrong email and wrong password so attackers can't tell which one failed").
- Prefer concrete statements ("email must be unique") over vague ones ("handle validation").
- Do not invent requirements. Anything unclear that affects the steps is asked first (see "Clarify first"); only minor, non-blocking items go under "Open Questions".

## Ticket template

Use this structure. The headings below are shown in English; translate them into the user's language. Include only the parts of "Requirement Specification" that apply to the requirement (a pure UI task has no Database part, for example).

```
# [FR-001] <Short, action-oriented title>

<1-2 sentences: what this ticket delivers, why it matters, and that it is meant to be followed step by step.>

## Requirement Specification

### 1. Database
Table name and schema as a list or table: field, type, constraints,
foreign keys, defaults.

### 2. API Endpoint
- **Endpoint:** method and path
- **Request Body:** JSON example
- **Response Body (Success):** JSON example
- **Response Body (Error):** JSON example, plus status codes

### 3. Folder and File Structure
Which folders/files to touch or create, with a one-line purpose each.

## Implementation Steps (Step by Step)

Follow these in order.

### Step 1: <name, e.g. Set up database schema>
1. Concrete action with file path or command.
2. ...

### Step 2: <name>
1. ...

(Order steps by dependency: schema, then service/business logic, then
routes/UI, then wiring. One step per layer or concern.)

## Testing & Verification
1. Run the app locally (give the command).
2. Failure case: exact request and the exact expected response.
3. Success case: exact request and the expected response shape.
4. Side effects to check (e.g. a new row in a table).

## Dependencies & Open Questions
Prerequisites such as other tickets or features, and anything unclear
that the user should confirm.
```

Notes on the template:

- Number steps so a reader can say "I'm on step 2.4".
- Mention which existing files to reuse when the project already has them (e.g. "open the existing `users-route.ts` from the previous feature") instead of telling the reader to create duplicates.
- Testing steps must be concrete enough to run without interpretation: real endpoint, sample body, expected output.
- Keep the title prefixed with the requirement ID.

## Pushing

Default tool is GitHub CLI:

1. Check `gh --version` and `gh auth status`. If `gh` is missing or not logged in, tell the user plainly and offer options: save the draft as `ticket-<ID>.md` in the project root (e.g. `ticket-FR-001.md`), or use another tool. Create the file only after the user agrees, and keep the draft in chat meanwhile so nothing is lost.
2. Write the approved body to a temp file and run:
   `gh issue create --title "<title>" --body-file <file>`
3. Add labels or assignees only if the user asked. Never invent labels that don't exist in the repo.
4. If the user names another tool (GitLab `glab`, Jira CLI, etc.), use the equivalent command.
5. If the push fails, show the error and keep the draft so nothing is lost.

## Examples

**Input:** `/ticket FR-002` + "Login user. Endpoint POST /api/users/login with email and password. On success return a UUID session token and store it in a `sessions` table (id, token, user_id FK to users, created_at). Wrong email or wrong password must return the same error: 'Email atau password salah'. Stack: Elysia, Drizzle, Bun."

If the stack or file layout had not been given, the agent would first send one numbered message with the open questions (framework, ORM, auth, paths) and draft only after the answers arrive.

**Result:** A draft titled `[FR-002] Implementasi Fitur Login User`, written in Indonesian with English technical terms, containing: a short intro; a specification (sessions table, endpoint request/response/error, file structure); numbered implementation steps for schema, service (`loginUser`), and route (validation, error handling); and a testing section with wrong-credential and valid-credential requests plus a database check. It ends with "Push this to GitHub?" and does not push until the user approves.
