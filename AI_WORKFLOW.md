# AI workflow

**Tool:** Claude Code (Claude Opus 5.5) in VS Code, used as a pair programmer for the whole build. Per-phase details are in [`docs/AI_LOG.md`](docs/AI_LOG.md).

## How I worked

1. **Spec before code.** Before writing any code I wrote a short spec set (in [`docs/`](docs/)): problem and scope, architecture and API contract, edge-case table, test plan, phased plan with a cut order, and conventions. I also wrote a [`CLAUDE.md`](CLAUDE.md) with the non-negotiable rules: access control only in `permissions.py`, no access → 404, every save carries a version, sanitize all HTML, all HTTP through one client, and only these import types. The AI read only the sections each phase needed.
2. **One phase per prompt:** skeleton + deploy → backend core → frontend core → import + sharing UI → hardening → docs. Each phase ended green on `pytest` and/or `npm run build`, with a short entry in the AI log and a commit.
3. **Deploy early.** The empty skeleton was live on Render in the first phase (Neon Postgres provisioned alongside), so deployment was never a last-minute risk.
4. **Manual testing between phases.** I ran the app locally after each phase, using demo steps the AI wrote, and fed problems back.

## What the AI generated
Nearly all code and tests:
- **Backend:** models, signed-cookie auth, permissions module, sanitizer, importer, routers.
- **Tests:** the backend test suite, now 68 tests.
- **Frontend:** API client, the single-flight autosave hook, the editor, the share dialog, import.
- **Deploy and docs:** Docker/Render config, and first drafts of these documents.

## Where I steered, changed or rejected
- **Branding:** I had every reference to the original company renamed to the neutral product name *EasyDocs*, so it could live on my public GitHub.
- **Concurrent editing:** in manual testing I found that when two windows edit the same document, the second saver is locked out and loses unsaved typing on reload. I asked the AI to explain the cause and lay out options first. They were: keep work on conflict plus early warning (~1 h); server-side step rebasing (~3–4 h); real-time co-editing with Yjs (~1 day). I **chose not to build any of them** within the timebox, and recorded co-editing as the main next step instead of shipping a half-solution.
- **Scope:** I kept the AI to the spec's in-scope list. Features like comments, history and export were deliberately left out.

## Where AI output needed correcting (and how it was caught)
| Issue | Caught by |
|---|---|
| A file named exactly `.md` was treated as having no extension (Python's `pathlib` sees it as a dotfile) | A filename edge-case test |
| `.docx` underline was silently dropped (mammoth's default) | Checking a claim while writing the README |
| "Switch user" from the editor logged out *before* the final autosave ran, losing the last seconds of typing | Phase 4 edge-case review |
| "Save failed" didn't say why, so a permanently too-large document looked retryable | Phase 4 edge-case review |
| After "Switch user" from inside a document, the next user was sent back to the *previous* user's document instead of their own list | Scripted browser run while recording the demo |
| Hook code that worked but broke React rules: self-referencing callback, a ref written during render, state set synchronously in an effect | Linter (`oxlint`) |
| Synchronous database work inside an `async` upload route, which would block the server | Code review during Phase 3 |

## How I verified
- **Automated:** `pytest` with 68 tests. They include a 24-case role matrix (owner, editor, viewer and stranger against every document and sharing action), plus tests for version conflicts, XSS stripping, every import path and rejection, cookie tampering, and idempotent seeding. Also strict TypeScript and lint, and a production build.
- **Edge cases:** every row of the spec's table is mapped to code and tests in [`docs/EDGE_CASE_REVIEW.md`](docs/EDGE_CASE_REVIEW.md).
- **Manual:** the reviewer flows were run locally with all three users, including a two-tab concurrent-edit test (which surfaced the lock-out described above). <!-- TODO (author): add "and on the live URL" once you've run them there. -->

<!-- TODO (author): add 2–3 lines in your own words: what you'd do differently, and one moment where you overrode the AI. Delete this comment. -->
