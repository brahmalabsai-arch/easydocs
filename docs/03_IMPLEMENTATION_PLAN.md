# EasyDocs — Implementation Plan, Deployment & Delivery

> Part of the spec set. Index: `docs/PRD.md`. Section numbers (§) are global across files.

## 11. Phase-wise implementation plan

Clock assumes build starts **12:45 IST**. Each phase = **one Claude Code prompt** (+ fixes), `/clear` between phases, CLAUDE.md carries context.

| Phase | Clock | Min | Goal | Done when |
|---|---|---|---|---|
| 0. Accounts & skeleton deploy | 12:45–13:05 | 20 | Repo scaffold, FastAPI `/api/health`, Vite app built & served by FastAPI, Dockerfile, render.yaml; Neon DB created; **deployed once** | Live URL returns health JSON + blank React page |
| 1. Backend core | 13:05–13:40 | 35 | models, config, db, security, permissions, sanitize, seed, all routers except import | `pytest` permission + sharing tests pass |
| 2. Frontend core | 13:40–14:25 | 45 | Login, TopBar, DocsList (owned/shared), Editor (Tiptap + toolbar + title + saver + status), viewer mode, 404 page | Full create→format→refresh loop works locally |
| 3. Import + Share UI | 14:25–14:50 | 25 | importer.py + endpoint + tests; ImportButton; ShareDialog (add/change/revoke); delete | Import 3 types; share Alice→Bob; Bob sees it |
| 4. Hardening + deploy | 14:50–15:10 | 20 | Run edge-case checklist, fix, redeploy, verify on live URL with all 3 users | Manual checklist green on prod |
| 5. Docs | 15:10–15:25 | 15 | README, ARCHITECTURE, AI_WORKFLOW (from AI_LOG), SUBMISSION, screenshots | Files complete and accurate |
| 6. Video + submit | 15:25–15:45 | 20 | 3–5 min Loom, VIDEO_URL.txt, zip source, Drive folder | Drive link shared |

**Cut order if behind schedule** (cut from the top): Tailwind polish → delete doc → share_count → 409 banner UI (keep server check) → .docx import (keep .txt/.md).

### Claude Code prompts (paste one per phase)

**Phase 0**
> Read CLAUDE.md and docs/02_ARCHITECTURE.md §4 and docs/05_CONVENTIONS.md §10. Scaffold the repo exactly as in the repo layout: backend FastAPI app with `/api/health`, config.py (pydantic-settings, DATABASE_URL normalization), db.py; frontend Vite React TS with Tailwind v4 (@tailwindcss/vite) and a placeholder App; FastAPI serves `frontend/dist` with SPA fallback for non-/api routes; vite dev proxy /api → :8000; multi-stage Dockerfile (node 20 build → python 3.12-slim, uvicorn on $PORT); render.yaml (docker, healthCheckPath /api/health, env DATABASE_URL/SECRET_KEY sync:false, COOKIE_SECURE=true); .env.example; .gitignore. Don't build features yet. Show me the run commands.

**Phase 1**
> Implement docs/02_ARCHITECTURE.md §5, §6 (all except import), §7 sanitization, and docs/04_EDGE_CASES_AND_TESTING.md §8 backend rows. Files: models, schemas, security (itsdangerous signed cookie `easydocs_session`, httpOnly, SameSite=Lax, secure from COOKIE_SECURE, 7 days), permissions (get_role, require_role; no access → 404, insufficient → 403), sanitize (nh3), seed (idempotent, docs/01_PROBLEM_STATEMENT.md §2), routers auth/users/documents/shares. create_all + seed on startup; engine pool_pre_ping. Then write tests/conftest.py, test_permissions.py, test_sharing.py, test_documents.py per docs/04_EDGE_CASES_AND_TESTING.md §9 and run pytest until green.

**Phase 2**
> Build the frontend per docs/01_PROBLEM_STATEMENT.md §3 F1–F4, F7, F8 and docs/02_ARCHITECTURE.md §7. api/client.ts typed wrapper; useAuth context (me / login / logout, 401 → /login); pages Login (seeded user cards, "Demo login" note), DocsList (New document, two sections, RoleBadge, empty states), Editor (Tiptap v3 StarterKit — underline is included in v3; headings levels 1–3; Placeholder), Toolbar with active states, inline title, useDocSaver single-flight saver exactly as §7, SaveStatus, Ctrl/Cmd+S, viewer read-only mode + banner, 409 banner, NotFound page. Clean, minimal Google-Docs-like look: centered page "paper", sticky toolbar. Verify `npm run build` passes.

**Phase 3**
> Implement import (docs/02_ARCHITECTURE.md §7 import pipeline, docs/04_EDGE_CASES_AND_TESTING.md §8 import rows) with python-markdown + mammoth, endpoint POST /api/documents/import, and test_import.py; frontend ImportButton (accept=".txt,.md,.markdown,.docx", helper text "Supports .txt, .md, .docx up to 5 MB", error toasts), ShareDialog (user select from /api/users, role select, list/change/revoke), owner-only Delete with confirm, share_count on owned docs. Run pytest and npm run build.

**Phase 4**
> Walk docs/04_EDGE_CASES_AND_TESTING.md §8 table row by row; for each, confirm it's handled (point to code) or fix it. Then list anything not handled.

**Phase 5**
> Draft README.md (live URL placeholder, seeded users, demo script for sharing, local setup for backend + frontend, env vars, tests, supported file types, known limitations, cold-start note), ARCHITECTURE.md (≤1 page: what I prioritized and why, from docs/02_ARCHITECTURE.md §4 and docs/01_PROBLEM_STATEMENT.md §3, cuts, next 2–4 hours), SUBMISSION.md (exact file list), AI_WORKFLOW.md skeleton built from docs/AI_LOG.md. Keep each tight; no claims that aren't true.
## 12. Deployment runbook

1. **Neon** (neon.tech, sign in with GitHub) → new project `easydocs` → copy pooled connection string.
2. **GitHub**: create `easydocs` repo, push.
3. **Render** (sign in with GitHub) → New → Blueprint (uses render.yaml) or Web Service → Docker, free plan → env vars: `DATABASE_URL` = Neon string, `SECRET_KEY` = random 32+ chars, `COOKIE_SECURE=true`.
4. Wait for build → open `/api/health` → open `/`.
5. Every later deploy = `git push` (auto-deploy).
## 13. Deliverables checklist (Google Drive folder)

- [ ] `easydocs-source.zip` (no node_modules, no .env, no .db)
- [ ] README.md · ARCHITECTURE.md · AI_WORKFLOW.md · SUBMISSION.md
- [ ] VIDEO_URL.txt (unlisted Loom/YouTube)
- [ ] Live URL + seeded users in README and SUBMISSION.md
- [ ] screenshots/ (login, docs list owned+shared, editor, share dialog, viewer mode)
- [ ] "What works / incomplete / next 2–4 hours" section in README

**Next 2–4 hours (for README):** export to Markdown/PDF, version history (snapshot on save every N min), real auth (hashed passwords or magic link), presence indicators via websockets, Alembic migrations, frontend tests (Vitest + Testing Library) for the saver.
## 14. Video outline (3–5 min)

1. 0:00 Problem + what I chose to build (20s)
2. 0:20 Login as Alice → create → format → refresh (60s)
3. 1:20 Import .docx/.md (30s)
4. 1:50 Share with Bob (editor) and Carol (viewer) → switch users → show enforcement (60s)
5. 2:50 Architecture: single service, permissions module, sanitized HTML, version check (40s)
6. 3:30 Deprioritized + why (20s)
7. 3:50 How AI helped, one thing I rejected, how I verified (40s)
## 15. Usage-budget rules for the build

- Use **Sonnet** in Claude Code for all phases; switch to Opus only if stuck on one bug >10 min.
- One phase per prompt; `/clear` after each commit. CLAUDE.md + PRD give context — don't re-explain.
- Point Claude at specific PRD sections instead of asking it to "read everything".
- Never let it read `node_modules`, `dist`, lockfiles, or the `.db` file.
- Run dev servers yourself in a separate terminal; ask Claude to run only `pytest` and `npm run build`.
- If a phase overruns by >10 min, apply the cut order in §11 instead of debugging further.
