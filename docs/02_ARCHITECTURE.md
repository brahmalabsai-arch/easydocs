# EasyDocs — Architecture, Data Model & API

> Part of the spec set. Index: `docs/PRD.md`. Section numbers (§) are global across files.

## 4. Architecture

```
Browser (React + Vite + Tiptap)
   │  same-origin fetch, httpOnly cookie
   ▼
FastAPI (single Render web service, Docker)
   ├── /api/*            JSON API (routers: auth, users, documents, shares, imports)
   ├── /assets, /        serves built frontend (frontend/dist) + SPA fallback
   ├── permissions.py    ONE place that decides owner/editor/viewer/none
   ├── importer.py       txt/md/docx → sanitized HTML
   └── SQLModel ──► Neon Postgres (prod) | SQLite file (local/tests)
```

**Key decisions (and why)**
| Decision | Choice | Why / tradeoff |
|---|---|---|
| Backend | FastAPI + SQLModel | Python strength; typed models double as schemas; fast to test with TestClient |
| Frontend | React + Vite + TypeScript + Tiptap v3 + Tailwind v4 (+ typography plugin) | Tiptap gives a real ProseMirror editor with schema-enforced formatting in minutes |
| Content format | **Sanitized HTML** stored in `content_html` | Importers (markdown, mammoth) emit HTML; Tiptap loads/saves HTML natively; one format end-to-end. Sanitized server-side with `nh3` allowlist on every write. Tradeoff: less structured than ProseMirror JSON (fine at this scope) |
| Single service | FastAPI serves the built SPA | One URL, same-origin cookies (no CORS), one deploy |
| Auth | Pick-a-seeded-user → signed cookie (`itsdangerous`) | Demonstrates identity + access logic without spending time on real auth; clearly labelled mock |
| Not-found vs forbidden | No access → **404**; access but insufficient role → **403** | Don't leak existence of other users' docs |
| Concurrency | Integer `version` on documents; PATCH must send it; mismatch → 409 | Prevents silent overwrite when two users edit; cheap substitute for real-time collab |
| Schema mgmt | `SQLModel.metadata.create_all` on startup | No migrations in a 4h build; documented |
| Hosting | Render free (Docker) + Neon free Postgres | Free, no card; Render disk is ephemeral so DB must be external. Cold start ~50s — noted in README |

### Repo layout
```
easydocs/
├── CLAUDE.md
├── README.md  ARCHITECTURE.md  AI_WORKFLOW.md  SUBMISSION.md  VIDEO_URL.txt
├── docs/PRD.md  docs/AI_LOG.md  docs/screenshots/
├── Dockerfile  render.yaml  .env.example  .gitignore
├── backend/
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py          # app factory, routers, static + SPA fallback, startup (create_all + seed)
│   │   ├── config.py        # pydantic-settings; normalizes DATABASE_URL scheme
│   │   ├── db.py            # engine, get_session dependency
│   │   ├── models.py        # User, Document, DocumentShare
│   │   ├── schemas.py       # request/response models
│   │   ├── security.py      # cookie sign/verify, get_current_user
│   │   ├── permissions.py   # get_role(), require_role()
│   │   ├── sanitize.py      # nh3 allowlist
│   │   ├── importer.py      # txt/md/docx → HTML
│   │   ├── seed.py
│   │   └── routers/ auth.py users.py documents.py shares.py imports.py
│   └── tests/ conftest.py test_permissions.py test_documents.py test_sharing.py test_import.py
└── frontend/
    ├── vite.config.ts       # /api proxy → :8000 in dev
    └── src/
        ├── main.tsx  App.tsx  index.css
        ├── api/client.ts    # single typed fetch wrapper, throws ApiError{status, detail}
        ├── hooks/useAuth.tsx  hooks/useDocSaver.ts
        ├── pages/LoginPage.tsx  DocsListPage.tsx  EditorPage.tsx  NotFoundPage.tsx
        └── components/TopBar.tsx  Toolbar.tsx  ShareDialog.tsx  ImportButton.tsx  RoleBadge.tsx  SaveStatus.tsx
```
## 5. Data model

```
User            id PK, email UNIQUE, name, created_at
Document        id PK, owner_id FK→User, title (≤200), content_html (TEXT),
                version INT default 1, created_at, updated_at
DocumentShare   id PK, document_id FK→Document (cascade delete), user_id FK→User,
                role ENUM('viewer','editor'), created_at
                UNIQUE(document_id, user_id)
```
- Owner is **not** a row in DocumentShare; ownership is `Document.owner_id`.
- Role resolution: `owner` if owner_id == user.id, else share.role, else `None`.
- IDs: integers are fine (access checks protect them). Timestamps UTC.
## 6. API contract

All errors: `{"detail": "<human-readable message>"}`. All `/api/*` except `/api/health`, `/api/auth/*` and `/api/users/seeded` require the session cookie (→ 401).

| Method | Path | Who | Body → Response |
|---|---|---|---|
| GET | /api/health | any | `{status:"ok"}` (also pings DB) |
| GET | /api/users/seeded | any | `[{id,name,email}]` for login screen |
| POST | /api/auth/login | any | `{user_id}` → sets cookie, returns user |
| POST | /api/auth/logout | any | clears cookie |
| GET | /api/auth/me | authed | user or 401 |
| GET | /api/users | authed | all users except me (share picker) |
| GET | /api/documents | authed | `{owned:[DocSummary], shared:[DocSummary+owner+role]}` sorted by updated_at desc |
| POST | /api/documents | authed | `{title?}` → 201 Doc |
| GET | /api/documents/{id} | owner/editor/viewer | Doc + `my_role` + owner; else 404 |
| PATCH | /api/documents/{id} | owner/editor | `{version, title?, content_html?}` → Doc; viewer 403; stale version 409 `{detail, current_version}` |
| DELETE | /api/documents/{id} | owner | 204; editor/viewer 403 |
| GET | /api/documents/{id}/shares | owner | `[{user, role}]` |
| PUT | /api/documents/{id}/shares | owner | `{user_id, role}` upsert → share |
| DELETE | /api/documents/{id}/shares/{user_id} | owner | 204 |
| POST | /api/documents/import | authed | multipart `file` → 201 Doc |

`DocSummary`: `id, title, updated_at, my_role, owner{id,name}, share_count (owner only)`.
## 7. Key behaviours (spell these out to Claude Code)

**Autosave (single-flight saver — classic bug source).** `useDocSaver` holds `pendingPatch` and `version`. On change → merge into pending, debounce 1.5s. Only one request in flight; if changes arrive mid-flight, save again when it returns **using the version from the response**. Title and content go through the same saver. On 409 → stop autosaving, show banner "This document was changed by someone else. Reload to see the latest." with a Reload button. On network/5xx → status "Save failed – Retry". `beforeunload` warning while dirty.

**Import pipeline.** Check extension allowlist (`.txt .md .markdown .docx`) and size (≤5 MB, read with a cap) → `.txt`: decode UTF-8 (fallback `latin-1`), HTML-escape, blank-line-separated blocks → `<p>`, single newlines → `<br>` · `.md`: `markdown` lib with `extra` + `sane_lists` · `.docx`: `mammoth.convert_to_html` → sanitize → title = filename stem (trimmed, ≤200, fallback "Imported document") → create doc owned by caller.

**Sanitization allowlist (nh3).** Tags: `p br strong b em i u s h1 h2 h3 h4 h5 h6 ul ol li blockquote code pre hr a`. Attributes: `a[href]` only; URL schemes http/https/mailto. Applied on create, PATCH, import.

**Viewer mode.** `editor.setEditable(false)`, toolbar disabled, title input read-only, no Share/Delete buttons, banner. Server still rejects PATCH with 403 (tested).
