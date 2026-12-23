# Architecture & decisions

**Goal:** the strongest working slice of a collaborative editor within a short timebox. Depth on the core loop (**create → edit → persist → share → enforce**) over breadth. Every cut is listed below.

```
Browser: React + Vite + TypeScript, Tiptap v3 editor, Tailwind
   │  same-origin fetch, httpOnly session cookie
   ▼
FastAPI (one Docker service on Render)
   ├── /api/*            auth · users · documents · shares · import
   ├── /, /assets        serves the built SPA (+ fallback to index.html)
   ├── permissions.py    the ONLY place that decides owner / editor / viewer / none
   ├── sanitize.py       nh3 allowlist, applied to every HTML write
   ├── importer.py       .txt / .md / .docx → sanitized HTML
   └── SQLModel ──► Neon Postgres (prod) | SQLite (local + tests)
```

## Key decisions

| Decision | Why | Trade-off |
|---|---|---|
| **One service** (FastAPI serves the built SPA) | One URL, same-origin cookies (no CORS), one deploy | Frontend and backend deploy together |
| **Store sanitized HTML** | The importers (markdown, mammoth) and Tiptap all speak HTML: one format end to end | Less structured than ProseMirror JSON; fine at this scope |
| **Access control in one module** | `require_role(doc, user, minimum)` is called by every route; one file to audit, and it's covered by a 24-case role-matrix test | — |
| **No access → 404, wrong role → 403** | Doesn't reveal that other people's documents exist | — |
| **Optimistic concurrency** (`version` on every save) | Cheap protection against silent overwrites without building real-time sync. The check is a conditional `UPDATE … WHERE version = :v`, so two simultaneous saves can't both win | The second writer gets a conflict banner instead of a merge |
| **Single-flight autosave** (`useDocSaver`) | Debounced 1.5 s; at most one request in flight; edits made mid-save are sent next with the returned version; a failed save is re-queued under newer edits | — |
| **Mock auth** (pick a seeded user → signed cookie) | Shows identity and per-user access without spending the timebox on passwords or OAuth | Not real authentication; clearly labelled "Demo login" |
| **`create_all` + idempotent seed on startup** | No migration tooling to set up | Schema changes would need Alembic |
| **Render + Neon free tiers** | Free, no card; Render's disk is ephemeral, so the database has to be external | ~50 s cold start; `pool_pre_ping` for Neon dropping idle connections |

**Errors** are always `{"detail": "<readable message>"}`. Validation errors are flattened to one sentence, and a malformed document ID returns 404, not 422. **Size limits:** document content ≤ 1 MB and import ≤ 5 MB. Oversized requests are rejected early from `Content-Length`, and the exact limits are enforced again after reading.

## What I prioritized

1. **Correct access control** before UI polish. Server-side enforcement plus a role-matrix test is the "meaningful test" of this project.
2. **No silent data loss.** Version checks, one save in flight at a time, retry on failure, a prompt before closing with unsaved changes, and saving open edits before switching user.
3. **Import that degrades safely.** Every rejection has a clear status and message, and imported HTML goes through the same sanitizer.
4. **Reviewer experience.** Seeded users with explanations, sample files, a 5-minute walkthrough in the README, and a health endpoint for cold starts.

## What I cut, and why

| Cut | Reason |
|---|---|
| Real-time co-editing, presence | Needs CRDT/OT plus WebSockets; a day of work done properly. The version check covers safety for now (see next steps) |
| Comments, suggestions, version history, export | Breadth over the core loop |
| Real auth, folders, search, images/tables in docs, PDF import | Out of scope for the timebox |
| Migrations (Alembic), frontend unit tests | Time; the backend has 68 tests, and frontend behaviour was checked manually |

## Next 2–4 hours
**Real-time co-editing** comes first: Tiptap Collaboration on Yjs, a `pycrdt-websocket` endpoint in FastAPI, the Yjs state saved to Postgres, and permissions checked when the socket connects. Then a better conflict experience (keep my version vs. load the latest), real auth, version history, Alembic, and Vitest tests for the autosave hook. Details are in the [README](README.md#next-steps-24-hours-and-beyond).
