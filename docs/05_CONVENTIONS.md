# EasyDocs — Conventions

> Part of the spec set. Index: `docs/PRD.md`. Section numbers (§) are global across files.

## 10. Conventions

- **Python:** 3.12, type hints everywhere, routers thin → logic in `permissions.py` / `importer.py`; one `get_session` dependency; raise `HTTPException` with clear `detail`; `ruff format`.
- **TypeScript:** strict mode; all HTTP via `api/client.ts`; no `any` in API types; components small and single-purpose; Tailwind utility classes, `prose` for editor content.
- **Naming:** snake_case API JSON, mapped 1:1 in TS types (no casing conversion layer).
- **Env vars:** `DATABASE_URL` (default `sqlite:///./easydocs.db`), `SECRET_KEY`, `COOKIE_SECURE` (true in prod), `MAX_UPLOAD_MB=5`.
- **Git:** commit at the end of each phase, conventional commits (`feat:`, `test:`, `docs:`, `chore:`); push to GitHub `brahmalabsai-arch/easydocs`.
- **AI log:** after each phase, append 2–3 lines to `docs/AI_LOG.md` (what AI generated / what you changed or rejected / how verified). Becomes AI_WORKFLOW.md.
