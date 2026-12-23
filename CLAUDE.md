# CLAUDE.md — EasyDocs

Lightweight Google-Docs-style editor built for a timed assignment (~3h). Spec index: `docs/PRD.md` → `docs/01_PROBLEM_STATEMENT.md`, `02_ARCHITECTURE.md`, `03_IMPLEMENTATION_PLAN.md`, `04_EDGE_CASES_AND_TESTING.md`, `05_CONVENTIONS.md`. Read only the file/sections a prompt names.

## Stack
- Backend: Python 3.12, FastAPI, SQLModel, Postgres (Neon) in prod / SQLite locally, nh3, mammoth, markdown, itsdangerous, pytest.
- Frontend: React + Vite + TypeScript (strict), Tiptap v3 (StarterKit includes Underline — don't add the v2 extension), Tailwind v4 via `@tailwindcss/vite` + `@tailwindcss/typography`, react-router.
- Deploy: one Docker service on Render (FastAPI serves `frontend/dist` + SPA fallback). Same origin → no CORS.

## Commands
- Backend dev: `cd backend && uvicorn app.main:app --reload --port 8000`
- Frontend dev: `cd frontend && npm run dev` (proxies `/api` → :8000)
- Tests: `cd backend && pytest -q`
- Build check: `cd frontend && npm run build`
- Do NOT start long-running dev servers yourself; the user runs them. You run only `pytest` and `npm run build`.

## Non-negotiable rules
- Access control lives ONLY in `backend/app/permissions.py`. Routers call `require_role(...)`.
- No access → 404. Access but wrong role → 403. Unauthenticated → 401.
- All HTML written to the DB passes through `sanitize.py` (nh3 allowlist).
- Every document PATCH carries `version`; mismatch → 409 with `current_version`.
- Errors are always `{"detail": "..."}` with a human-readable message.
- Frontend makes all HTTP calls through `src/api/client.ts`. API JSON stays snake_case; TS types match it.
- Autosave uses the single-flight saver in `useDocSaver` (docs/02_ARCHITECTURE.md §7) — never fire overlapping PATCHes.
- Supported import types: `.txt .md .markdown .docx`, ≤ 5 MB. Keep UI text, README and code in sync.

## Style
- Python: type hints, thin routers, small functions, `ruff format`.
- TS: no `any` in API types, small components, Tailwind utilities, editor content uses `prose`.
- Don't add dependencies beyond the stack above without saying why.
- Don't build out-of-scope features (docs/01_PROBLEM_STATEMENT.md §3) unless asked.

## Never read
`node_modules/`, `frontend/dist/`, lockfiles, `*.db`, `.env`.

## After each phase
1. Run `pytest -q` and/or `npm run build`; fix until green.
2. Append 2–3 lines to `docs/AI_LOG.md`: what you generated, any notable choice, how it was verified. (The user adds what they changed/rejected.)
3. Suggest a conventional commit message.
