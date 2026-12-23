# Submission: EasyDocs

| Item | Location |
|---|---|
| **Live app** | https://easydocs-luvk.onrender.com (free tier: first load may take ~50 s; `/api/health` wakes it) |
| **Source code** | `easydocs-source.zip` in this folder, and https://github.com/brahmalabsai-arch/easydocs |
| **Demo video** (3–5 min) | Link in `VIDEO_URL.txt` |
| **Demo login** | No passwords: pick **Alice**, **Bob** or **Carol** on the sign-in screen (see README) |

## Files in this folder
- `easydocs-source.zip`: the full repository (no `node_modules`, `.env`, build output or database files)
- `README.md`: overview, demo walkthrough, local setup, tests, limitations, next steps
- `ARCHITECTURE.md`: decisions, priorities, cuts (about one page)
- `AI_WORKFLOW.md`: how AI was used, what was changed or rejected, how it was verified
- `SUBMISSION.md`: this file
- `VIDEO_URL.txt`: demo video link
- `screenshots/`: sign-in, documents list (owned + shared), editor, share dialog, viewer mode

## Quick check for reviewers
1. Open the live app → sign in as **Alice** → **New document** → format some text → refresh; it persists.
2. **Import file** → any file from `samples/` in the source.
3. **Share** → Bob *Can edit*, Carol *Can view* → **Switch user** to each to see the role enforced.

Backend tests: `cd backend && pytest -q` (68 passed).
