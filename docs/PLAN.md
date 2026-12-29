# Sprint 18 Mission Plan — Consumer Landing Page Redesign & Production Navigation Shell

> **Sprint Scope:** Complete Sprint 18 (`S18-T01` – `S18-T07`) — Consumer Landing Page Redesign & Production Navigation Shell.  
> **Parent Roadmap:** [../plan.md](../plan.md) (`S18-T01` – `S18-T07`)  
> **Master Test Cases:** [./test-cases.md](./test-cases.md) (`TC-UI-001`–`TC-UI-005`, `TC-UI-009`–`TC-UI-013`)  
> **Diagrams Status:** Skipped — no architecture, route/site map, use-case, user-flow, or DB schema changes.  
> **Execution Discipline:** Strictly 1 Specialist Task at a time -> Scoped verification -> Full workspace verification -> Mandatory Independent P0/P1 Reviewer (`PASS` before commit).

---

## 1. Goal & Clarified Scope

**Goal:** Transform NexCV's public `/` storefront (`StudioHomePage`) and top navigation (`StudioHeader`) from Phase 1 developer scaffolding into a high-craft, conversion-ready **Editorial Swiss Studio** consumer experience featuring live sandboxed A4 CV previews, an interactive real-template showcase with seamless `?template=<slug>` handoff into `/builder`, role-aware navigation, and an accessible responsive mobile drawer.

### In-Scope (Mapped to `plan.md` `S18-T01`–`S18-T07` & `docs/test-cases.md` Suite 11)
- **`S18-T01` (Scaffolding Removal):** Remove `HealthStatusCard`, `Platform architecture` / `Studio tokens` tabs, `Studio settings` modal, and unused `useSystemHealth` polling from public UI.
- **`S18-T02` (Consumer Hero + Live Interactive A4 Stage):** Build a conversion-focused Editorial Swiss Hero with role-aware primary/secondary CTAs and an interactive live A4 paper stage rendering real templates (`GET /api/v1/templates` + `GET /api/v1/templates/:slug`) through `@nexcv/shared` `renderCvHtml` + `SAMPLE_PREVIEW_CV` inside `<iframe sandbox="" srcDoc={...} />`, with live template switching and a graceful offline/error specimen fallback.
- **`S18-T03` (Dynamic `#templates` Template Gallery & `?template=<slug>` Handoff):** Build a dedicated `#templates` Template Gallery with category filters (`All`, `ATS`, `Modern`, `Tech`, `Executive`), scaled sandboxed A4 specimen cards, skeleton/empty/retry states, and one-click **"Use template"** launch into `/builder?template=<slug>` with strict slug validation and Guest + Authenticated handoff inside `useBuilderSync.ts`.
- **`S18-T04` (3-Step Workflow, Capabilities Bento, Guest vs. Free Account Strip & Footer):** Build consumer-safe workflow (`01 / 02 / 03`), 4-capability architectural bento, a clean Guest vs. Free Account value comparison strip (zero pricing tables, paywalls, or upgrade CTAs), bottom CTA band, and clean footer.
- **`S18-T05` (Remove API Latency Badge):** Completely remove the `API <n>ms` health badge and `useSystemHealth` hook call from `StudioHeader` (and delete unused `HealthStatusCard.tsx` + `useSystemHealth.ts` once `StudioHomePage.tsx` drops its import).
- **`S18-T06` (Role-Aware `StudioHeader` & Account Menu):** Refine `StudioHeader` links by auth role — Guest (`Templates`, `Builder`, `Sign in`, `Get started`), User (`Dashboard`, `Builder`, Account menu -> `Account settings` modal & `Sign out`), Admin (+ `Admin` -> `/admin`).
- **`S18-T07` (Accessible Responsive Mobile Drawer):** Add a portal-rendered mobile navigation drawer (`sm:hidden`) with full focus trap, initial focus management, `Escape` & backdrop dismissal, body scroll lock, route-change auto-close, and StrictMode-safe focus restoration.

### Out-of-Scope
- Backend API routes, Mongoose schemas, auth/CORS policies, or server error copy (deferred to Sprint 19 `S19-T04`).
- `LoginPage`, `RegisterPage`, `DashboardPage`, and `BuilderToolbar` visual/copy sweep (Sprint 19 `S19-T01`–`S19-T04` — note: `DashboardAccountQuota.test.tsx` is updated strictly to match the new `StudioHeader` Account menu trigger contract).
- Pricing tables, subscription tiers, upgrade CTAs, or billing UI.
- New npm packages or third-party animation/UI libraries.

---

## 2. Approval Gate Checklist

| Gate Dimension | Impact | Details |
| :--- | :--- | :--- |
| **Total Files Touched** | **15 files** (≥ 3 — **requires explicit user approval before coding**) | **6 Created**, **7 Modified**, **2 Deleted** (100% inside `client/`) |
| **Created Files (6)** | Frontend UI & Tests | `client/src/components/layout/StudioMobileDrawer.tsx`, `client/src/features/landing/HeroSection.tsx`, `client/src/features/landing/TemplateShowcaseSection.tsx`, `client/src/features/landing/WorkflowCapabilitiesSection.tsx`, `client/src/features/landing/StudioHomePage.test.tsx`, `client/src/features/builder/hooks/useBuilderSync.templateHandoff.test.tsx` |
| **Modified Files (7)** | Frontend UI, Hook, CSS, HTML & Tests | `client/src/components/layout/StudioHeader.tsx`, `client/src/components/layout/StudioHeader.test.tsx`, `client/src/features/dashboard/DashboardAccountQuota.test.tsx`, `client/src/features/landing/StudioHomePage.tsx`, `client/src/features/builder/hooks/useBuilderSync.ts`, `client/src/styles/index.css`, `client/index.html` |
| **Deleted Files (2)** | Dead Dev Scaffolding | `client/src/features/landing/HealthStatusCard.tsx`, `client/src/hooks/useSystemHealth.ts` *(deleted in Task 18.4 after zero remaining imports verified)* |
| **DB / Schema Changes** | **None** | Zero changes in `server/` or `shared/` |
| **Auth / CORS / Permissions** | **None** | Existing httpOnly cookie auth, `AuthRouteGuard`, `AdminRouteGuard`, and `useSignOutWithDraftGuard` untouched |
| **New Packages** | **None** | Uses existing React 18, Tailwind CSS v4, Lucide icons, TanStack Query, React Router v7, `@nexcv/shared` |
| **Security & Copy Guarantees** | **Enforced** | Every dynamic CV preview uses `<iframe sandbox="" srcDoc={...} />` (empty sandbox, no `allow-scripts` / `allow-same-origin`). Zero internal jargon (`MongoDB`, `MERN`, `Puppeteer`, `Multer`, `Gemini`, `Zod`, `@nexcv/shared`, `Phase 1–3`) in `/` or `StudioHeader`. |

---

## 3. UI Visual Direction & Section Wireframe (`frontend-design`)

### Aesthetic Direction: **Editorial Swiss Studio**
Grounded in the real artifact of NexCV's domain — the **typeset A4 curriculum vitae page (`210 × 297 mm`)** — the page reads like a refined typographic drafting table rather than a generic SaaS template.

#### Design Tokens (Aligned 1:1 with `client/src/styles/index.css`)
- **Base Palette (6 Core Values):**
  1. `Canvas` `#F8F9FA` (`bg-canvas`) — architectural drafting-table ground
  2. `Paper White` `#FFFFFF` (`bg-surface`) — crisp A4 sheet & active surface planes
  3. `Hairline Rule` `#E5E7EB` (`border-border`) / `Strong Rule` `#D1D5DB` (`border-border-strong`) — Swiss structural gridlines
  4. `Primary Ink` `#111827` (`text-ink`) & `Studio Charcoal` `#18181B` (`bg-primary`) — headlines & primary buttons
  5. `Slate Secondary` `#6B7280` (`text-ink-secondary`) — calm editorial body copy (`max-w-[54ch]`)
  6. `Studio Cobalt` `#2563EB` (`text-accent` / `border-accent`) + `Cobalt Wash` `#EFF6FF` (`bg-accent-soft`) — active template ring, focus outlines, restrained precision accents
- **Typography Scale (`Inter` + `JetBrains Mono`, zero extra webfont downloads):**
  - Hero Display `h1`: `text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-[-0.035em] leading-[1.06] text-ink`
  - Section Headings `h2`: `text-2xl sm:text-[2rem] font-semibold tracking-[-0.025em] leading-[1.15] text-ink`
  - Body Copy: `text-base leading-relaxed text-ink-secondary max-w-[54ch]`
  - `JetBrains Mono`: Reserved strictly for structured metadata (`A4 · 210 × 297 mm`, step indices `01` / `02` / `03`, template category counts).
- **Editorial Discipline:**
  - Hairline rules (`border-t border-border`), generous breathing room (`py-16 sm:py-24`), crisp sentence-case headings — zero ALL-CAPS decorative eyebrows, zero gradient blobs, zero repetitive identical card grids.
  - One signature visual focal point: the **Hero Live Interactive A4 Paper Stage** resting on a quiet drafted mat with tactile A4 elevation (`shadow-studio-md`), offset paper backplate, and an interactive template switcher bar directly beneath the sheet.
  - Motion strictly responsive to user actions (template switching, category tab selection, mobile drawer transitions) respecting `prefers-reduced-motion`.

### Full Page Wireframe (Desktop `1280px` & Mobile `375px`)

```text
================================================================================
HEADER (sticky top-0, h-14, bg-surface/90 backdrop-blur-sm, border-b border-border)
[ [DocIcon] NexCV ]   Guest: Templates | Builder             [Sign in] [Get started]
                      User:  Dashboard | Builder             [ (J) Jordan Lee v ]
                      Admin: Dashboard | Builder | Admin     [ (A) Alex Morgan v ]
                      Mobile (<640px): [ [DocIcon] NexCV ]              [ = Menu ]
================================================================================

SECTION 1: HERO — Asymmetric 12-Col Split (lg:grid-cols-12, gap-10 lg:gap-12)
+-----------------------------------+  +---------------------------------------+
| Left Column (lg:col-span-5)       |  | Right Column (lg:col-span-7)          |
|                                   |  | LIVE INTERACTIVE A4 SPECIMEN STAGE    |
| Write a resume that reads         |  | +-----------------------------------+ |
| like it was typeset.              |  | | [Drafted subtle dot-grid mat]     | |
|                                   |  | |   +---------------------------+   | |
| Structure your experience once,   |  | |   |  [Offset paper backplate] |   | |
| switch recruiter-ready A4 layouts |  | |   | +-----------------------+ |   | |
| in a click, and export clean PDFs |  | |   | | Live <iframe sandbox="">|   | |
| without wrestling margins.        |  | |   | | Real seeded template   |   | |
|                                   |  | |   | | rendering Maya Lin CV  |   | |
| [ Start building free ] [Sign in] |  | |   | | (210x297 A4 scaled)    |   | |
|  (Auth: [Open builder] [My resumes]) | |   | +-----------------------+ |   | |
|                                   |  | |   +---------------------------+   | |
| No account required to start.     |  | | A4 · 210x297   [Active Name]      | |
| Free cloud sync when you sign in. |  | +-----------------------------------+ |
|                                   |  | Interactive Switcher Rail:            |
|                                   |  | [Classic] [Modern] [Tech] [Exec] ...  |
|                                   |  | + "Use this template" quick link      |
+-----------------------------------+  +---------------------------------------+

SECTION 2: LIVE TEMPLATE GALLERY (id="templates", scroll-mt-16, border-t)
+------------------------------------------------------------------------------+
| Templates built for real hiring screens          [All 5][ATS][Modern][Tech]  |
| Pick a layout to open it directly in the editor. Every template stays clean  |
| across browser preview and exported A4 PDF.                                  |
|                                                                              |
| +--------------------+  +--------------------+  +--------------------+       |
| | [A4 sandboxed      |  | [A4 sandboxed      |  | [A4 sandboxed      |       |
| |  live preview      |  |  live preview      |  |  live preview      |       |
| |  210/297 aspect]   |  |  210/297 aspect]   |  |  210/297 aspect]   |       |
| |--------------------|  |--------------------|  |--------------------|       |
| | Classic Minimal    |  | Modern Two-Column  |  | Technical Clean    |       |
| | [ATS]  Inter       |  | [Modern] Jakarta   |  | [Tech]  IBM Plex   |       |
| | [  Use template  ] |  | [  Use template  ] |  | [  Use template  ] |       |
| +--------------------+  +--------------------+  +--------------------+       |
+------------------------------------------------------------------------------+

SECTION 3: 3-STEP WORKFLOW & CAPABILITIES BENTO (border-t border-border)
  01  Fill structured sections  |  02  Switch & tune layout  |  03  Export A4
  2x2 Hairline Capabilities Bento: Exact A4 Print Parity, Instant Layout Switching,
  Guided Writing Assistance, Private Local Drafts First

SECTION 4: GUEST VS. FREE ACCOUNT VALUE STRIP (border-t, zero pricing/paywalls)
  Guest Mode (Start immediately) vs. Free Account (Sync everywhere)

SECTION 5: BOTTOM CTA BAND & CONSUMER FOOTER (border-t border-border)
```

---

## 4. Locked Shared Contracts

### 4.1 `StudioHeader` Role-Aware Nav, Account Menu & Cleanup Contract
- **Files:** `client/src/components/layout/StudioHeader.tsx`, `client/src/components/layout/StudioMobileDrawer.tsx`
- **Exported Signatures (Preserved & Extended):**
  ```ts
  export interface StudioHeaderProps {
    accountModalOpen?: boolean;
    onAccountModalOpenChange?: (open: boolean) => void;
  }
  export function StudioHeader(props?: StudioHeaderProps): JSX.Element;

  export interface StudioMobileDrawerProps {
    open: boolean;
    onClose: () => void;
    triggerRef: RefObject<HTMLButtonElement | null>;
    user: UserProfile | null;
    isAuthenticated: boolean;
    isSignOutBusy: boolean;
    onOpenAccountSettings: () => void;
    onSignOut: () => void;
  }
  export function StudioMobileDrawer(props: StudioMobileDrawerProps): JSX.Element | null;
  ```
- **API Health Badge & `useSystemHealth` Cleanup:**
  - Remove `useSystemHealth()` and the `API <n>ms` `<Badge>` from `StudioHeader.tsx`.
  - Delete `client/src/features/landing/HealthStatusCard.tsx` and `client/src/hooks/useSystemHealth.ts` in Task 18.4 once `StudioHomePage.tsx` drops its import.
- **Role-Aware Desktop Links (`<nav aria-label="Primary navigation" className="hidden sm:flex ...">`):**
  - Brand `<Link to="/">NexCV</Link>` always links home.
  - **Guest:** `Templates` (`<Link to="/#templates">`), `Builder` (`<NavLink to="/builder">`); Right actions: `Sign in` (`/login`), `Get started` (`/register`).
  - **User (`role !== 'admin'`):** `Dashboard` (`<NavLink to="/dashboard">`), `Builder` (`<NavLink to="/builder">`); Right actions: **Account menu** dropdown button (`aria-haspopup="menu"`, `aria-expanded`, `aria-label={`Account menu (${user.name})`}`, displays avatar initial + `user.name` on `md+`) containing `Account settings` (`role="menuitem"`) and `Sign out` (`role="menuitem"`).
  - **Admin (`role === 'admin'`):** `Dashboard`, `Builder`, `Admin` (`<NavLink to="/admin">`) + same Account menu.
- **Account Menu & Mobile Drawer Focus Safety:**
  - Account menu follows `BuilderAccountMenu.tsx` keyboard/outside-click/blur containment (`ArrowDown`/`ArrowUp`/`Home`/`End`/`Escape`).
  - Before opening `AccountSettingsModal` or `SignOutDraftModal`, focus the menu/drawer trigger and close the menu/drawer cleanly.
  - `StudioMobileDrawer` renders via `createPortal(..., document.body)` with `role="dialog"`, `aria-modal="true"`, `aria-label="Navigation menu"`, `Tab`/`Shift+Tab` trap, `Escape` & backdrop dismissal, body scroll lock, route-change auto-close, and StrictMode-safe focus restoration (`!drawerEl?.isConnected`).

### 4.2 `?template=<slug>` Handoff Contract (`useBuilderSync.ts`)
- **File:** `client/src/features/builder/hooks/useBuilderSync.ts`
- **Exported Signature:** `export function useBuilderSync(routeDraftId?: string): { retrySave: () => void; isResolving: boolean }`
- **Strict Slug Validation:**
  ```ts
  const TEMPLATE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  function parseValidTemplateParam(raw: string | null): string | null {
    if (!raw) return null;
    const normalized = raw.trim().toLowerCase();
    if (normalized.length === 0 || normalized.length > 100) return null;
    return TEMPLATE_SLUG_RE.test(normalized) ? normalized : null;
  }
  ```
  - Malformed `?template=...` is rejected immediately without calling the API and stripped from URL search params via `replace: true`.
- **Guest Flow (`/builder?template=<slug>` or `/builder/:id?template=<slug>`):**
  1. Preserves `?template=<slug>` across guest `/builder` -> `/builder/${newId}?template=<slug>` redirect.
  2. Fetches validated bundle via `queryClient.fetchQuery({ queryKey: templateBundleQueryKey(slug), queryFn: () => getTemplateBundleApi(slug), staleTime: TEMPLATE_BUNDLE_STALE_TIME_MS })`.
  3. On success: sets `activeTemplateBundle`, calls `applyTemplateSelection(bundle.slug, bundle.defaultDesign)` (honoring `hasCustomDesign` isolation), and strips `?template` via `replace: true`.
  4. On `404`/network error: never persists invalid slug; strips `?template` via `replace: true`; shows toast `'Template unavailable — opened default studio.'` (`{ id: 'builder-template-unavailable' }`).
- **Authenticated Flow (`/builder?template=<slug>` and `/builder/:id?template=<slug>`):**
  1. For `!routeDraftId` + valid `?template=<slug>`: holds `isResolving = true`, fetches bundle, and uses a module-scoped `pendingTemplateCreate` promise keyed by `${effectUserId}:${slug}` (cleared on settlement and in `resetBuilderSyncForAuthChange()`) so React 18 StrictMode double-mounts NEVER fire duplicate `POST /api/v1/cvs` calls.
  2. Creates a fresh cloud CV via `createCvApi({ title: `${bundle.name} Resume`.slice(0, 160), templateSlug: bundle.slug, design: { ...createDefaultCvDesign(), ...bundle.defaultDesign } })`, upserts via `upsertServerDraft(created, true)`, syncs/invalidates `['cvs']`, sets `activeTemplateBundle`, and navigates to `/builder/${created.id}` (`replace: true`).
  3. On bundle `404`/offline: strips `?template`, shows toast `'Template unavailable.'`, and falls through to normal `/builder` resolution.
  4. On `createCvApi` error: toasts error and navigates to `/dashboard` (`replace: true`).
  5. For `/builder/:id?template=<slug>`: after `res.doc` resolves, fetches bundle, applies `setActiveTemplateBundle` + `applyTemplateSelection(bundle.slug, bundle.defaultDesign)`, and strips `?template`.
  6. When `?template` is absent, 100% of existing `useBuilderSync` paths execute identically.

### 4.3 Live A4 Preview & Offline Fallback Specimen Contract
- Uses `TEMPLATES_LIST_QUERY_KEY`, `listTemplatesApi()`, `useTemplateBundlePreview(slug, enabled)`, `SAMPLE_PREVIEW_CV`, and `@nexcv/shared` `renderCvHtml(previewCv, { html, css }, { forPdf: false })`.
- All dynamic template previews render strictly inside `<iframe sandbox="" title={`${template.name} preview`} srcDoc={renderedDoc} tabIndex={-1} aria-hidden="true" />` with responsive `ResizeObserver` A4 scaling (`width / 794`, `aspect-[210/297]`).
- **Hero Offline/Loading Fallback:** Static Swiss editorial A4 paper preview built from `SAMPLE_PREVIEW_CV` (`Maya Lin`) — zero broken frames or error chrome in the hero.
- **`#templates` Gallery States:** Loading (3-card A4 skeleton grid, `role="status"`), Loaded (keyboard-accessible category `tablist` + 1/2/3-col grid + `Use template` `<Link to="/builder?template=...">`), Error/Offline (calm architectural card with `Retry` + `Start in builder`), Empty (`Start in builder` + `Refresh`).

---

## 5. Sprint 18 Specialist Tasks (Execute Strictly 1 Task at a Time)

- [x] **Task 18.1 — Production `StudioHeader`, Account Menu & Accessible `StudioMobileDrawer`** (`Frontend/UI`)
  - **Maps to:** `S18-T05`, `S18-T06`, `S18-T07`
  - **Owned Files:**
    - Create `client/src/components/layout/StudioMobileDrawer.tsx`
    - Modify `client/src/components/layout/StudioHeader.tsx`
  - **Per-Task Verification:** `npm run typecheck -w @nexcv/client`

- [x] **Task 18.2 — StrictMode-Safe `?template=<slug>` Handoff in `useBuilderSync.ts`** (`Frontend/Logic`)
  - **Maps to:** `S18-T03` (launch contract)
  - **Owned Files:**
    - Modify `client/src/features/builder/hooks/useBuilderSync.ts`
  - **Per-Task Verification:** `npx vitest run client/src/features/dashboard/DashboardPage.test.tsx client/src/features/builder/hooks/builderSyncQueue.test.ts`

- [x] **Task 18.3 — Editorial Swiss Hero Section & Live Interactive A4 Stage** (`Frontend/UI`)
  - **Maps to:** `S18-T01`, `S18-T02`
  - **Owned Files:**
    - Create `client/src/features/landing/HeroSection.tsx`
    - Modify `client/src/styles/index.css`
    - Modify `client/index.html`
  - **Per-Task Verification:** `npm run typecheck -w @nexcv/client`

- [x] **Task 18.4 — Live `#templates` Gallery, Workflow/Capabilities, Guest vs. Account Strip, `StudioHomePage` & Scaffolding Cleanup** (`Frontend/UI`)
  - **Maps to:** `S18-T01`, `S18-T03`, `S18-T04`, `S18-T05` (cleanup)
  - **Owned Files:**
    - Create `client/src/features/landing/TemplateShowcaseSection.tsx`
    - Create `client/src/features/landing/WorkflowCapabilitiesSection.tsx`
    - Modify `client/src/features/landing/StudioHomePage.tsx`
    - Delete `client/src/features/landing/HealthStatusCard.tsx`
    - Delete `client/src/hooks/useSystemHealth.ts`
  - **Per-Task Verification:** `npm run typecheck -w @nexcv/client; npm run lint`

- [x] **Task 18.5 — Automated Unit & Integration Tests (`TC-UI-001`–`TC-UI-005`, `TC-UI-009`–`TC-UI-013` & Regression Updates)** (`Test`)
  - **Maps to:** Suite 11 + existing header/account regressions
  - **Owned Files:**
    - Modify `client/src/components/layout/StudioHeader.test.tsx`
    - Modify `client/src/features/dashboard/DashboardAccountQuota.test.tsx`
    - Create `client/src/features/landing/StudioHomePage.test.tsx`
    - Create `client/src/features/builder/hooks/useBuilderSync.templateHandoff.test.tsx`
  - **Per-Task Verification:** `npx vitest run client/src/components/layout/StudioHeader.test.tsx client/src/features/dashboard/DashboardAccountQuota.test.tsx client/src/features/landing/StudioHomePage.test.tsx client/src/features/builder/hooks/useBuilderSync.templateHandoff.test.tsx client/src/features/dashboard/DashboardPage.test.tsx`

- [x] **Task 18.6 — Full Workspace Verification Gate, Browser Visual Review & Independent P0/P1 Review** (`QA`)
  - **Maps to:** Sprint 18 DoD Gate
  - **Owned Files:** None (read-only verification & review)
  - **Per-Task Verification:** Full root `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + live browser visual/responsive check (`375px`, `768px`, `1280px`) + Independent P0/P1 Reviewer (`PASS` required before commit).

---

## 6. Final Verification Plan (Sprint 18)

```powershell
npm run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run lint; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
```

---
---

# Sprint 18B Mission Plan — Brand Identity, Unified Midnight Navy + Electric Violet Theme, Hero Artwork, Template Carousel, FAQ & Framer Motion

> **Sprint Scope:** Follow-up visual & UX polish to Sprint 18 (`S18B-T00` – `S18B-T06`, strictly inside `@nexcv/client` + root lockfile).  
> **Master Test Cases:** [./test-cases.md](./test-cases.md) (`TC-UI-001`–`TC-UI-005`, `TC-UI-009`–`TC-UI-015`)  
> **Diagrams Status:** Skipped — no architecture, route/site map, use-case, user-flow, or DB schema changes.  
> **Execution Discipline:** Strictly 1 Specialist Task at a time -> Scoped verification -> Full workspace verification -> Mandatory Independent P0/P1 Reviewer (`PASS` before commit).

---

## 1. Goal & Clarified Scope

**Goal:** Unify NexCV (`@nexcv/client`) under the official **Crisp Alabaster + Midnight Navy (`#0F1429`) + Electric Violet (`#7C2AE8`)** visual identity and official `<NexCvLogo />`, upgrade display typography (`Bricolage Grotesque` + `Inter` + `JetBrains Mono`) and Framer Motion choreography, replace the Hero template switcher with custom studio CV artwork (`client/public/hero-cv-showcase.png`), transform `#templates` into a horizontal carousel with a compact hover/focus `"Use template"` overlay, and add an accessible consumer `#faq` accordion section—while keeping CV template document colors and all server/shared/auth contracts strictly untouched.

### In-Scope (`@nexcv/client` only)
- Install `framer-motion` (`^11.18.2`, React 18 compatible) and wrap app providers in `<MotionConfig reducedMotion="user">`.
- Global `@theme` tokens (`client/src/styles/index.css`), Google Fonts (`Bricolage Grotesque`, `Inter`, `JetBrains Mono`) + `/favicon.svg` (`client/index.html`), and Toaster styling (`client/src/app/providers.tsx`).
- Official `<NexCvLogo />` (`client/src/components/brand/NexCvLogo.tsx`) & `client/public/favicon.svg` integrated into `StudioHeader`, `StudioMobileDrawer`, `StudioFooter`, `AuthLayout`, and compact mark in `BuilderToolbar`.
- Unified Midnight Navy + Electric Violet Builder chrome (`BuilderPage.tsx` active tab/section accents; `LiveA4Preview.tsx` outer drafting-mat backdrop only).
- Approved Figma Hero dual-sheet angled editorial CV showcase + redesigned `HeroSection.tsx` (template switcher removed; razor-sharp editable typography & Framer Motion choreography, zero garbled raster text).
- Horizontal scroll-snap carousel + preview hover/focus `"Use template"` overlay in `TemplateShowcaseSection.tsx` (footer button below card removed; `<iframe sandbox="">` & `IntersectionObserver` preserved).
- Full-width Midnight Navy Studio Account Highlights spotlight (replacing "Start as a guest" per approved Figma design), accessible motion-animated `FaqSection.tsx` (`#faq`), updated `WorkflowCapabilitiesSection.tsx` (`#how-it-works`) & `StudioHomePage.tsx` flow + Guest `How it works` (`/#how-it-works`) & `FAQ` (`/#faq`) nav links.
- Updated automated tests (`StudioHomePage.test.tsx`, `StudioHeader.test.tsx`) covering `TC-UI-001`, `TC-UI-002`, `TC-UI-009`, `TC-UI-010`, `TC-UI-014`, `TC-UI-015`.

### Out-of-Scope
- Zero changes in `server/` or `shared/` (no API, DB, auth, quota, or renderer changes).
- Zero changes to CV template accent swatches or document defaults (`DesignPanel.tsx`, `LiveA4Preview.tsx` `WireframeSheet`, seeded template CSS).
- Zero pricing/paywall copy or internal engineering stack names (`MongoDB`, `MERN`, `Puppeteer`, `Gemini`, `Zod`, `Multer`) on consumer landing surfaces.

---

## 2. Approval Gate Checklist (Sprint 18B)

| Gate Dimension | Impact | Details |
| :--- | :--- | :--- |
| **Total Files Touched** | **16 files** (≥ 3 — **requires explicit user approval before coding**) | **4 Created** (`hero-cv-showcase.png`, `favicon.svg`, `NexCvLogo.tsx`, `FaqSection.tsx`), **12 Modified** (`client/package.json` + root `package-lock.json`, `client/index.html`, `index.css`, `providers.tsx`, `StudioHeader.tsx`, `StudioMobileDrawer.tsx`, `AuthLayout.tsx`, `BuilderToolbar.tsx`, `BuilderPage.tsx`, `LiveA4Preview.tsx`, `HeroSection.tsx`, `TemplateShowcaseSection.tsx`, `WorkflowCapabilitiesSection.tsx`, `StudioHomePage.tsx`, `StudioHomePage.test.tsx`, `StudioHeader.test.tsx`) |
| **New Client Package** | **1 package** (`framer-motion@^11.18.2`) | Added directly to `client/package.json` and installed via root `npm install` per `.agents/MEMORY.md` workspace rule |
| **DB / Schema / Auth / CORS** | **None** | Zero changes in `server/` or `shared/` |
| **CV Template Color Invariant** | **Enforced** | `DesignPanel.tsx` swatches, `#2563EB` default/reset, and `WireframeSheet` dividers remain 100% untouched |

---

## 3. Visual Direction & Design Tokens (`frontend-design`)

### Core Palette (5 Named Hex Values — WCAG 2.2 AA Verified)
- **Crisp Alabaster** `--color-canvas: #F8F9FC` (`--color-surface-subtle: #F1F3F9`, `--color-border: #E3E7F0`, `--color-border-strong: #CBD2E1`)
- **Pure Sheet** `--color-surface: #FFFFFF`
- **Midnight Navy** `--color-ink: #0F1429` / `--color-primary: #0F1429` (`--color-primary-hover: #1B2342` — 17.8:1 AAA on white)
- **Slate Ink** `--color-ink-secondary: #4E5874` (`--color-ink-muted: #697491` — 4.56:1 AA on white)
- **Electric Violet** `--color-accent: #7C2AE8` (`--color-accent-hover: #6D28D9`, `--color-accent-soft: #F3EDFF` — 6.3:1 AA on white)
- **Navy-Tinted Shadows:** `--shadow-studio-xs/sm/md` using `rgba(15, 20, 41, ...)`

### Typography Pairing
- **Display (`--font-display`):** `Plus Jakarta Sans` (500, 600, 700, 800) for `h1`, `h2`, `h3`, and `<NexCvLogo />` wordmark — sentence case, tight tracking, zero single-word color gimmicks.
- **UI & Body (`--font-sans`):** `Inter` (400, 500, 600, 700) with `<80ch` measure.
- **Technical Meta (`--font-mono`):** `JetBrains Mono` (400, 500) strictly for sheet dimensions (`A4 · 210 × 297 mm`), zoom `%`, counts, and `01`/`02`/`03` workflow indices.

---

## 4. Locked Shared Contracts (Sprint 18B)

1. **`NexCvLogo` (`client/src/components/brand/NexCvLogo.tsx`):**
   ```ts
   export interface NexCvLogoProps {
     size?: 'sm' | 'md' | 'lg';
     markOnly?: boolean;
     className?: string;
   }
   ```
   - Renders circular `#0F1429` badge with white rounded `N` + `#7C2AE8` diagonal ribbon on the right stem (`aria-hidden="true"` on `<svg>`), plus `<span>Nex</span><span className="text-accent">CV</span>` (`NexCV` accessible text).
2. **Static Public Assets:** `client/public/favicon.svg` (`/favicon.svg`). Hero visual uses the approved Figma dual-sheet angled editorial CV showcase component inside `HeroSection.tsx` (crisp retina typography, zero raster text artifacts).
3. **Anchors & Hash Scroll:** `#templates`, `#how-it-works`, and `#faq` (`scroll-mt-16`); `StudioHomePage` scrolls smoothly on hash match respecting `prefers-reduced-motion`.
4. **Carousel & FAQ ARIA:**
   - `#templates` renders a clean `role="region" aria-roledescription="carousel" aria-label="Resume templates carousel"` (no category filter bar) with side-mounted infinite wrap-around Prev/Next buttons (`Previous template`, `Next template`), 5-slot center-stage ring with symmetric left/right half-peeks + cursor-reactive swipe glide, slide wrappers (`role="group" aria-roledescription="slide"`), dot buttons (`aria-current="true"`), 5 unique studio portraits (`/avatars/avatar-1.jpg`–`avatar-5.jpg`) rendered safely inside `<iframe sandbox="">`, and preview overlay `<Link to="/builder?template=<slug>">` (`Use template` + sr-only template name, visible on hover/focus and subtly pinned on mobile).
   - `#faq` uses `<h3><button type="button" id={btnId} aria-expanded={isOpen} aria-controls={panelId}>` paired with `<div id={panelId} role="region" aria-labelledby={btnId}>`.
5. **Preserved Test Hooks:** Keep `'text-slate-600'` on inactive mobile Edit/Preview toggle in `BuilderToolbar.tsx` (`BuilderAccountMenu.test.tsx:330`).

---

## 5. Sprint 18B Specialist Tasks (Execute Strictly 1 Task at a Time)

- [x] **Task 18B.0 — Approved Figma Design Sign-Off** (`Team Lead -> Figma`)
  - **Output:** Approved Figma file `https://www.figma.com/design/jHkPC8DtruipW87punIxCB` (Landing Page `3:32`, Builder Workspace Theme `3:33`, Brand & Tokens `3:34`; "Start as a guest" removed and replaced with Studio Account Highlights spotlight).
  - **Verification:** User explicitly approved Figma design before Phase B execution.

- [x] **Task 18B.1 — Theme Tokens, Typography Pairing & Framer Motion Foundation** (`Frontend/UI` — `frontend-design`)
  - **Owned Files:** `client/package.json` (+ root `package-lock.json`), `client/index.html`, `client/src/styles/index.css`, `client/src/app/providers.tsx`.
  - **Per-Task Verification:** `npm run typecheck; npm run build`

- [x] **Task 18B.2 — Official `<NexCvLogo />`, Favicon & App-Wide Header/Auth/Builder Theme Polish** (`Frontend/UI` — `frontend-design`)
  - **Owned Files:** `client/public/favicon.svg`, `client/src/components/brand/NexCvLogo.tsx`, `client/src/components/layout/StudioHeader.tsx`, `client/src/components/layout/StudioMobileDrawer.tsx`, `client/src/features/auth/AuthLayout.tsx`, `client/src/features/builder/layout/BuilderToolbar.tsx`, `client/src/features/builder/layout/BuilderPage.tsx`, `client/src/features/builder/preview/LiveA4Preview.tsx`.
  - **Per-Task Verification:** `npm run typecheck; npx vitest run client/src/components/layout/StudioHeader.test.tsx client/src/features/builder/layout/BuilderAccountMenu.test.tsx client/src/features/builder/preview/LiveA4Preview.photo.test.tsx`

- [x] **Task 18B.3 — Hero Section Redesign with Studio Artwork & Signature Motion** (`Frontend/UI` — `frontend-design`)
  - **Owned Files:** `client/src/features/landing/HeroSection.tsx`.
  - **Per-Task Verification:** `npm run typecheck; npm run lint`

- [x] **Task 18B.4 — Template Showcase Horizontal Carousel + Hover/Focus `"Use template"` Overlay** (`Frontend/UI` — `frontend-design`)
  - **Owned Files:** `client/src/features/landing/TemplateShowcaseSection.tsx`.
  - **Per-Task Verification:** `npm run typecheck; npm run lint`

- [x] **Task 18B.5 — Accessible FAQ Accordion (`#faq`), Landing Flow & Footer Brand Update** (`Frontend/UI` — `frontend-design`)
  - **Owned Files:** `client/src/features/landing/FaqSection.tsx`, `client/src/features/landing/WorkflowCapabilitiesSection.tsx`, `client/src/features/landing/StudioHomePage.tsx`.
  - **Per-Task Verification:** `npm run typecheck; npm run lint`

- [x] **Task 18B.6 — Update Landing & Header Automated Test Suites** (`Test` — `test-driven-development`)
  - **Owned Files:** `client/src/features/landing/StudioHomePage.test.tsx`, `client/src/components/layout/StudioHeader.test.tsx`.
  - **Per-Task Verification:** `npx vitest run client/src/features/landing/StudioHomePage.test.tsx client/src/components/layout/StudioHeader.test.tsx client/src/features/builder/layout/BuilderAccountMenu.test.tsx`

- [x] **Task 18B.7 — Full Workspace Verification Gate & Independent P0/P1 Review** (`QA` — `verification-before-completion`)
  - **Owned Files:** None (read-only verification & review).
  - **Per-Task Verification:** Full root `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Reviewer (`PASS` required before commit).
