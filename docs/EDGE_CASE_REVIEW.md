# Edge-case review (Phase 4)

Each row of [§8 Validation & edge cases](04_EDGE_CASES_AND_TESTING.md) checked against the code. ✅ = handled and covered by an automated test · 🟢 = handled, verified by reading/building (frontend has no automated tests by design) · 📝 = documentation item.

| # | Area | Case | Status | Where | Test |
|---|---|---|---|---|---|
| 1 | Auth | No / invalid / tampered cookie → 401 → login | ✅ | [security.py `get_current_user`](../backend/app/security.py#L41) · [client.ts L60](../frontend/src/api/client.ts#L60) → [AuthProvider L12](../frontend/src/components/AuthProvider.tsx#L12) → [App.tsx L24](../frontend/src/App.tsx#L24) | `test_unauthenticated_is_401`, `test_tampered_cookie_is_401_and_cleared` |
| 2 | Auth | Cookie for a user that no longer exists → 401, cookie cleared | ✅ | [security.py](../backend/app/security.py#L41) (`_CLEAR_COOKIE`) | `test_cookie_for_deleted_user_is_401` |
| 3 | Docs | Non-numeric / unknown id → 404 | ✅ | [errors.py L26](../backend/app/errors.py#L26) (path 422 → 404), [permissions.py `require_role`](../backend/app/permissions.py#L37) | `test_bad_or_unknown_id_is_404` |
| 4 | Docs | Stranger opens a doc URL → "not found or no access" page | ✅ | [permissions.py](../backend/app/permissions.py#L37) · [EditorPage L18](../frontend/src/pages/EditorPage.tsx#L18) | role matrix (`dave` → 404) |
| 5 | Docs | Title empty/whitespace → 422; UI reverts | ✅ | [schemas.py `clean_title`](../backend/app/schemas.py#L17) · [EditorPage L131](../frontend/src/pages/EditorPage.tsx#L131) | `test_title_validation` |
| 6 | Docs | Title > 200 → 422; input `maxLength=200` | ✅ | [schemas.py](../backend/app/schemas.py#L17) · [EditorPage L177](../frontend/src/pages/EditorPage.tsx#L177) | `test_title_validation` |
| 7 | Docs | content_html > 1 MB → 413 "Document too large" | ✅ **fixed** | [services.py `check_content_size`](../backend/app/services.py#L38) · new: body > 2 MB rejected up front ([limits.py](../backend/app/limits.py#L19)); new: UI shows the reason ([EditorPage L250](../frontend/src/pages/EditorPage.tsx#L250)) | `test_content_too_large`, `test_oversized_json_body_rejected` |
| 8 | Docs | Script / iframe / onclick stripped | ✅ | [sanitize.py](../backend/app/sanitize.py#L14) on create, PATCH, import | `test_xss_is_stripped`, `test_markdown_extension_alias_and_xss` |
| 9 | Docs | Concurrent saves → 409, banner + Reload | ✅ | [services.py `update_document`](../backend/app/services.py#L104) (conditional `UPDATE … WHERE version`) · [useDocSaver L94](../frontend/src/hooks/useDocSaver.ts#L94) · [EditorPage L267](../frontend/src/pages/EditorPage.tsx#L267) | `test_stale_version_conflict` |
| 10 | Docs | Save fails (network) → error + Retry, content kept | 🟢 **improved** | [useDocSaver](../frontend/src/hooks/useDocSaver.ts) re-queues the failed patch under newer edits; banner now shows the reason ([EditorPage L250](../frontend/src/pages/EditorPage.tsx#L250)) | manual |
| 11 | Docs | Navigating away with unsaved changes → prompt + flush | 🟢 **fixed** | `beforeunload` ([useDocSaver L147](../frontend/src/hooks/useDocSaver.ts#L147)), flush on unmount (L151); **bug fixed:** "Switch user" now waits for pending saves before logging out ([TopBar L26](../frontend/src/components/TopBar.tsx#L26)) — previously the final save ran after the cookie was cleared and was lost | manual |
| 12 | Sharing | Share with owner → 400 | ✅ | [services.py L162](../backend/app/services.py#L162) | `test_share_validation` |
| 13 | Sharing | Unknown user_id → 404 | ✅ | [services.py L165](../backend/app/services.py#L165) | `test_share_validation` |
| 14 | Sharing | Invalid role → 422 | ✅ | `ShareIn.role: Role` enum | `test_share_validation` |
| 15 | Sharing | Re-share → upsert, no duplicate | ✅ | [services.py `upsert_share`](../backend/app/services.py#L160) + `UNIQUE(document_id, user_id)` | `test_reshare_upserts_without_duplicates` |
| 16 | Sharing | Editor/viewer call share endpoints → 403 | ✅ | `require_role(..., "owner")` in [shares.py](../backend/app/routers/shares.py) | role matrix |
| 17 | Sharing | Access revoked while doc open → "You no longer have access" | ✅ / 🟢 | 404 on next PATCH → [useDocSaver L95](../frontend/src/hooks/useDocSaver.ts#L95) → [EditorPage L279](../frontend/src/pages/EditorPage.tsx#L279) | `test_share_lifecycle` (server side) |
| 18 | Sharing | Owner deletes doc → shares cascade, others 404 | ✅ | [models.py L45](../backend/app/models.py#L45) `ON DELETE CASCADE` + explicit delete in [services.py L137](../backend/app/services.py#L137) (works on SQLite too) | `test_owner_delete_cascades_shares` |
| 19 | Import | Unsupported extension → 415 | ✅ | [importer.py `check_extension`](../backend/app/importer.py#L55) · client pre-check [ImportButton L19](../frontend/src/components/ImportButton.tsx#L19) | `test_rejections` (.pdf, .png, no ext) |
| 20 | Import | Empty file → 400 | ✅ | [importer.py L98/L105](../backend/app/importer.py#L98) (also whitespace-only text) | `test_rejections` |
| 21 | Import | > 5 MB → 413 | ✅ **improved** | [imports.py `_read_capped`](../backend/app/routers/imports.py#L18); new: Content-Length check rejects huge uploads before parsing ([limits.py](../backend/app/limits.py#L19)) | `test_oversize_upload_is_413`, `test_huge_upload_rejected_before_parsing` |
| 22 | Import | Corrupt / renamed .docx → 422 | ✅ | [importer.py L87/L91](../backend/app/importer.py#L87) (zip magic + mammoth errors) | `test_rejections` (fake + broken docx) |
| 23 | Import | Non-UTF-8 .txt → latin-1, never 500 | ✅ | [importer.py `decode_text`](../backend/app/importer.py#L62) | `test_txt_non_utf8_falls_back_to_latin1` |
| 24 | Import | Filename with path / odd chars | ✅ | [importer.py `title_from_filename`](../backend/app/importer.py#L48) (Windows paths, `../`, control chars, 200 cap, `.md` alone) | `test_title_from_filename` (6 cases) |
| 25 | Deploy | `postgres://` / `postgresql://` → `postgresql+psycopg://`, keeps `sslmode` | ✅ | [config.py](../backend/app/config.py#L11) | `test_database_url_normalization` |
| 26 | Deploy | Render cold start (~50 s) | 📝 | README (Phase 5); `/api/health` warms it | — |
| 27 | Deploy | Neon idle connection drop | 🟢 | [db.py L23](../backend/app/db.py#L23) `pool_pre_ping=True`, `pool_recycle=300` | — |

## Not handled / known limitations
- **One session per browser.** Signing in as another user in a second tab switches the cookie for every tab; the first tab then acts as the new user on its next request. Normal for cookie sessions; use a private window to demo two users side by side.
- **No live updates.** Other people's edits appear only on reload; simultaneous editing is *detected* (409 + banner), not merged.
- **Body-size pre-check uses `Content-Length`.** A chunked upload without that header skips the early 413, but is still stopped by the 5 MB read cap and the 1 MB content check.
- **Role changes while a doc is open** take effect on the next save (403/404 banner) or reload, not instantly.
- **Frontend behaviour (rows 10, 11, 17 UI) is verified manually**, not by automated tests (frontend tests are out of scope).
