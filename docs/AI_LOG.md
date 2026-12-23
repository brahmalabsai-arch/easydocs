# AI Log

Running notes per phase: what AI generated / what was changed or rejected / how it was verified. Source for `AI_WORKFLOW.md`.

## Phase 0 — Skeleton
- **Generated:** repo layout (spec moved into `docs/`), FastAPI app with `/api/health` (pings DB), `config.py` (pydantic-settings, `postgres://` → `postgresql+psycopg://` normalization), `db.py` (`pool_pre_ping` for Neon), SPA serving with `/assets` mount + index.html fallback that never swallows `/api/*`; Vite React TS + Tailwind v4 + typography; multi-stage Dockerfile; `render.yaml`; `.env.example`.
- **Notable choices:** Swagger moved to `/api/docs` so it can't collide with SPA routes; Docker build stage uses Node 22 (Vite 8 needs ≥20.19); added `"strict": true` to tsconfig (Vite template omitted it); `python-multipart` added (required by FastAPI for the upload endpoint in Phase 3).
- **Verified:** `npm run build` green; `pytest -q` 3 passed (health, JSON 404 on unknown `/api`, DB URL normalization); TestClient check that `/`, `/docs/42`, `/favicon.svg` and hashed `/assets/*.js` are served by FastAPI.
