# Sprint 7 Mission Plan — Visual `TemplatePicker` Upgrade & Frontend Component Test Suite

> **Sprint Scope:** Complete remaining Sprint 7 deliverables (`S7-T02`, `S7-T03`, `S7-T04`, `S7-T05`, `S7-T06`; `S7-T01` is already `[x]`).  
> **Parent Roadmap:** [../plan.md](../plan.md) (`S7-T01` – `S7-T06`)  
> **Master Test Cases:** [./test-cases.md](./test-cases.md) (`TC-TPL-006`–`TC-TPL-011`, `TC-ADM-001`, `TC-ADM-003`, `TC-ADM-016`–`TC-ADM-018`)  
> **Diagrams Status:** Skipped — no architecture, route/site map, use-case, user-flow, or DB schema changes.  
> **Execution Discipline:** Strictly 1 Specialist Task at a time -> Scoped verification -> Full workspace verification -> Mandatory Independent P0/P1 Reviewer (`PASS` before commit).

---

## 1. Goal & Clarified Scope

**Goal:** Upgrade Builder's `TemplatePicker` into an editorial A4 specimen gallery with lazy-cached live previews, category filtering, non-destructive per-CV `defaultDesign` syncing, and resilient loading/empty/error fallbacks, backed by Vitest + jsdom component tests for Admin and Builder views.

### In-Scope
- **`S7-T02` Visual Specimen Gallery:** 2-column A4 specimen cards (`TemplatePreviewCard`) with lazy-cached live previews (`GET /api/v1/templates/:slug` via TanStack Query `['template-bundle', slug]` with `staleTime: Infinity`, `IntersectionObserver`, `ResizeObserver`, sandboxed `<iframe sandbox="">` rendering `renderCvHtml(SAMPLE_PREVIEW_CV, ...)`), `previewImageUrl` support, instant metadata-tinted A4 architectural placeholder fallback, category filter tabs (`All`, `ATS`, `Modern`, `Tech`, `Executive`), and category/tier badges.
- **`S7-T03` Active Highlight & Per-CV `defaultDesign` Sync:** Clear cobalt active card framing, instant cached bundle reuse on click, stale-click race guard, and per-CV `hasCustomDesign` isolation so `defaultDesign` (`accentColor`, `fontFamily`, `fontScale`, `lineHeight`, `sectionGap`) applies **only** on a brand-new unmodified CV and never clobbers customized `draft.design`, `sectionOrder`, `hiddenSections`, or `draft.content`.
- **`S7-T04` Graceful Fallback States:** Dedicated A4 card skeleton grid (`role="status"`), empty-catalog state, empty-category sub-state (`Show all`), and inline API error panel (`role="alert"`) with a working **Retry** button so Builder remains usable via the neutral Studio wireframe if templates fail to load.
- **`S7-T05` Frontend Component Tests:** Install `jsdom`, `@testing-library/react`, and `@testing-library/user-event` as devDependencies in `@nexcv/client`, keep existing Node `.test.ts` suites unchanged, and add `.test.tsx` (`// @vitest-environment jsdom`) suites for `AdminRouteGuard`, `AdminDashboardPage`, `AdminUsersPage`, and `TemplatePicker` (+ store unit tests for `S7-T03`).
- **`S7-T06` Full QA & Review Gate:** Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, update `docs/test-cases.md` statuses & `plan.md`, and complete Mandatory Independent P0/P1 Adversarial Review before committing Sprint 7 to `dev`.

### Out-of-Scope
- Any backend Express routes, MongoDB schemas, seed scripts, auth/CORS config, or `@nexcv/shared` contract changes (zero server/shared edits).
- Server-side screenshot generation or CDN thumbnail uploads (`previewImageUrl` is supported if present on a template, otherwise lazy live iframe preview renders client-side).
- Modifying `S7-T01` (already completed and reviewed) or Sprint 8+ Account Settings / PDF / AI features.

---

## 2. Approval Gate Checklist

| Gate Item | Impact | Approval Required |
| :--- | :--- | :---: |
| **3+ Source/Config Files Modified/Created** | ~14 client files (6 modified, 6 new source/test files + `client/package.json` & root `package-lock.json`) | **Yes** |
| **New devDependencies (`@nexcv/client`)** | `jsdom`, `@testing-library/react`, `@testing-library/user-event` (confirmed by user; test-only, zero runtime bundle impact) | **Yes (Confirmed)** |
| **DB Schema / Migrations** | None | No |
| **Auth / CORS / Permissions / Backend API** | None (read-only consumption of existing `GET /api/v1/templates` & `GET /api/v1/templates/:slug`) | No |
| **Breaking Changes** | None (`setTemplateSlug` & `sampleCvData.ts` export `SAMPLE_PREVIEW_CV` preserved for backwards compatibility) | No |

---

## 3. UI Visual Direction (`frontend-design`)

**Subject & Aesthetic:** NexCV **Editorial Typesetting Console** — a calm, architectural specimen tray inside the Builder Design rail (`max-w-xl`, typically `360px–520px` wide) where authors compare scaled A4 paper sheets directly beside their live canvas.

### Compact Token System (Locked to `client/src/styles/index.css`)
- **Color Palette:**
  - Recessed Gallery Mat: `Canvas` `#F8F9FA` (`bg-canvas`)
  - Specimen Paper & Card Surface: `Surface` `#FFFFFF` (`bg-surface`)
  - Skeleton & Neutral Pill Fill: `Subtle` `#F3F4F6` (`bg-surface-subtle`)
  - Typography: `Ink` `#111827` (`text-ink`), `Secondary` `#6B7280` (`text-ink-secondary`), `Muted` `#9CA3AF` (`text-ink-muted`)
  - Structural Hairlines: `Border` `#E5E7EB` (`border-border`), `Border Strong` `#D1D5DB` (`border-border-strong`)
  - Active Focus Accent (selected specimen frame + active badge/check): `Cobalt` `#2563EB` (`border-accent`, `ring-accent`, `bg-accent-soft` `#EFF6FF`)
  - Error Alert Accent: `Danger` `#DC2626` / `#FEF2F2` (`text-danger`, `bg-danger-soft`)
- **Typography:** `Inter` (`font-sans`, sentence case) for headings, template names, category tabs, and copy; `JetBrains Mono` (`font-mono tabular-nums`) strictly for version tags (`v1.0.0`), tab counts, and compact metadata tokens.

### Layout & Wireframe (Left-Aligned Inside `DesignPanel`)
```text
+---------------------------------------------------------------+
| Templates                             [Wireframe]  [v1.0.0]   |
| [All 5] [ATS 2] [Modern 1] [Tech 1] [Executive 1]             |
| (Optional when hasCustomDesign: "Custom design preserved.")   |
|                                                               |
| +---------------------------+  +---------------------------+  |
| | [Cobalt Active Frame] (✓) |  | [Quiet 1px Border Frame]  |  |
| |  +---------------------+  |  |  +---------------------+  |  |
| |  |  Scaled A4 Paper    |  |  |  |  Scaled A4 Paper    |  |  |
| |  |  aspect-[210/297]   |  |  |  |  aspect-[210/297]   |  |  |
| |  |  sandbox="" iframe  |  |  |  |  or tinted specimen |  |  |
| |  +---------------------+  |  |  +---------------------+  |  |
| | Classic Minimal    [ATS]  |  | Executive Serif [Pro][Ex] |  |
| | ● Inter                   |  | ● Georgia                 |  |
| +---------------------------+  +---------------------------+  |
+---------------------------------------------------------------+
```
- **Card Anatomy (`TemplatePreviewCard`):** Single interactive `<button type="button" aria-pressed={isSelected}>` (no nested interactive controls).
  - **Upper Specimen Stage:** Recessed matte frame (`bg-canvas p-2 border-b border-border`) holding a true A4 sheet (`aspect-[210/297] rounded-[2px] border border-border bg-surface shadow-studio-xs overflow-hidden`). Active card gets `border-accent ring-1 ring-accent/30` plus a top-right cobalt check pill (`bg-accent text-white`).
  - **Instant Architectural Placeholder:** Before `IntersectionObserver` triggers, while loading, or on bundle fetch/render error, displays a quiet metadata-tinted A4 wireframe (header rule tinted with `template.defaultDesign.accentColor`, category-aware line blocks for `ats` / `modern` / `tech` / `executive`) — zero spinner spam.
  - **Lower Metadata Bar:** Left-aligned template `name` (`text-xs font-semibold text-ink truncate`), category `Badge` (`neutral`), `Pro` `Badge` (`accent`) when `tier === 'pro'`, and a single-line design hint (`8px` circular swatch in `defaultDesign.accentColor` + `defaultDesign.fontFamily` label).
- **Category Filter Strip:** Wrapped WAI-ARIA `role="tablist"` (`aria-label="Filter templates by category"`) with `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation.
- **Fallback States (`S7-T04`):**
  - *Loading:* `role="status" aria-label="Loading templates"` 2-column grid of 4 A4-proportioned skeleton cards (`animate-pulse bg-surface-subtle`).
  - *Error:* `role="alert"` surface card (`border-danger/25 bg-surface`) stating `"Unable to load templates"` + brief explanation that neutral Studio wireframe stays active + **`Retry`** button (`loading={templatesQuery.isFetching}`).
  - *Empty Catalog:* Dashed editorial container stating `"No published templates available"` + **`Refresh`** button.
  - *Empty Category:* Compact inline prompt `"No templates in {Category} yet."` + **`Show all`** button.

---

## 4. Locked Shared Contracts & Store Semantics

### 4.1 Shared Preview Sample (`client/src/lib/samplePreviewCv.ts`)
- **New canonical module:** `client/src/lib/samplePreviewCv.ts` exporting `export const SAMPLE_PREVIEW_CV: CvRenderInput`.
- **Backwards-compatible re-export:** `client/src/features/admin/templates/sampleCvData.ts` re-exports `export { SAMPLE_PREVIEW_CV } from '../../../lib/samplePreviewCv';`.

### 4.2 Template API & TanStack Query Keys (`client/src/features/builder/api/templateApi.ts`)
Preserve existing `listTemplatesApi` and `getTemplateBundleApi` exports and add:
- `TEMPLATES_LIST_QUERY_KEY = ['templates'] as const`
- `templateBundleQueryKey(slug: string) => ['template-bundle', slug] as const`
- `useTemplateBundlePreview(slug: string, enabled: boolean)` (`useQuery<TemplateBundle>`, `staleTime: Infinity`, `retry: false`)
- `TemplatePicker` selects a template via `queryClient.fetchQuery({ queryKey: templateBundleQueryKey(template.slug), queryFn: () => getTemplateBundleApi(template.slug), staleTime: Infinity })`.

### 4.3 Store Semantics & Strict Per-CV `defaultDesign` Isolation
Files: `client/src/features/builder/store/types.ts`, `persistence.ts`, `cvBuilderStore.ts`

1. **`StudioCvDraft` (`store/types.ts`):**
   - Add `hasCustomDesign?: boolean;` (client-side per-draft flag; **not** serialized to `UpdateCvInput`).
   - Export `isDefaultTypographyDesign(design: CvDesign): boolean` comparing the 5 `TemplateDefaultDesign` fields (`accentColor` case-insensitively, `fontFamily`, `fontScale`, `lineHeight`, `sectionGap`) against `createDefaultCvDesign()`.
   - `createNewDraft(title)`: initializes `hasCustomDesign: false`.
   - `cvDocumentToDraft(doc)`: sets `hasCustomDesign: !isDefaultTypographyDesign(doc.design) || doc.templateSlug !== null`.
2. **Persistence (`store/persistence.ts`):**
   - Add `hasCustomDesign: z.boolean().optional()` to `PersistedDraftSchema`.
   - Derive `!isDefaultTypographyDesign(draft.design) || draft.templateSlug !== null` when hydrating legacy localStorage drafts where `hasCustomDesign` is `undefined`.
3. **Store Actions (`store/cvBuilderStore.ts`):**
   - Preserve `setTemplateSlug(slug: string | null)`.
   - Add `applyTemplateSelection: (slug: string | null, defaultDesign?: TemplateDefaultDesign) => void`:
     - If `slug === null`: sets `draft.templateSlug = null` only.
     - If `slug !== null`: sets `draft.templateSlug = slug`. ONLY when `!draft.hasCustomDesign && defaultDesign`: merges `{ accentColor, fontFamily, fontScale, lineHeight, sectionGap }` from `defaultDesign` into `draft.design` while preserving `sectionOrder`, `hiddenSections`, `content`, and keeping `hasCustomDesign = false`.
     - When `draft.hasCustomDesign === true`: updates ONLY `draft.templateSlug`; `draft.design` and `draft.content` stay completely untouched.
   - `updateDesign(patch)`: sets `hasCustomDesign: true` on the active draft only (strict per-CV isolation).
   - `resetActiveDraft()`: resets `design`, `content`, and `hasCustomDesign: false`.
   - `duplicateDraft(id)`: copies `hasCustomDesign` independently onto the cloned draft.
   - `upsertServerDraft(doc, select)`: preserves in-memory `hasCustomDesign` when `id` and `updatedAt` match an existing in-store draft; otherwise uses `cvDocumentToDraft(doc)`.

### 4.4 `TemplatePreviewCard` Props (`client/src/features/builder/design/TemplatePreviewCard.tsx`)
```ts
export interface TemplatePreviewCardProps {
  template: TemplateMetadata;
  isSelected: boolean;
  isLoadingSelection: boolean;
  onSelect: (template: TemplateMetadata) => void;
}
```
- Safe sandboxed iframe (`sandbox=""`, `tabIndex={-1}`, `aria-hidden="true"`, `pointer-events-none`) with `try/catch` around `renderCvHtml` and graceful fallback when `IntersectionObserver`/`ResizeObserver` are absent.

### 4.5 Vitest + jsdom Test Environment (`S7-T05`)
- Install devDeps in `@nexcv/client`: `jsdom`, `@testing-library/react`, `@testing-library/user-event`.
- Keep `client/vite.config.ts` default `node` environment unchanged so existing Node `.test.ts` suites continue passing untouched.
- New `.test.tsx` DOM suites use `// @vitest-environment jsdom` on line 1 and `afterEach(() => { cleanup(); })`.

---

## 5. Sequential Specialist Tasks (Strictly 1 Task at a Time)

- [x] **Task 7.1 `[Frontend/Store & Shared-Lib]` — Shared `SAMPLE_PREVIEW_CV`, Template Query Helpers & Per-CV `defaultDesign` Store Isolation (`S7-T03` Foundation)**
  - **Assigned Skills:** `None`
  - **Owned Files:** `client/src/lib/samplePreviewCv.ts` *(new)*, `client/src/features/admin/templates/sampleCvData.ts`, `client/src/features/builder/api/templateApi.ts`, `client/src/features/builder/store/types.ts`, `client/src/features/builder/store/persistence.ts`, `client/src/features/builder/store/cvBuilderStore.ts`, `client/src/features/builder/store/cvBuilderStore.test.ts`
  - **Verify:** `npm run typecheck -w @nexcv/client; npm test -w @nexcv/client`

- [x] **Task 7.2 `[Frontend/UI]` — Build `TemplatePreviewCard` with Lazy-Cached Sandboxed A4 Previews (`S7-T02`)**
  - **Assigned Skills:** `frontend-design`
  - **Owned Files:** `client/src/features/builder/design/TemplatePreviewCard.tsx` *(new)*
  - **Verify:** `npm run typecheck -w @nexcv/client; npm run lint`

- [x] **Task 7.3 `[Frontend/UI]` — Upgrade `TemplatePicker` with Category Filter Tabs, Active Sync & Graceful Fallback States (`S7-T02`, `S7-T03`, `S7-T04`)**
  - **Assigned Skills:** `frontend-design`
  - **Owned Files:** `client/src/features/builder/design/TemplatePicker.tsx`
  - **Verify:** `npm run typecheck -w @nexcv/client; npm run lint; npm run build -w @nexcv/client`

- [x] **Task 7.4 `[Test/Infra]` — Install `@nexcv/client` DOM Test DevDeps & Add `AdminRouteGuard` + `AdminDashboardPage` Tests (`S7-T05` Part 1)**
  - **Assigned Skills:** `None`
  - **Owned Files:** `client/package.json`, `package-lock.json`, `client/src/features/admin/components/AdminRouteGuard.test.tsx` *(new)*, `client/src/features/admin/dashboard/AdminDashboardPage.test.tsx` *(new)*
  - **Verify:** `npm run typecheck -w @nexcv/client; npm test -w @nexcv/client; npm run lint`

- [x] **Task 7.5 `[Test/Frontend]` — Add `AdminUsersPage` & `TemplatePicker` Component Tests (`S7-T05` Part 2)**
  - **Assigned Skills:** `None`
  - **Owned Files:** `client/src/features/admin/users/AdminUsersPage.test.tsx` *(new)*, `client/src/features/builder/design/TemplatePicker.test.tsx` *(new)*
  - **Verify:** `npm run typecheck -w @nexcv/client; npm test -w @nexcv/client; npm run lint`

- [x] **Task 7.6 `[QA / Phase C]` — Full Workspace Verification, Docs Sync & Independent P0/P1 Adversarial Review (`S7-T06`)**
  - **Assigned Skills:** Reviewer (`verification-before-completion`, `security-and-hardening`)
  - **Docs Sync:** `docs/test-cases.md` (Sprint 7 TC statuses -> `Automated (Pass)`), `plan.md` (`S7-T02`–`S7-T06` -> `[x]`)
  - **Verify:** `npm run typecheck; npm run lint; npm test; npm run build` + Independent Reviewer `PASS — No critical issues found.`

---

## 6. Sprint 7 Test Case Traceability Table (`docs/test-cases.md`)

| TC ID | Sprint Task | Type | Test File(s) | Verifiable Assertions |
| :--- | :---: | :---: | :--- | :--- |
| **TC-TPL-006** | Task 7.2, 7.3, 7.5 | Positive | `TemplatePicker.test.tsx` | 2-column A4 specimen cards, `<iframe sandbox="">` (or `previewImageUrl`/tinted fallback), name, category/tier badges, `defaultDesign` hint, cobalt active border (`aria-pressed="true"`). |
| **TC-TPL-007** | Task 7.3, 7.5 | Positive / Edge | `TemplatePicker.test.tsx` | Clicking `All`, `ATS`, `Modern`, `Tech`, `Executive` tabs filters templates; empty category offers `Show all`; switching back to `All` restores full catalog. |
| **TC-TPL-008** | Task 7.1, 7.3, 7.5 | Edge | `cvBuilderStore.test.ts`, `TemplatePicker.test.tsx` | On brand-new unmodified CV, switching `classic-minimal` -> `executive-serif` updates `templateSlug` AND applies 5 `defaultDesign` fields while preserving `content`, `sectionOrder`, `hiddenSections`. |
| **TC-TPL-009** | Task 7.1, 7.3, 7.5 | Edge | `cvBuilderStore.test.ts`, `TemplatePicker.test.tsx` | After `updateDesign`, switching templates updates ONLY `templateSlug`, preserving customized `draft.design` & `draft.content` with strict per-CV isolation. |
| **TC-TPL-010** | Task 7.3, 7.5 | Edge | `TemplatePicker.test.tsx` | Pending fetch renders `role="status"` A4 skeleton grid; empty `[]` renders graceful empty-catalog card without crash. |
| **TC-TPL-011** | Task 7.3, 7.5 | Negative | `TemplatePicker.test.tsx` | Failed fetch renders `role="alert"` fallback card with working **Retry** button that reloads catalog on recovery. |
| **TC-ADM-001** | Task 7.4 | Security | `AdminRouteGuard.test.tsx` | Loading state while auth resolves; Guest -> `/login`; `role: 'user'` -> `/dashboard`; `role: 'admin'` renders outlet/children. |
| **TC-ADM-003** | Task 7.4 | Positive / Negative | `AdminDashboardPage.test.tsx` | Skeleton loading, error fallback + **Retry**, KPI cards, monthly usage breakdown, recent signups table (+ empty state), links to `/admin/templates` & `/admin/users`. |
| **TC-ADM-016** | Task 7.5 | Positive | `AdminUsersPage.test.tsx` | Debounced search, Role/Plan/Status filters, Clear filters, tabular `cvCount`/quota metrics, Previous/Next pagination controls. |
| **TC-ADM-017** | Task 7.5 | Security | `AdminUsersPage.test.tsx` | `getRowGuardState` & self-row disable role select, Suspend, and Delete with explanatory `title`; non-self rows stay actionable. |
| **TC-ADM-018** | Task 7.5 | Security | `AdminUsersPage.test.tsx` | Suspend, Revoke Sessions, Reset Quota, and Delete modals confirm cleanly; Delete disabled until exact email matches (`isDeleteConfirmationValid`) and refreshes directory. |
