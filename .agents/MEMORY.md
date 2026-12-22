# NexCV (`nexcv-mern`) Project Memory

Durable, verified engineering conventions and gotchas (`<= 150` lines; zero secrets or PII).

## Workspace & Tooling Conventions
- **OS / Shell:** Windows PowerShell 5.1 — use `;` (not `&&`) and PowerShell cmdlets instead of POSIX utilities (`grep`, `head`, `rm -rf`).
- **npm Workspaces DevDep Install Gotcha:** Running `npm install -D -w @nexcv/client <pkg>` against the existing lockfile can trigger npm Arborist `Cannot read properties of null (reading 'location')`. Workaround: add the approved package version entries directly to the workspace `package.json` (`client/package.json`, `server/package.json`, etc.) and run `npm install` at the repository root.
- **Quality Gate Commands (Root):**
  - `npm run typecheck` (`@nexcv/shared`, `@nexcv/server`, `@nexcv/client`)
  - `npm run lint` (`eslint shared/src server/src client/src`)
  - `npm test` (Vitest across all 3 workspaces)
  - `npm run build` (`shared` -> `server` -> `client`)

## Frontend Testing Convention (`@nexcv/client`)
- **Per-File jsdom Opt-In (`// @vitest-environment jsdom`):** Keep `client/vite.config.ts` on Vitest's default `node` environment so pure Node tests (`apiClient.test.ts`, `builderSyncQueue.test.ts`) stay fast. For React DOM or browser-event tests (`.test.tsx`, `cvBuilderStore.test.ts`), add `// @vitest-environment jsdom` on line 1 and run `afterEach(() => { cleanup(); vi.restoreAllMocks(); })` from `@testing-library/react`.
- **Installed Client Test DevDeps:** `jsdom`, `@testing-library/react`, `@testing-library/user-event` (`@testing-library/jest-dom` is not installed; use standard Vitest `expect` DOM assertions).

## Architecture & Security Invariants
- **No Dedicated `/profile` Page:** Account self-service lives in `AccountSettingsModal` + compact monthly quota strip on `/dashboard`; hardened photo uploads are scoped strictly to CV Builder headshots (`POST /api/v1/uploads/photo`).
- **Live Preview Sandboxing:** All dynamic HTML/CSS CV previews (`LiveA4Preview`, `TemplateLivePreview`, `TemplatePreviewCard`) render `renderCvHtml` output inside `<iframe sandbox="">` (strictly empty sandbox, zero `allow-scripts` / `allow-same-origin`).
- **Template `defaultDesign` Isolation:** Switching templates applies `defaultDesign` only when `!draft.hasCustomDesign`; user edits via `updateDesign` set `hasCustomDesign: true` per draft so existing/customized CVs are never clobbered.
- **Shared Sample Preview Data:** Canonical `SAMPLE_PREVIEW_CV` lives in `client/src/lib/samplePreviewCv.ts` (re-exported by `client/src/features/admin/templates/sampleCvData.ts`).
- **User-Scoped CV Upload Filenames (`<userId>_<id>.<ext>`):** `server/src/utils/uploadCleanup.ts` (`deleteOwnedUploadFiles`) enforces single-segment filenames starting with `${ownerUserId}_` (validated `ownerUserId` `/^[a-zA-Z0-9-]+$/`, `lstat` non-symlink, `realpath` containment inside `UPLOAD_DIR`) plus cross-user CV reference exclusion (`cvRepo.findReferencedPhotoUrls`) to prevent cross-user deletion IDOR. Sprint 9–10 photo uploads (`POST/DELETE /api/v1/uploads/photo`) must emit matching `<userId>_<uuid>.<ext>` filenames.
- **Plan Monthly Quotas & Option A Rollout:** `PLAN_MONTHLY_LIMITS` in `@nexcv/shared` (`free: 5/10/15`, `pro: 100/200/300`) drives `/api/v1/users/me` and `/dashboard` quota strip; all new users default to `free`, Admin switches `free`/`pro` in `/admin/users`, and user-facing UI shows clean quota usage without paywall/upgrade CTAs until billing is added.
- **Authenticated Password-Check Error Semantics:** Already-authenticated password confirmation routes (`PATCH /api/v1/users/me/password`, `DELETE /api/v1/users/me`) return `400 BAD_REQUEST` on wrong password (keeping `401` strictly for expired/revoked sessions so `client/src/lib/apiClient.ts` does not trigger 401 refresh rotation on a typo). `DELETE /api/v1/users/me` also blocks sole active admin self-delete (`400 BAD_REQUEST`).
- **Builder ↔ Dashboard Sync & Local Empty-State Contract:**
  - `DashboardPage` awaits `waitForPendingBuilderSaves` before `listCvsApi(signal)` and overlays/preserves pending/failed Zustand drafts via `mergeServerDrafts`; `onSaveSuccess` cancels in-flight `['cvs', userId]` queries and invalidates with `{ cancelRefetch: true }` so unmount-flushed `PATCH`es are never overwritten by a racing `GET`.
  - Guest local storage allows `drafts: []` (`{"drafts":[],"activeDraftId":""}` persisted on last-CV delete; `raw === null` still seeds 1 starter draft; `getActiveDraft()` uses a module-level stable `EMPTY_FALLBACK_DRAFT`; `window` `'storage'` syncs tabs when no server drafts are loaded).
  - Admin template mutations invalidate `TEMPLATE_BUNDLE_QUERY_KEY` (`['template-bundle']`) and sync/clear Zustand `activeTemplateBundle`; `useTemplateBundlePreview` explicitly sets `refetchOnWindowFocus: false` (`staleTime: 60_000`) to prevent O(N) focus refetch bursts while the active Builder template (`useBuilderSync`) stays focus-fresh.
  - Guest-to-Cloud CV import (`guestDraftStorage.ts`, `useGuestDraftImport.ts`, `GuestDraftImportBanner.tsx`) reads meaningful user-edited drafts directly from `STORAGE_KEY`, uploads sequentially with immediate per-draft local removal + empty-sentinel cleanup (`{"drafts":[],"activeDraftId":""}`), and guards mid-import unmount/logout/account-switch via live `AUTH_QUERY_KEY` cache + `mountedRef` + `sessionGenRef`/`importRunIdRef`.
  - `/dashboard` is authenticated-only (`AuthRouteGuard` -> `/login`); guests use `/builder` directly (with local draft recovery in `useBuilderSync.ts` never bouncing to `/dashboard`), and `BuilderToolbar` renders an auth-aware back link (`/` vs `/dashboard`) plus `BuilderAccountMenu` (guest `Sign in` vs authenticated circular monogram dropdown with `Dashboard` and `Sign out`).
- **Windows Dev MongoDB Atlas SRV DNS:** `server/src/config/db.ts` (`ensureWindowsDevSrvDns`) applies a `['8.8.8.8', '1.1.1.1']` fallback strictly on Windows non-production `mongodb+srv://` URIs when `dns.getServers()` is empty/loopback-only.
