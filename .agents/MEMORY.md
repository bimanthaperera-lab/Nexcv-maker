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
- **Per-File jsdom Opt-In (`// @vitest-environment jsdom`):** Keep `client/vite.config.ts` on Vitest's default `node` environment so existing pure Node tests (`apiClient.test.ts`, `cvBuilderStore.test.ts`, `builderSyncQueue.test.ts`) stay fast and unaffected. For React DOM component tests (`.test.tsx`), add `// @vitest-environment jsdom` on line 1 and run `afterEach(() => { cleanup(); vi.restoreAllMocks(); })` from `@testing-library/react`.
- **Installed Client Test DevDeps:** `jsdom`, `@testing-library/react`, `@testing-library/user-event` (`@testing-library/jest-dom` is not installed; use standard Vitest `expect` DOM assertions).

## Architecture & Security Invariants
- **No Dedicated `/profile` Page:** Account self-service lives in `AccountSettingsModal` + compact monthly quota strip on `/dashboard`; hardened photo uploads are scoped strictly to CV Builder headshots (`POST /api/v1/uploads/photo`).
- **Live Preview Sandboxing:** All dynamic HTML/CSS CV previews (`LiveA4Preview`, `TemplateLivePreview`, `TemplatePreviewCard`) render `renderCvHtml` output inside `<iframe sandbox="">` (strictly empty sandbox, zero `allow-scripts` / `allow-same-origin`).
- **Template `defaultDesign` Isolation:** Switching templates applies `defaultDesign` only when `!draft.hasCustomDesign`; user edits via `updateDesign` set `hasCustomDesign: true` per draft so existing/customized CVs are never clobbered.
- **Shared Sample Preview Data:** Canonical `SAMPLE_PREVIEW_CV` lives in `client/src/lib/samplePreviewCv.ts` (re-exported by `client/src/features/admin/templates/sampleCvData.ts`).
- **User-Scoped CV Upload Filenames (`<userId>_<id>.<ext>`):** `server/src/utils/uploadCleanup.ts` (`deleteOwnedUploadFiles`) enforces single-segment filenames starting with `${ownerUserId}_` (validated `ownerUserId` `/^[a-zA-Z0-9-]+$/`, `lstat` non-symlink, `realpath` containment inside `UPLOAD_DIR`) plus cross-user CV reference exclusion (`cvRepo.findReferencedPhotoUrls`) to prevent cross-user deletion IDOR. Sprint 9–10 photo uploads (`POST/DELETE /api/v1/uploads/photo`) must emit matching `<userId>_<uuid>.<ext>` filenames.
- **Plan Monthly Quotas & Option A Rollout:** `PLAN_MONTHLY_LIMITS` in `@nexcv/shared` (`free: 5/10/15`, `pro: 100/200/300`) drives `/api/v1/users/me` and `/dashboard` quota strip; all new users default to `free`, Admin switches `free`/`pro` in `/admin/users`, and user-facing UI shows clean quota usage without paywall/upgrade CTAs until billing is added.
- **Authenticated Password-Check Error Semantics:** Already-authenticated password confirmation routes (`PATCH /api/v1/users/me/password`, `DELETE /api/v1/users/me`) return `400 BAD_REQUEST` on wrong password (keeping `401` strictly for expired/revoked sessions so `client/src/lib/apiClient.ts` does not trigger 401 refresh rotation on a typo). `DELETE /api/v1/users/me` also blocks sole active admin self-delete (`400 BAD_REQUEST`).
