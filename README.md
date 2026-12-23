# EasyDocs

A lightweight, Google-Docs-style document editor: create and format documents, import existing files, and share them with teammates as **viewer** or **editor**, with access enforced on the server.

- **Live app:** https://easydocs-luvk.onrender.com
- **Demo video (3–5 min):** see [`VIDEO_URL.txt`](VIDEO_URL.txt)
- **Design notes:** [`ARCHITECTURE.md`](ARCHITECTURE.md) · **AI usage:** [`AI_WORKFLOW.md`](AI_WORKFLOW.md) · **Edge cases:** [`docs/EDGE_CASE_REVIEW.md`](docs/EDGE_CASE_REVIEW.md)

> **First load may take ~50 s.** The app runs on Render's free tier, which sleeps after 15 idle minutes. Open `https://easydocs-luvk.onrender.com/api/health` once to wake it; it returns `{"status":"ok"}` when ready.

## Demo login (mock authentication)

There are no passwords. The sign-in screen lists three seeded accounts; click one to sign in. This is a deliberate mock that exists to demonstrate ownership and access control, not real authentication.

| User | Seeded state |
|---|---|
| **Alice** (alice@easydocs.test) | Owns "Welcome to EasyDocs", shared with Bob (**editor**) and Carol (**viewer**) |
| **Bob** (bob@easydocs.test) | Owns "Bob's meeting notes" (private); can edit Alice's doc |
| **Carol** (carol@easydocs.test) | Owns nothing (empty state); can only view Alice's doc |

Seeding runs on every start and is idempotent.

## 5-minute walkthrough

1. **Create & format:** sign in as **Alice** → **New document** → rename it → use the toolbar (Normal / H1–H3, bold, italic, underline, bulleted and numbered lists, undo/redo) or shortcuts. Wait for **Saved**, refresh: content and formatting persist.
2. **Import:** **Import file** → pick a file from [`samples/`](samples/) (`.md`, `.txt`, `.docx`). It opens as a new editable document titled from the filename.
3. **Share:** in a document you own, click **Share** → add **Bob** as *Can edit* and **Carol** as *Can view*. The list now shows "Shared with 2".
4. **Enforcement:** **Switch user** → **Bob**: the doc is under *Shared with me* with a "Can edit" badge; he can edit but has no Share button. **Carol**: read-only editor, disabled toolbar, banner "You have view access". Server-side, her edit requests get `403`.
5. **Revoke / delete:** as Alice, change or remove access in the Share dialog, or delete the doc from the list; it disappears for the others (`404`).
6. **Conflict safety:** open the same doc in two tabs and type in both: the tab that saves second shows "This document was changed by someone else" instead of silently overwriting.

> Sessions are cookie-based, so one browser = one signed-in user. To show two users side by side, use a private/incognito window for the second.

## What works

| Capability | Notes |
|---|---|
| Create, rename, edit | Inline title (trimmed, ≤ 200 chars, empty reverts); Tiptap rich-text editor |
| Formatting | Bold, italic, underline, H1–H3, paragraph, bulleted/numbered lists, undo/redo; active states; keyboard shortcuts |
| Save & reopen | Autosave 1.5 s after typing stops + **Ctrl/Cmd+S**; status `Saving… / Saved / Save failed – Retry`; one request in flight at a time; unsaved-changes prompt on tab close |
| File import | `.txt`, `.md` / `.markdown`, `.docx`, up to **5 MB** → new editable document |
| Sharing | Owner adds a user as viewer/editor, changes role, revokes; owner-only delete with confirmation |
| Owned vs shared | "My documents" (with "Shared with N") and "Shared with me" (owner + role badge) |
| Access control | Enforced in one server module: no access → `404` (existence not leaked), wrong role → `403`, signed out → `401` |
| Concurrency | Every save carries a version; a stale save gets `409` and a reload banner instead of overwriting |
| Safety | All stored HTML is sanitized against an allowlist (scripts, iframes, event handlers, `javascript:` links removed) |

### Supported import types

| Type | Conversion |
|---|---|
| `.txt` | UTF-8 (falls back to Latin-1); blank lines → paragraphs, line breaks kept; any HTML shown as text |
| `.md`, `.markdown` | Headings, lists, bold/italic, links, quotes, code |
| `.docx` | Headings, bold/italic/underline, bulleted/numbered lists (images and tables are dropped) |

Limit **5 MB**. Unsupported types → `415`, empty → `400`, too large → `413`, corrupt `.docx` → `422`, each with a readable message. PDF import is not supported.

## Run locally

**Prerequisites:** Python 3.12+, Node 22.22+ (needed by react-router 8). No database setup: locally the app uses a SQLite file, `backend/easydocs.db`, created and seeded on first start.

```bash
# 1. Backend (http://localhost:8000; API docs at /api/docs)
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
cd backend && uvicorn app.main:app --reload --port 8000

# 2. Frontend (second terminal, http://localhost:5173; proxies /api to :8000)
cd frontend && npm install && npm run dev
```

**Production-like (one server):** `cd frontend && npm run build`, then run only the backend and open http://localhost:8000. FastAPI serves the built app. The [`Dockerfile`](Dockerfile) does the same thing and is what Render runs.

To reset local data, stop the backend and delete `backend/easydocs.db`.

### Environment variables

All optional locally; see [`.env.example`](.env.example).

| Variable | Default | Production |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./easydocs.db` | Neon Postgres connection string (`postgres://` or `postgresql://`; normalized automatically) |
| `SECRET_KEY` | insecure dev value | Random string, 32+ characters (signs the session cookie) |
| `COOKIE_SECURE` | `false` | `true` (HTTPS) |
| `MAX_UPLOAD_MB` | `5` | `5` |

### Tests

```bash
cd backend && pytest -q        # 68 tests, ~2 s, fresh in-memory SQLite per test
cd frontend && npm run build   # type-check (strict) + production build
```

The tests cover:
- **Permissions:** a full role matrix of owner, editor, viewer and stranger against view, edit, delete and each sharing action.
- **Sharing:** the full share lifecycle.
- **Documents:** version conflicts, XSS stripping, title and size validation.
- **Auth edge cases:** tampered cookies, deleted users.
- **Import:** every import path and rejection.
- **Seeding:** that it's idempotent.

## Deployment

Render (Docker web service, free tier) + Neon Postgres (free tier), ideally in the same region. [`render.yaml`](render.yaml) defines the service with `healthCheckPath: /api/health`; every push to `main` redeploys. Tables are created and seed data inserted on startup (`create_all`; no migration tool). The startup log prints the database backend and host (never the password).

## Known limitations / incomplete

- **No real-time co-editing.** Two people editing the same document at once are *protected* (version check → `409`), not *merged*: the person who saves second sees a reload banner, and their unsaved typing since the last save is lost on reload. No live cursors or presence.
- **Mock auth:** no passwords; one signed-in user per browser.
- **Role changes apply on the next save or reload**, not instantly in an open editor.
- **No folders, search, comments, version history, images or tables** in documents. **No PDF import.**
- **No database migrations:** schema changes would need Alembic.
- **No automated frontend tests:** frontend behaviour was verified manually; the backend has 68 tests.
- **Free-tier hosting:** ~50 s cold start after idling.

## Next steps (2–4 hours and beyond)

1. **Real-time collaborative editing (planned future scope).** Replace "conflict → reload" with live co-editing:
   - **Sync:** Tiptap's Collaboration and CollaborationCursor extensions on Yjs (a CRDT, so concurrent edits merge instead of conflicting).
   - **Server:** a WebSocket endpoint in FastAPI using `pycrdt-websocket`.
   - **Storage:** the Yjs document state saved in Postgres next to the HTML snapshot used for listing and import.
   - **Access control:** the existing permission check runs when the socket connects, and viewers get read-only connections.
   - **Result:** live text, cursors and names.
   - **Deployment notes:** Render supports WebSockets. Free-tier sleep drops connections, which clients recover from automatically. One instance is fine; scaling out needs Redis pub/sub or sticky sessions.
2. **Interim conflict UX** (if co-editing is not built): keep the second editor's text on `409` and offer *Load latest* / *Keep mine*, poll the document version every few seconds to warn *before* a conflict, and show "X is also editing".
3. **Real authentication:** hashed passwords or magic links; keep the same permissions module.
4. **Version history:** periodic snapshots with restore.
5. **Export:** to Markdown and PDF.
6. **Engineering:** Alembic migrations; frontend tests (Vitest + Testing Library) for the autosave logic.
