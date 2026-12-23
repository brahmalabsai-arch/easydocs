# EasyDocs — Edge Cases, Validation & Testing

> Part of the spec set. Index: `docs/PRD.md`. Section numbers (§) are global across files.

## 8. Validation & edge cases

| Area | Case | Handling |
|---|---|---|
| Auth | No/invalid/tampered cookie | 401 → frontend redirects to login |
| Auth | Cookie for a user id that no longer exists | 401, cookie cleared |
| Docs | Non-numeric / unknown id | 404 |
| Docs | Stranger opens a doc URL | 404 page "Document not found or you don't have access" |
| Docs | Title empty/whitespace | Server: 422; UI reverts to last title |
| Docs | Title > 200 chars | 422; input has maxLength=200 |
| Docs | content_html > 1 MB | 413 "Document too large" |
| Docs | Script/iframe/onclick in content | Stripped by nh3 (tested) |
| Docs | Two tabs/users save concurrently | 409 on stale version, banner + reload |
| Docs | Save fails (network) | Status shows error + Retry; content kept in editor |
| Docs | Navigating away with unsaved changes | beforeunload prompt; flush save on route change |
| Sharing | Share with self / owner | 400 "Owner already has full access" |
| Sharing | Unknown user_id | 404 |
| Sharing | Invalid role | 422 |
| Sharing | Re-share existing user | Upsert role (no duplicate — unique constraint) |
| Sharing | Editor/viewer calls share endpoints | 403 |
| Sharing | Access revoked while user has doc open | Next save → 404 → message "You no longer have access" |
| Sharing | Owner deletes doc | Shares cascade-deleted; shared users get 404 |
| Import | Unsupported extension (.pdf, .png) | 415 "Supported: .txt, .md, .docx" |
| Import | Empty file | 400 "File is empty" |
| Import | > 5 MB | 413 |
| Import | Corrupt .docx / renamed binary | 422 "Couldn't read this .docx file" |
| Import | Non-UTF-8 .txt | latin-1 fallback, never 500 |
| Import | Filename with path/odd chars | Use `Path(name).stem`, strip, length cap |
| Deploy | Neon URL `postgres://…` / `postgresql://…` | config normalizes to `postgresql+psycopg://`, keeps `sslmode=require` |
| Deploy | Render cold start | README notes ~50s first load; `/api/health` for warm-up |
| Deploy | Neon idle connection drop | `pool_pre_ping=True` |
## 9. Testing strategy

Backend pytest with `TestClient` and a fresh SQLite DB per test (fixture overrides `get_session`). Target ~15–20 tests, all < 5s:
- **test_permissions.py** — role matrix: owner/editor/viewer/stranger × GET/PATCH/DELETE/share → 200/200/403/404 etc. *(the "meaningful test" headline)*
- **test_sharing.py** — Alice creates → shares with Bob as viewer → Bob sees it under `shared` → Bob PATCH 403 → upgrade to editor → PATCH 200 → revoke → GET 404.
- **test_documents.py** — create/rename/save roundtrip preserves `<h1>`, `<ul>`, `<u>`; version conflict 409; XSS stripped; title validation.
- **test_import.py** — md headings/lists preserved; txt paragraphs; docx (build a tiny .docx in-test with `python-docx`, or commit a 2KB fixture); unsupported 415; empty 400; oversize 413.

Manual verification checklist (do in Phase 5 on the live URL): the 4 reviewer flows in §1, viewer read-only, 409 with two tabs, refresh persistence, import each type.
