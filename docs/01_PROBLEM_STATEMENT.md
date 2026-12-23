# EasyDocs — Problem Statement & Scope

> Part of the spec set. Index: `docs/PRD.md`. Section numbers (§) are global across files.

## 1. Problem statement

Teams need a fast, no-friction place to draft a document, format it, bring in existing content from files, and hand it to a teammate with the right level of access. The assignment asks for the **strongest working slice** of that, not a Google Docs clone.

**What "done" means for reviewers (they will spend ~10 minutes):**
1. Open the live URL, pick a seeded user, create a doc, format it, refresh — it's still there, formatted.
2. Import a `.md` / `.docx` / `.txt` file and get an editable doc.
3. Share a doc with another seeded user as viewer or editor, switch user, see it under "Shared with me", and see the role enforced.
4. Read a crisp README / architecture / AI note, and watch a 3–5 min video.

**Product principle:** depth on the core loop (create → edit → persist → share → enforce) over breadth. Every cut is deliberate and written down.
## 2. Users & seeded accounts

Mocked auth with three seeded users (clearly labelled "Demo login" in the UI and README):

| Name  | Email              | Seeded state |
|-------|--------------------|--------------|
| Alice | alice@easydocs.test   | Owns "Welcome to EasyDocs" (shared with Bob = editor, Carol = viewer) |
| Bob   | bob@easydocs.test     | Owns "Bob's meeting notes" (not shared) |
| Carol | carol@easydocs.test   | Owns nothing (demonstrates empty "My documents" state) |

Seed runs on startup and is **idempotent** (upsert by email; sample docs created only if the user has none).
## 3. Scope

### In scope (MVP — must ship)
| # | Capability | Acceptance criteria |
|---|------------|---------------------|
| F1 | Create document | "New document" creates `Untitled document`, navigates to editor |
| F2 | Rename | Inline title input; saves on blur/Enter; trims; empty → reverts to previous title |
| F3 | Rich-text edit | Bold, italic, underline, H1/H2/H3, paragraph, bullet list, numbered list, undo/redo; toolbar shows active state; keyboard shortcuts work |
| F4 | Save & reopen | Debounced autosave (1.5s) + Ctrl/Cmd+S; status: `Saving… / Saved / Save failed – Retry`; formatting survives refresh |
| F5 | File import | Upload `.txt`, `.md`, `.docx` (≤ 5 MB) → new editable doc titled from filename; supported types stated in UI + README |
| F6 | Sharing | Owner shares by picking a user + role (viewer/editor); can change role or revoke |
| F7 | Owned vs shared | Docs list has two sections: "My documents" and "Shared with me" (shows owner + role badge) |
| F8 | Role enforcement | Viewer: read-only editor, toolbar disabled, banner "You have view access". Editor: can edit + rename, cannot share/delete. Enforced **server-side** |
| F9 | Persistence | Postgres (Neon) in prod, SQLite locally; docs + shares survive refresh and redeploys |
| F10 | Quality | Validation + consistent errors, pytest suite, README, architecture note, AI workflow note, live deploy |

### In scope (cheap, high-signal — do if on schedule)
- Owner-only delete with confirm dialog.
- "Shared with N" indicator on owned docs.
- Optimistic concurrency (version check → 409 conflict banner) — **planned in, see §7**.

### Stretch (only if Phase 6 finishes early)
- Export to Markdown (~15 min).
- Version history snapshots (~40 min) — likely not.

### Explicitly out of scope (state in README)
Real-time co-editing / presence, comments & suggestions, real authentication (passwords/OAuth), folders/search, images/tables inside docs, DB migrations (Alembic), frontend unit tests, mobile-optimised layout, PDF import.
