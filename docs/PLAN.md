# Mission Plan — Admin Console Redesign & Safety Guardrails

> **Scope:** Apply the user-approved Admin Console design (`docs/admin-ui-preview.html`) across `AdminLayout`, `AdminDashboardPage`, `AdminTemplatesPage` (Catalog Grid/List + Client-Side Pagination + Full-Width 2-Pane Editor), and `AdminUsersPage` (Option 1 Safety Guardrails) with backend Suspend-before-Delete enforcement.
> **Master Test Cases:** [./test-cases.md](./test-cases.md) (`TC-ADM-020`–`TC-ADM-032`)
> **Diagrams Status:** Skipped — no architecture, route/site map, use-case, user-flow, or DB schema changes.
> **Execution Discipline:** Strictly 1 Specialist Task at a time -> Scoped verification -> Full workspace verification -> Mandatory Independent Reviewer (`PASS` before commit).

---

## 1. Goal & Clarified Scope

**Goal:** Implement the user-approved Admin Console redesign (`docs/admin-ui-preview.html`) across the Admin Shell, Platform Overview, Template Studio (Catalog Grid/List + Pagination + Full-Width 2-Pane Editor), and User Directory (Option 1 Safety Guardrails) with matching backend Suspend-before-Delete enforcement.

### In-Scope
- **Backend Defense-in-Depth (`server/`):** Enforce Suspend-before-Delete on `DELETE /api/v1/admin/users/:id` in `server/src/services/adminUsersService.ts` (`400 BAD_REQUEST` when target is not suspended) and update/expand `server/tests/adminUsers.test.ts`.
- **Admin Console Shell (`AdminLayout.tsx`):** Midnight-ink `#0F1429` studio sidebar rail with `#7C2AE8` left active indicator, live Template/User count pills from `useAdminStats()`, operator badge + `Return to Studio` (`/dashboard`), compact sticky top bar with dynamic breadcrumb & `New template` shortcut (`/admin/templates?create=1`), and accessible mobile slide-over drawer. `AdminRouteGuard.tsx` stays untouched.
- **Platform Overview (`AdminDashboardPage.tsx`):** Architectural 4-column hairline KPI ribbon (real `AdminStatsResponse` metrics only — no fabricated `%` delta chips), aggregate monthly metered usage panel + Free/Pro monthly limit reference cards sourced from `PLAN_MONTHLY_LIMITS` (`@nexcv/shared`), recent signups ledger with user monograms, and quick links to `/admin/templates` and `/admin/users`.
- **Template Studio (`client/src/features/admin/templates/` + `adminTemplatesApi.ts`):**
  - **Mode A (Catalog View):** Search (name/slug), Status filter (`All / Active / Inactive`), Category filter (`All / ATS / Modern / Tech / Executive`), **Grid (`6/page`) / List (`10/page`) view toggle**, client-side pagination bar (`Showing X–Y of Z`, `Previous`, `Page N of M`, `Next`), live scaled `<iframe sandbox="">` specimen cards (fetching active and inactive bundles via admin endpoint), clickable Active/Inactive status pill, and `+ New template` CTA.
  - **Mode B (Full-Width 2-Pane Studio Editor):** Top Action Bar (`All templates` back button with dirty guard, heading + status/unsaved badges + slug/version readout, quick template switcher `<select>`, `Delete`, `Discard`, `Save changes`), left editor pane (`Details & Tokens` with 5 preset accent swatches + dark `#0F1429` HTML & CSS code surfaces + clickable token chips), and right drafting-mat **Live A4 Proofing Canvas** with zoom/fit controls. Supports `?create=1` entry cleanly.
- **User Directory (`client/src/features/admin/users/`):**
  - **Option 1 Safety Guardrails:** Read-only Role badge (`Admin` shield / `User`), inline `Plan` `<select>`, visible reversible `Suspend` / `Unsuspend` button (disabled for self), and portal-rendered `...` More Actions menu (`UserRowActionsMenu.tsx`) with `Revoke active sessions`, `Reset monthly quota`, `Promote to Admin` / `Demote to User` (opening Role Change Confirmation Modal — typed target email required to promote), and `Delete user permanently` (enabled ONLY when `user.isSuspended && !isSelf`).
  - Operator-safe modal prose (zero raw field names such as `tokenVersion`, `isSuspended`, or `UsageQuota`).
- **Automated Tests:** Backend Supertest/unit tests (`adminUsers.test.ts`) + Frontend Vitest/RTL tests (`AdminLayout.test.tsx`, `AdminDashboardPage.test.tsx`, `AdminTemplatesPage.test.tsx`, `AdminUsersPage.test.tsx`).

### Out-of-Scope
- No changes to `AdminRouteGuard.tsx`, MongoDB Mongoose schemas, `shared/` schemas (`AdminStatsResponse` contract stays unchanged — no fake per-plan monthly usage breakdown), authentication/JWT/CORS config, or billing/paywall flows.
- No prototype-only chrome (`Interactive UI Preview` pill, fake `+12%` / `+18%` KPI deltas, or non-functional usage tier filter tabs).

---

## 2. Visual Design Direction (`frontend-design`)

- **Named Base Palette (aligned to `client/src/styles/index.css`):**
  - Canvas `#F8F9FC` (`bg-canvas`), Surface `#FFFFFF` (`bg-surface`), Hairline Border `#E3E7F0` (`border-border`), Midnight Studio Rail & Code Surface `#0F1429` (`bg-primary` / `#171E3A` active cell), Primary Ink `#0F1429` / Secondary `#4E5874`, Studio Violet Accent `#7C2AE8` (`bg-accent` / `#F3EDFF` soft wash / `#B48BFF` active rail icon).
- **Typography:** `Plus Jakarta Sans` (`font-display`) for headings, card titles, and wordmark; `Inter` (`font-sans`) for controls and dense tables; `JetBrains Mono` (`font-mono tabular-nums`) for counts, slugs, semver, billing cycles, dates, and code editors.
- **Restraint & Accessibility:** Left-aligned architectural studio clarity; single bold visual anchor (midnight `#0F1429` rail + code surfaces paired with the dotted `#F8F9FC` drafting-mat proofing canvas). Never pair `focus:outline-none` with `focus-visible:outline-2` (Tailwind v4 gotcha); respect `prefers-reduced-motion`.

---

## 3. Approval Gate Checklist

- **3+ Source/Config Files Modified/Created:** YES (17 files across `server/` and `client/` — **requires explicit user approval before editing any app code**).
- **DB Schema / Auth / CORS / Permission Changes:** NO (existing `requireAuth`, `requireRole('admin')`, and `AdminRouteGuard` untouched; backend delete check tightens safety only).
- **File Size Discipline:** Every created/modified source file stays **<= 350–400 lines** via cohesive module splits.

### Exact File Manifest
| Action | File Path | Est. Lines |
| :--- | :--- | :---: |
| MODIFY | `server/src/services/adminUsersService.ts` | ~295 |
| MODIFY | `server/tests/adminUsers.test.ts` | ~420 |
| MODIFY | `client/src/features/admin/components/AdminLayout.tsx` | ~230 |
| MODIFY | `client/src/features/admin/dashboard/AdminDashboardPage.tsx` | ~340 |
| MODIFY | `client/src/features/admin/api/adminTemplatesApi.ts` | ~190 |
| CREATE | `client/src/features/admin/templates/AdminTemplateCard.tsx` | ~210 |
| CREATE | `client/src/features/admin/templates/AdminTemplatesCatalog.tsx` | ~290 |
| MODIFY | `client/src/features/admin/templates/TemplateCodeEditor.tsx` | ~330 |
| MODIFY | `client/src/features/admin/templates/TemplateLivePreview.tsx` | ~205 |
| MODIFY | `client/src/features/admin/templates/AdminTemplatesPage.tsx` | ~335 |
| CREATE | `client/src/features/admin/users/UserRowActionsMenu.tsx` | ~200 |
| MODIFY | `client/src/features/admin/users/UserActionModals.tsx` | ~340 |
| MODIFY | `client/src/features/admin/users/AdminUsersPage.tsx` | ~340 |
| CREATE | `client/src/features/admin/components/AdminLayout.test.tsx` | ~160 |
| MODIFY | `client/src/features/admin/dashboard/AdminDashboardPage.test.tsx` | ~260 |
| CREATE | `client/src/features/admin/templates/AdminTemplatesPage.test.tsx` | ~280 |
| MODIFY | `client/src/features/admin/users/AdminUsersPage.test.tsx` | ~340 |

---

## 4. Locked Shared Contracts & Security Invariants

1. **Backend Suspend-before-Delete Contract (`server/src/services/adminUsersService.ts`):**
   - Route: `DELETE /api/v1/admin/users/:id` -> `AdminUsersService.deleteUser(actorId, targetId)`.
   - Guard order:
     1. `requireTargetUser(targetId)` (`400` invalid ID / `404` not found)
     2. Self-delete block (`actorId === target.id` -> `400 BAD_REQUEST`)
     3. Sole active admin block (`target.role === 'admin' && !target.isSuspended && activeAdmins <= 1` -> `400 BAD_REQUEST`)
     4. **Suspend-before-Delete guard:** `if (!target.isSuspended)` -> `throw new AppError(400, 'BAD_REQUEST', 'Suspend this account before deleting it permanently')`.
   - Response shape `AdminDeleteUserResponse` unchanged (`{ deleted: true, userId, deletedCvsCount, deletedQuotasCount }`).

2. **Admin Template Bundle Preview Hook (`client/src/features/admin/api/adminTemplatesApi.ts`):**
   - Export `useAdminTemplateBundlePreview(slug: string, enabled: boolean)` using `adminTemplateDetailKey(slug)` + `getAdminTemplateDetailApi(slug)` with `staleTime: 60_000`, `refetchOnWindowFocus: false`, `retry: false`.

3. **Template Studio Catalog & Pagination Invariants:**
   - View modes: `'grid'` (`PAGE_SIZE_GRID = 6`) | `'list'` (`PAGE_SIZE_LIST = 10`).
   - Client-side filtering over `useAdminTemplates('all')`: search (case-insensitive substring on `name` or `slug`), status (`'all' | 'active' | 'inactive'`), category (`'all' | TemplateCategory`).
   - Pagination invariant: changing `search`, `statusFilter`, `categoryFilter`, or `viewMode` resets `page` to `1`; deleting an item clamps `page` to `Math.max(1, totalPages)`.
   - `?create=1` entry invariant: navigating to `/admin/templates?create=1` enters Mode B (`editor`, `'create'`) when clean, or triggers the unsaved-changes guard when dirty; clears `create` param with `{ replace: true }` once applied.

4. **Live Preview Sandboxing Security Invariant:**
   - Every dynamic HTML/CSS template preview (`AdminTemplateCard.tsx` and `TemplateLivePreview.tsx`) MUST render `renderCvHtml(...)` output strictly inside `<iframe sandbox="" srcDoc={...} />` (empty sandbox attribute — zero `allow-scripts`, zero `allow-same-origin`).

5. **User Directory Row Guard & Modal Contracts (`client/src/features/admin/users/`):**
   - `UserRowGuardState`:
     ```ts
     export interface UserRowGuardState {
       isSelf: boolean;
       canChangeRole: boolean;
       canSuspend: boolean;
       canDelete: boolean; // !isSelf && target.isSuspended
       selfGuardReason: string | null;
       deleteGuardReason: string | null;
     }
     ```
   - `UserModalAction`:
     ```ts
     export type UserModalAction =
       | { type: 'suspend'; user: AdminUserSummary }
       | { type: 'revoke'; user: AdminUserSummary }
       | { type: 'reset-quota'; user: AdminUserSummary }
       | { type: 'role'; user: AdminUserSummary; nextRole: UserRole }
       | { type: 'delete'; user: AdminUserSummary };
     ```
   - Export `isEmailConfirmationValid(typedEmail: string, targetEmail: string): boolean` and preserve `isDeleteConfirmationValid` as an alias.
   - `UserRowActionsMenu.tsx` renders into `document.body` via `createPortal` with `position: fixed`, viewport clamping, `Escape` / outside-click / resize / scroll dismissal, and focus restoration.

---

## 5. Sprint Execution Plan (1 Sprint, 6 Sequential Tasks)

Execute **strictly 1 task at a time** in order, running each task's scoped verification check before moving to the next.

- [x] **Task A.1 — Backend Suspend-before-Delete Guard**
  - **Domain Specialist:** `Backend/API`
  - **Assigned Skills:** `security-and-hardening`, `test-driven-development`
  - **Owned Files:** `server/src/services/adminUsersService.ts`, `server/tests/adminUsers.test.ts`
  - **Scoped Verification:** `npm test -w @nexcv/server -- tests/adminUsers.test.ts` ; `npm run typecheck -w @nexcv/server`

- [x] **Task A.2 — Admin Console Shell & Platform Overview Redesign**
  - **Domain Specialist:** `Frontend/UI`
  - **Assigned Skills:** `frontend-design`
  - **Owned Files:** `client/src/features/admin/components/AdminLayout.tsx`, `client/src/features/admin/dashboard/AdminDashboardPage.tsx`
  - **Scoped Verification:** `npm test -w @nexcv/client -- src/features/admin/dashboard/AdminDashboardPage.test.tsx src/features/admin/components/AdminRouteGuard.test.tsx` ; `npm run typecheck -w @nexcv/client`

- [x] **Task A.3 — Template Studio Catalog View (Grid/List, Pagination & Live Specimen Cards)**
  - **Domain Specialist:** `Frontend/UI`
  - **Assigned Skills:** `frontend-design`
  - **Owned Files:** `client/src/features/admin/api/adminTemplatesApi.ts`, `client/src/features/admin/templates/AdminTemplateCard.tsx`, `client/src/features/admin/templates/AdminTemplatesCatalog.tsx`
  - **Scoped Verification:** `npm run typecheck -w @nexcv/client` ; `npm run lint`

- [x] **Task A.4 — Template Studio Full-Width 2-Pane Editor & Orchestrator**
  - **Domain Specialist:** `Frontend/UI`
  - **Assigned Skills:** `frontend-design`
  - **Owned Files:** `client/src/features/admin/templates/TemplateCodeEditor.tsx`, `client/src/features/admin/templates/TemplateLivePreview.tsx`, `client/src/features/admin/templates/AdminTemplatesPage.tsx`
  - **Scoped Verification:** `npm run typecheck -w @nexcv/client` ; `npm run lint`

- [x] **Task A.5 — User Directory Option 1 Safety Controls, Portal Menu & Modals**
  - **Domain Specialist:** `Frontend/UI`
  - **Assigned Skills:** `frontend-design`, `security-and-hardening`
  - **Owned Files:** `client/src/features/admin/users/UserRowActionsMenu.tsx`, `client/src/features/admin/users/UserActionModals.tsx`, `client/src/features/admin/users/AdminUsersPage.tsx`
  - **Scoped Verification:** `npm run typecheck -w @nexcv/client` ; `npm run lint`

- [x] **Task A.6 — Frontend Admin Console Test Suite**
  - **Domain Specialist:** `Frontend/UI`
  - **Assigned Skills:** `test-driven-development`
  - **Owned Files:** `client/src/features/admin/components/AdminLayout.test.tsx`, `client/src/features/admin/dashboard/AdminDashboardPage.test.tsx`, `client/src/features/admin/templates/AdminTemplatesPage.test.tsx`, `client/src/features/admin/users/AdminUsersPage.test.tsx`
  - **Scoped Verification:** `npm test -w @nexcv/client -- src/features/admin`

---

## 6. Final Verification Plan & Mandatory Independent Review Gate

After Task A.6 completes, execute full workspace verification from repository root (Windows PowerShell `;` syntax):
1. `npm run typecheck` (`@nexcv/shared`, `@nexcv/server`, `@nexcv/client`)
2. `npm run lint` (`eslint shared/src server/src client/src`)
3. `npm test` (Vitest across all 3 workspaces)
4. `npm run build` (`shared` -> `server` -> `client`)
5. **Mandatory Sprint Independent Review Gate:** Spawn independent Reviewer against the Sprint diff (verifying `<iframe sandbox="">`, backend Suspend-before-Delete enforcement, no fake metrics, operator-safe copy, portal clipping/a11y, Tailwind v4 `:focus-visible` hygiene, and file-size bounds). **Must achieve `PASS` before committing.**
