# NexCV (`nexcv-mern`) — Agile Delivery Plan (Sprint & Task Breakdown)

> **Document Type:** Agile Product, Sprint & Task-Level Delivery Plan  
> **Repository:** `nexcv-mern` (`@nexcv/shared`, `@nexcv/server`, `@nexcv/client`)  
> **Active Branch:** `dev`  
> **Sprint Sizing Rule (Complexity-Weighted Vertical Slices):** Size sprints by **complexity**, not a rigid task count — **2–4 tasks** for heavy core/DB/auth/security/infra work, **4–6 tasks** for medium full-stack vertical slices, and **6–8 tasks** for simpler UI/polish milestones. Group related tasks (Validation + Backend + UI) so every sprint ends with a **complete, runnable mini-feature** -> **Automated Checks -> Independent P0/P1 Review -> Commit & Push `dev`**.  
> **Related Diagrams:** [docs/scope-and-diagrams.md](./docs/scope-and-diagrams.md) (Scope Boundary, System Architecture, ER Diagram, Data & Sync Flows)  
> **Site Map, Use Cases & User Stories:** [docs/sitemap-usecases-user-stories.md](./docs/sitemap-usecases-user-stories.md) (App Site Map, UML Use Case Diagram, Epics 1–8 User Stories & Acceptance Criteria)  
> **Master Test Plan & Test Cases:** [docs/test-cases.md](./docs/test-cases.md) (159 Traceable Test Cases across Suites 01–12 covering Sprints 0–25)

---

## 1. Product Vision & Target Users

**Vision:** Build a clean, minimalist, ATS-friendly AI CV Builder on a typed MERN monorepo where a single `@nexcv/shared` schema and HTML/CSS rendering engine drives both the live browser A4 preview and server-side Puppeteer PDF export, backed by dynamic versioned MongoDB templates (zero hardcoded layouts in app code).

### Core Personas
| Persona | Primary Goal | Key Flows |
| :--- | :--- | :--- |
| **Guest Job Seeker** | Try the split-pane builder immediately with zero friction | Product landing page, local draft creation, 9-section editing, live A4 preview, browser storage persistence |
| **Authenticated User** | Manage multiple tailored resumes synced securely across devices | Cookie-based JWT auth, multi-CV dashboard CRUD with monthly quota strip, debounced MongoDB autosave, Account Settings modal (name, password, logout-all, delete account), CV headshot photo upload in Builder, PDF export, AI assistance |
| **System Admin** | Monitor platform metrics, manage dynamic HTML/CSS templates, and administer user accounts | Admin Dashboard (`/admin`, `/api/v1/admin/stats`), Admin Template Studio (`/admin/templates`, `/api/v1/admin/templates`), Admin User Management (`/admin/users`, `/api/v1/admin/users`: roles, plans, suspension, session revocation, quota reset) |

---

## 2. Agile Lifecycle & Quality Gates

### Development Lifecycle Order
Real-world delivery is organized into **8 Release Phases** executed as **complexity-weighted, vertically sliced sprints (Sprints 0–25)** tagged by layer (`[Shared]`, `[DB]`, `[Backend]`, `[Frontend]`, `[Security]`, `[Test]`, `[QA]`, `[DevOps]`):

1. **Architecture & Shared Contracts** — Sprint 0 *(Done)*
2. **Core UI Primitives & Local Builder MVP** — Sprint 1 *(Done)*
3. **Database Design, Auth, Core APIs & Sync Hardening** — Sprint 2 *(Done)*
4. **Admin Portal (Dashboard, Templates & Users) & Builder Picker** — Sprints 3–7 *(Done — 30 tasks -> 5 sprints)*
5. **Account Settings Modal, Dashboard Quotas & CV Photo Pipeline** — Sprints 8–11 *(18 tasks -> 4 vertical/security sprints; no separate `/profile` page)*
6. **Puppeteer A4 PDF Export & Gemini AI Assistant** — Sprints 12–17 *(29 tasks -> 6 vertical/core sprints)*
7. **Consumer UI/UX Redesign, WCAG 2.2 AA, E2E & Performance** — Sprints 18–22 *(28 tasks -> 5 UI/QA/perf sprints)*
8. **Security Hardening, CI/CD & Production Go-Live** — Sprints 23–25 *(12 tasks -> 3 focused security/infra/release sprints)*

### Complexity-Weighted Vertical Slicing & Review Gate
- **Complexity-Based Sizing (Not Rigid Counts):**
  - **Heavy (`High`):** `2–4` tasks (up to `5` only when tightly bound to a single core engine/endpoint) — DB schemas, auth/token security, magic-byte upload inspection, Puppeteer SSRF isolation, Playwright E2E, OWASP audits, Docker/CI.
  - **Standard Vertical Feature (`Medium`):** `4–6` tasks — Shared Zod schema + Backend API + Frontend UI shipped together as one end-to-end runnable feature.
  - **UI & Visual Polish (`Low–Medium`):** `6–8` tasks — Consumer landing page, header/nav refinement, responsive polish, and visual verification.
- **Vertical Runnable Increments:** Never slice mechanically top-to-bottom across unrelated layers. Each sprint delivers a **working, testable increment** you can run directly in the browser or verify end-to-end.
- **Mandatory Per-Sprint Quality Gate:** After completing every sprint, run automated checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`), run an independent adversarial `P0`/`P1` code review, fix approved findings if any, and **commit + push to `dev`** before starting the next sprint.

```mermaid
flowchart LR
    B["Complexity-Weighted Vertical Sprint"] --> SP["Contract & Scope Check"]
    SP --> DEV["Build Runnable Slice (2-4 Heavy / 4-6 Vertical / 6-8 UI)"]
    DEV --> VER["Automated Checks (Typecheck, Lint, Test, Build)"]
    VER --> REV["Independent Adversarial Review (P0/P1 Gate)"]
    REV -->|Findings Found| FIX["Approved Targeted Fix Pass"]
    FIX --> REV
    REV -->|PASS Verdict| DONE["Commit & Push to dev -> Next Sprint"]
```

### Definition of Done (DoD)
1. Code complies with strict TypeScript (`npm run typecheck` passes with zero `any` leaks).
2. `npm run lint` passes across `shared/src`, `server/src`, and `client/src`.
3. Unit, integration, and regression tests cover new behavior and failure paths (`npm test` passes).
4. Production build succeeds cleanly (`npm run build`).
5. Independent Reviewer confirms zero unresolved `P0` / `P1` issues.
6. No secrets, `.env` files, or server-only data leaked to client bundles or Git history.
7. Sprint increment is cleanly committed and pushed to `dev` before starting the next sprint.

---

## 3. Master Release Roadmap (Sprints 0–25 — 179 Total Tasks)

| Sprint | Release Phase | Theme | Complexity | Tasks | Status | Runnable Deliverable |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **[Sprint 0](#sprint-0--monorepo-zod-contracts--shared-renderer-done)** | Architecture & Setup | Monorepo, Zod Contracts & Shared Renderer | High | 12 / 12 | **Done** (`41b6ba1`) | Typed workspaces, Zod schemas, sanitized HTML/CSS renderer, Express core & health API |
| **[Sprint 1](#sprint-1--design-system-dashboard--local-cv-builder-done)** | Core UI & Frontend MVP | Design System, Dashboard & Local CV Builder | Medium | 13 / 13 | **Done** (`c3fbdc3`) | Studio UI kit, Dashboard, 9-section split-pane Builder, live A4 preview, `localStorage` persistence |
| **[Sprint 2](#sprint-2--mongodb-models-jwt-auth-cv-apis--sync-hardening-done)** | Database, Auth & Sync | MongoDB Models, JWT Auth, CV APIs & Sync Hardening | High | 23 / 23 | **Done** (`0fa9b46`, `e3aee9f`) | Mongoose schemas/repos, httpOnly JWT cookies, CV/Template APIs, resilient autosave queue & 13 tests |
| **[Sprint 3](#sprint-3--starter-template-seeding--admin-stats-api-done)** | Admin Portal & Templates | Starter Template Seeding & Admin Stats API | Medium | 6 / 6 | **Done** (`8d416de`) | 5 seeded ATS templates (`npm run seed:templates`) & `GET /api/v1/admin/stats` KPI endpoint |
| **[Sprint 4](#sprint-4--admin-portal-shell-dashboard--template-studio-core-done)** | Admin Portal & Templates | Admin Portal Shell, `/admin` Dashboard & Template Studio Core | Medium | 6 / 6 | **Done** (`8d416de`) | Runnable `/admin` KPI dashboard & `/admin/templates` live editor/preview |
| **[Sprint 5](#sprint-5--account-suspension-security--admin-users-core-api-done)** | Admin Portal & Templates | Account Suspension Security & Admin Users Core API | High | 6 / 6 | **Done** (`8d416de`) | Live `isSuspended` lockout across auth/refresh & core `/api/v1/admin/users` APIs |
| **[Sprint 6](#sprint-6--admin-user-management-end-to-end-adminusers-done)** | Admin Portal & Templates | Admin User Management End-to-End (`/admin/users`) | Medium | 6 / 6 | **Done** (`5598139`) | Runnable `/admin/users` directory with role/plan controls, suspend/revoke/quota/delete modals & backend tests |
| **[Sprint 7](#sprint-7--template-studio-safety-visual-templatepicker--admin-qa-done)** | Admin Portal & Templates | Template Studio Safety, Visual `TemplatePicker` & Admin QA | Medium | 6 / 6 | **Done** | Runnable visual `TemplatePicker` with category filters/fallbacks, frontend admin/picker tests & Admin QA |
| **[Sprint 8](#sprint-8--account-settings-modal-dashboard-quota-strip--security-apis-done)** | Account Settings & CV Media | Account Settings Modal, Dashboard Quota Strip & Security APIs | High | 5 / 5 | **Done** | Compact monthly quota strip on `/dashboard` + lightweight `AccountSettingsModal` (edit name, change password with `tokenVersion++`, Sign Out All Devices, password-confirmed Delete Account) |
| **[Sprint 9](#sprint-9--hardened-cv-photo-upload-api-security-core-done)** | Account Settings & CV Media | Hardened CV Photo Upload API (Security Core) | High | 5 / 5 | **Done** | Magic-byte-verified `POST /api/v1/uploads/photo` with 2 MB limit, UUID filenames, safe headers & rate limit |
| **[Sprint 10](#sprint-10--cv-photo-ownership-cleanup--builder-upload-ui-done)** | Account Settings & CV Media | CV Photo Ownership, Cleanup & Builder Upload UI | Medium | 5 / 5 | **Done** | Runnable CV headshot upload/preview/replace/delete inside CV Builder (`PersonalSectionForm` -> A4 preview) with path-safety & orphan cleanup |
| **[Sprint 10B](#sprint-10b--dashboard-redesign-live-a4-thumbnails-p2-polish--6page-pagination-done)** | UI/UX Redesign & Polish | Dashboard Redesign, Live A4 Thumbnails, P2 Polish & `6`/Page Pagination | Medium (UI) | 5 / 5 | **Done** | Redesigned `/dashboard` with real scaled live A4 card thumbnails (sandboxed iframe + real-text/empty fallbacks), P2 a11y/copy polish, and `6`/page (`3×2` grid) pagination |
| **[Sprint 10C](#sprint-10c--builder-studio-ui-redesign--consumer-safe-copy-done)** | UI/UX Redesign & Polish | Builder Studio UI Redesign & Consumer-Safe Copy | Medium (UI) | 5 / 5 | **Done** | Redesigned `/builder` matching Dashboard Studio aesthetic: unified top bar with centered workspace switcher, section rail with Resume strength meter & Prev/Next flow, `rounded-2xl` card editors, redesigned Templates/Design panels, full-bleed A4 drafting mat with floating zoom dock, and zero dev-jargon copy |
| **[Sprint 10D](#sprint-10d--cv-templates-visualprint-polish--live-design-font-switching-done)** | UI/UX Redesign & Polish | CV Templates Visual/Print Polish & Live Design Font Switching | Medium (Full-Stack + UI) | 4 / 4 | **Done** | All 5 starter CV templates polished (typography, 108–136px photo framing, dynamic CSS counters on Technical Clean, compact ATS rhythm, empty-field cleanup, A4 print breaks, MongoDB re-seed) + real live switching for all 8 Design-tab fonts in both dynamic templates and Standard layout |
| **[Sprint 11](#sprint-11--account-settings--cv-media-security-test-suite--phase-qa-planned)** | Account Settings & CV Media | Account Settings & CV Media Security Test Suite & Phase QA | Medium | 0 / 3 | **Planned (Next)** | Full backend security tests (spoofed bytes, traversal, IDOR, auth rotation), frontend tests & Phase QA |
| **[Sprint 12](#sprint-12--puppeteer-a4-pdf-engine--real-builder-download-end-to-end-planned)** | Core Export Engine | Puppeteer A4 PDF Engine & Real Builder Download End-to-End | High | 0 / 5 | **Planned** | Click **Export PDF** in Builder to stream a real pixel-exact A4 PDF with inlined local CV photos |
| **[Sprint 13](#sprint-13--puppeteer-ssrf-isolation--browser-lifecycle-hardening-planned)** | Core Export Engine | Puppeteer SSRF Isolation & Browser Lifecycle Hardening | High | 0 / 3 | **Planned** | Outbound SSRF blocking, render timeouts, bounded concurrency semaphore & clean `SIGINT`/`SIGTERM` shutdown |
| **[Sprint 14](#sprint-14--atomic-monthly-pdf-quotas-builder-quota-ux--pdf-qa-planned)** | Core Export Engine | Atomic Monthly PDF Quotas, Builder Quota UX & PDF QA | Medium | 0 / 7 | **Planned** | Plan-based atomic `pdfExportCount` with rollback, Builder quota badge & `429`/timeout UX, PDF/SSRF tests & QA |
| **[Sprint 15](#sprint-15--ai-summary-assist-end-to-end-gemini-core--diff-ui-planned)** | AI Capabilities | AI Summary Assist End-to-End (Gemini Core & Diff UI) | High | 0 / 6 | **Planned** | Click **AI Enhance Summary** in Builder with prompt-safe Gemini backend & preview-before-apply diff panel |
| **[Sprint 16](#sprint-16--ai-bullet-enhancer-rate-limits--atomic-ai-quotas-end-to-end-planned)** | AI Capabilities | AI Bullet Enhancer, Rate Limits & Atomic AI Quotas End-to-End | High | 0 / 5 | **Planned** | Inline Experience bullet rewriter wired to `/api/v1/ai/bullets` with AI rate limits & atomic monthly quotas |
| **[Sprint 17](#sprint-17--ai-guestquota-ux-mocked-ai-tests--ai-qa-planned)** | AI Capabilities | AI Guest/Quota UX, Mocked AI Tests & AI QA | Medium | 0 / 3 | **Planned** | Clear guest/`429` UX in AI panels, mocked Gemini backend + frontend Apply/Discard tests & AI QA |
| **[Sprint 18](#sprint-18--consumer-landing-page-redesign--production-navigation-shell-planned)** | UI/UX Redesign & Polish | Consumer Landing Page Redesign & Production Navigation Shell | Low–Med (UI) | 0 / 7 | **Planned** | Runnable consumer storefront `/` with live preview & dynamic templates + role-aware `StudioHeader` & mobile drawer |
| **[Sprint 19](#sprint-19--auth-dashboard-pagination--mobile-builder-responsive-polish--qa-planned)** | UI/UX Redesign & Polish | Auth, Dashboard Pagination & Mobile Builder Responsive Polish + QA | Medium (Full-Stack + UI) | 0 / 7 | **Planned** | Server-side paginated Dashboard (`6/page` 3×2 grid, `GET /api/v1/cvs?page=&limit=&search=`), polished Login/Register/Dashboard + mobile/tablet Builder Edit/Preview toggle verified at `375px`/`768px`/`1280px` |
| **[Sprint 20](#sprint-20--wcag-22-aa-accessibility-audit--remediation-planned)** | QA, A11y & Performance | WCAG 2.2 AA Accessibility Audit & Remediation | Medium | 0 / 5 | **Planned** | `axe-core` audit, contrast/focus/keyboard/ARIA remediation & verified zero critical/serious violations |
| **[Sprint 21](#sprint-21--playwright-e2e-critical-journey-suite-planned)** | QA, A11y & Performance | Playwright E2E Critical Journey Suite | High | 0 / 4 | **Planned** | Automated Playwright suite covering Guest->Cloud, Account Settings/CV Photo/PDF/AI, and Admin Portal journeys |
| **[Sprint 22](#sprint-22--performance-tuning-bundle-db-indexes--puppeteer--qa-planned)** | QA, A11y & Performance | Performance Tuning (Bundle, DB Indexes & Puppeteer) & QA | Med–High | 0 / 5 | **Planned** | `React.lazy` code splitting, memoized A4 preview, verified MongoDB index plans, Puppeteer benchmarks & QA |
| **[Sprint 23](#sprint-23--owasp-security-audit-dependency-scan--secret-hygiene-planned)** | Security & Go-Live | OWASP Security Audit, Dependency Scan & Secret Hygiene | High | 0 / 4 | **Planned** | Full OWASP Top 10, sanitizer/upload/SSRF audit, `npm audit` remediation & zero leaked secrets |
| **[Sprint 24](#sprint-24--production-security-config-github-actions-ci--docker-stack-planned)** | Security & Go-Live | Production Security Config, GitHub Actions CI & Docker Stack | High | 0 / 4 | **Planned** | Production Helmet/CSP/rate limits, Zod startup `env.ts`, `.github/workflows/ci.yml` & multi-stage Docker stack |
| **[Sprint 25](#sprint-25--cold-start-verification-ops-runbook--v100-go-live-planned)** | Security & Go-Live | Cold-Start Verification, Ops Runbook & `v1.0.0` Go-Live | Medium | 0 / 4 | **Planned** | Verified Docker cold-start + seeding, ops runbook, full staging smoke checklist & `v1.0.0` production release |

---

## 4. Sprint-by-Sprint Task Breakdown

---

### Sprint 0 — Monorepo, Zod Contracts & Shared Renderer `[DONE]`

> **Commit:** `41b6ba1` | **Complexity:** High | **Progress:** `12 / 12 tasks done`  
> **Runnable Deliverable:** Strict typed npm workspaces, shared Zod contracts, deterministic sanitized HTML/CSS CV rendering, and the hardened Express health API.

#### US-0.1 — Monorepo & Tooling Setup
- [x] **S0-T01** `[DevOps]` Configure npm workspaces (`@nexcv/shared`, `@nexcv/server`, `@nexcv/client`) and root scripts (`typecheck`, `lint`, `test`, `build`).
- [x] **S0-T02** `[DevOps]` Set up strict shared TypeScript configs (`tsconfig.base.json` + per-workspace configs).
- [x] **S0-T03** `[DevOps]` Configure ESLint 9 flat config across `shared/src`, `server/src`, and `client/src`.

#### US-0.2 — Shared Zod Contracts (`shared/src/schemas/*`)
- [x] **S0-T04** `[Shared]` Define `cvContentSchema` (all 9 CV sections) and `cvDesignSchema` (typography, spacing, accent color, section order/visibility).
- [x] **S0-T05** `[Shared]` Define auth payload schemas (`register`, `login`), user response DTOs, and template CRUD/metadata schemas.
- [x] **S0-T06** `[Shared]` Define standardized API success/error envelope contracts (`ApiResponse`, `ApiError`) and export typed helpers from `@nexcv/shared`.

#### US-0.3 — Deterministic HTML/CSS Renderer & Sanitizer
- [x] **S0-T07** `[Shared]` Implement strict HTML/CSS sanitization (`shared/src/renderer/sanitizeHtml.ts`) stripping unsafe scripts, event handlers, and dangerous protocols.
- [x] **S0-T08** `[Shared]` Implement deterministic A4 HTML/CSS CV renderer (`shared/src/renderer/renderCvHtml.ts`) consuming CV content, design tokens, and dynamic template markup.
- [x] **S0-T09** `[Test]` Add Vitest unit tests covering XSS payload stripping, empty sections, section ordering, and deterministic rendering output.

#### US-0.4 — Express Server Core & Health API
- [x] **S0-T10** `[Backend]` Scaffold Express application with `helmet`, `cors`, cookie parser, JSON body limits, and rate limiting.
- [x] **S0-T11** `[Backend]` Implement centralized `errorHandler`, `AppError` hierarchy, and Zod request validation middleware.
- [x] **S0-T12** `[Backend]` Implement `GET /api/v1/health` diagnostic endpoint and verify workspace build/typecheck/lint/test gate.

---

### Sprint 1 — Design System, Dashboard & Local CV Builder `[DONE]`

> **Commit:** `c3fbdc3` | **Complexity:** Medium | **Progress:** `13 / 13 tasks done`  
> **Runnable Deliverable:** Reusable Studio UI primitives, a local multi-draft Dashboard, and a full 9-section split-pane CV Builder with real-time A4 preview.

#### US-1.1 — Studio UI Design System Primitives
- [x] **S1-T01** `[Frontend]` Define design tokens, typography, spacing, and Tailwind configuration for NexCV Studio.
- [x] **S1-T02** `[Frontend]` Build form primitives (`Button`, `Input`, `Textarea`, `Select`, `Slider`) with consistent focus, error, and disabled states.
- [x] **S1-T03** `[Frontend]` Build layout/feedback primitives (`Modal`, `Tabs`, `Card`, `Badge`, `EmptyState`, `StudioHeader`).

#### US-1.2 — App Router & Initial Studio Home
- [x] **S1-T04** `[Frontend]` Configure React Router routes (`/`, `/dashboard`, `/builder`, `/builder/:id`, fallback `*`).
- [x] **S1-T05** `[Frontend]` Build initial `StudioHomePage` with API health connectivity check (scheduled for consumer landing redesign in Sprint 18).

#### US-1.3 — Resume Dashboard (`DashboardPage`)
- [x] **S1-T06** `[Frontend]` Build Resume Dashboard grid/list showing saved drafts, updated timestamps, and quick actions.
- [x] **S1-T07** `[Frontend]` Implement draft creation, search filtering, inline rename, duplicate, and confirmed delete flows.
- [x] **S1-T08** `[Frontend]` Connect Dashboard actions to local Zustand store and route navigation into `/builder/:id`.

#### US-1.4 — Split-Pane CV Builder & Local Persistence
- [x] **S1-T09** `[Frontend]` Implement Zustand `cvBuilderStore` and `localStorage` persistence adapter (`persistence.ts`).
- [x] **S1-T10** `[Frontend]` Build `BuilderPage` split-pane layout and `BuilderToolbar` (title edit, save indicator, template/export actions).
- [x] **S1-T11** `[Frontend]` Build all 9 structured section forms (`Personal`, `Summary`, `Experience`, `Education`, `Skills`, `Projects`, `Certifications`, `Languages`, `References`) via `SectionEditorRouter`.
- [x] **S1-T12** `[Frontend]` Build `DesignPanel` (accent color, font family/scale, line height, section gap) and `SectionOrderList` (reorder & toggle visibility).
- [x] **S1-T13** `[Frontend]` Build `LiveA4Preview` wired directly to `@nexcv/shared` `renderCvHtml` with A4 scaling and safe rendering.

---

### Sprint 2 — MongoDB Models, JWT Auth, CV APIs & Sync Hardening `[DONE]`

> **Commits:** `0fa9b46`, `e3aee9f` | **Complexity:** High | **Progress:** `23 / 23 tasks done`  
> **Runnable Deliverable:** MongoDB persistence, secure httpOnly JWT authentication, CV & Template APIs, cloud autosave, and race-condition-hardened sync queue with 13 regression tests.

#### US-2.1 — MongoDB Models & Repositories
- [x] **S2-T01** `[DB]` Create `User` Mongoose model (`name`, `email` unique, `passwordHash` `select: false`, `plan`, `role`, `tokenVersion`, `avatarUrl`) and `userRepository`.
- [x] **S2-T02** `[DB]` Create `Cv` Mongoose model (`userId`, `title`, `templateSlug`, embedded `design` & `content`, `isPublic`, partial-unique `shareSlug`, index `{ userId: 1, updatedAt: -1 }`) and `cvRepository`.
- [x] **S2-T03** `[DB]` Create `Template` Mongoose model (`slug` unique, `name`, `category`, `tier`, `version`, `defaultDesign`, `html`, `css`, `isActive`, index `{ isActive: 1, category: 1, updatedAt: -1 }`) and `templateRepository`.
- [x] **S2-T04** `[DB]` Create `UsageQuota` Mongoose model (`userId`, `monthKey`, `aiSummaryCount`, `aiBulletsCount`, `pdfExportCount`, unique `{ userId: 1, monthKey: 1 }`) and `usageQuotaRepository`.

#### US-2.2 — httpOnly JWT Auth API (`/api/v1/auth`)
- [x] **S2-T05** `[Backend]` Implement password hashing (`bcryptjs`) and JWT access/refresh token signing & cookie helpers (`httpOnly`, `sameSite`, `secure`).
- [x] **S2-T06** `[Backend]` Implement `POST /register`, `POST /login`, `POST /refresh` (with `tokenVersion` check), `POST /logout`, and `GET /me`.
- [x] **S2-T07** `[Security]` Implement `requireAuth`, `requireRole('admin')`, and auth-specific rate limiting middleware.
- [x] **S2-T08** `[Test]` Add integration tests verifying register/login/refresh/logout flows and unauthorized access rejection.

#### US-2.3 — Dynamic Template APIs & Initial Picker
- [x] **S2-T09** `[Backend]` Implement public `GET /api/v1/templates` and `GET /api/v1/templates/:slug` returning only `isActive: true` templates.
- [x] **S2-T10** `[Backend]` Implement admin template CRUD routes (`/api/v1/admin/templates` `GET`, `POST`, `PATCH /:slug`, `DELETE /:slug`) protected by `requireAuth` + `requireRole('admin')`.
- [x] **S2-T11** `[Frontend]` Build initial Builder `TemplatePicker` fetching dynamic templates from `/api/v1/templates`.

#### US-2.4 — Authenticated CV CRUD API (`/api/v1/cvs`)
- [x] **S2-T12** `[Backend]` Implement `GET /api/v1/cvs`, `POST /api/v1/cvs`, `GET /api/v1/cvs/:id`, `PATCH /api/v1/cvs/:id`, and `DELETE /api/v1/cvs/:id` with Zod validation.
- [x] **S2-T13** `[Security]` Enforce strict server-side `userId` ownership scoping on every read/update/delete query (IDOR prevention).
- [x] **S2-T14** `[Backend]` Add duplicate CV support and clean error codes (`400`, `401`, `404`).

#### US-2.5 — Frontend Auth, Cloud Dashboard & Initial Autosave
- [x] **S2-T15** `[Frontend]` Build `LoginPage`, `RegisterPage`, `useAuth` hook, and automatic cookie refresh interceptor in API client.
- [x] **S2-T16** `[Frontend]` Integrate TanStack Query (`['cvs', userId]`) on `DashboardPage` with guest-vs-authenticated seamless switching and strict cross-account cache reset.
- [x] **S2-T17** `[Frontend]` Implement `useBuilderSync` debounced autosave and exclude server-backed drafts from `localStorage`.

#### Sprint 2 Hardening — Sync Queue & Regression Suite (`e3aee9f` — Verified `PASS`)
- [x] **S2-T18** `[Frontend]` **BUG-2.1:** Sync and invalidate TanStack Query `['cvs', userId]` cache immediately after autosave `PATCH` succeeds.
- [x] **S2-T19** `[Frontend]` **BUG-2.2:** Serialize `GET /cvs/:id` hydration behind in-flight/queued `PATCH` mutations across unmount/remount (`builderSyncQueue.ts`).
- [x] **S2-T20** `[Frontend]` **BUG-2.3:** Abort pending sync operations and purge queue state on logout, token expiry, or account switch.
- [x] **S2-T21** `[Frontend]` **BUG-2.4:** Flush pending `idA` edits instead of discarding when navigating directly to uncached `/builder/:idB`.
- [x] **S2-T22** `[Frontend]` **BUG-2.5:** Retain failed snapshots on background error, surface sync error banner in `BuilderPage`/`BuilderToolbar`, and wire clickable **Retry** recovery.
- [x] **S2-T23** `[Test]` **TEST-2.6:** Write 13 deterministic Vitest regression tests (`builderSyncQueue.test.ts`) covering all 5 sync failure modes.

---

### Sprint 3 — Starter Template Seeding & Admin Stats API `[DONE]`

> **Commit:** `8d416de` | **Release Phase:** Admin Portal & Templates (1 of 5) | **Complexity:** Medium | **Progress:** `6 / 6 tasks done`  
> **Runnable Deliverable:** Run `npm run seed:templates` to seed 5 curated ATS starter templates idempotently and query `GET /api/v1/admin/stats` for live platform KPIs.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Starter Template Seed Script (`npm run seed:templates`)
- [x] **S3-T01** `[Shared/DB]` Author 4–5 clean, ATS-friendly starter templates (`Classic Minimal`, `Modern Two-Column`, `Technical Clean`, `Executive Serif`, `Compact ATS`) using sanitized HTML/CSS placeholders compatible with `renderCvHtml`.
- [x] **S3-T02** `[Backend]` Implement idempotent `server/src/scripts/seedTemplates.ts` that validates every template via `@nexcv/shared` Zod schemas and upserts by `slug` without duplicating or corrupting active records.
- [x] **S3-T03** `[DevOps]` Add `seed:templates` npm script to root `package.json` and `server/package.json`, and verify clean re-run idempotency.

#### Admin Stats Contracts & API
- [x] **S3-T04** `[Shared]` Define Zod response contracts for `AdminStatsResponse` (total/active/suspended users, free vs pro split, total CVs, active/inactive templates, current-month PDF/AI usage totals, recent signups).
- [x] **S3-T05** `[Backend]` Implement `adminStatsService` MongoDB aggregation queries across `User`, `Cv`, `Template`, and `UsageQuota` (excluding sensitive fields like `passwordHash`).
- [x] **S3-T06** `[Backend]` Expose `GET /api/v1/admin/stats` protected by `requireAuth` + `requireRole('admin')`.

---

### Sprint 4 — Admin Portal Shell, Dashboard & Template Studio Core `[DONE]`

> **Commit:** `8d416de` | **Release Phase:** Admin Portal & Templates (2 of 5) | **Complexity:** Medium | **Progress:** `6 / 6 tasks done`  
> **Runnable Deliverable:** Sign in as Admin, inspect real KPI metrics on `/admin`, and create/edit/preview dynamic HTML/CSS templates live on `/admin/templates`.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Admin Shell & KPI Dashboard (`/admin`)
- [x] **S4-T01** `[Frontend]` Implement shared `AdminRouteGuard` (blocks guests & non-admin users with safe redirect) and `AdminLayout` navigation shell linking `/admin`, `/admin/templates`, and `/admin/users`.
- [x] **S4-T02** `[Frontend]` Build `AdminDashboardPage` (`/admin`) displaying platform KPI cards, current-month usage breakdown, recent signups table, and quick-action links.

#### Admin Template Studio Core (`/admin/templates`)
- [x] **S4-T03** `[Frontend]` Build `adminTemplatesApi` client hooks (`useAdminTemplates`, `useCreateTemplate`, `useUpdateTemplate`, `useDeleteTemplate`) with TanStack Query cache invalidation.
- [x] **S4-T04** `[Frontend]` Build `AdminTemplatesPage` list/sidebar showing all templates (active & inactive), category/tier badges, version tags, and quick `isActive` toggle.
- [x] **S4-T05** `[Frontend]` Build Template Editor workspace (metadata form, default design token controls, HTML & CSS code editors, explicit semver bump helper).
- [x] **S4-T06** `[Frontend]` Wire real-time side-by-side preview rendering curated sample CV data through `@nexcv/shared` `renderCvHtml` + `sanitizeHtml`.

---

### Sprint 5 — Account Suspension Security & Admin Users Core API `[DONE]`

> **Commit:** `8d416de` | **Release Phase:** Admin Portal & Templates (3 of 5) | **Complexity:** High (Auth/Security) | **Progress:** `6 / 6 tasks done`  
> **Runnable Deliverable:** Hardened `User.isSuspended` lockout across login/refresh/`requireAuth` plus paginated `/api/v1/admin/users` listing, role/plan updates, suspension, and session revocation APIs.  
> **Schema Change Approval:** Adds `isSuspended: boolean` (`default: false`, indexed) to `server/src/models/User.ts`.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Account Suspension Schema & Auth Enforcement
- [x] **S5-T01** `[DB]` Add `isSuspended: { type: Boolean, default: false, index: true }` to `server/src/models/User.ts` and expose `isSuspended` in safe user DTOs.
- [x] **S5-T02** `[Security]` Enforce `isSuspended` checks in `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, and `requireAuth` (returning `403 Account Suspended`).

#### Admin User Directory, Role/Plan & Session Control APIs
- [x] **S5-T03** `[Shared]` Define Zod schemas for admin user list query (`search`, `role`, `plan`, `status`, `page`, `limit`), user summary DTO (with `cvCount` & current-month `UsageQuota`), and `PATCH /api/v1/admin/users/:id` payload.
- [x] **S5-T04** `[Backend]` Implement paginated `GET /api/v1/admin/users` aggregation joining `cvCount` and current-month `UsageQuota` counts (strictly projecting out `passwordHash`).
- [x] **S5-T05** `[Backend]` Implement `PATCH /api/v1/admin/users/:id` for updating `role` (`user`/`admin`) and `plan` (`free`/`pro`) with server-side **self-demotion** and **last-admin lockout** protection (`400 Bad Request`).
- [x] **S5-T06** `[Backend]` Implement `POST /api/v1/admin/users/:id/suspend` (toggle `isSuspended` + increment `tokenVersion` on suspend; block self-suspend & last-admin suspend) and `POST /api/v1/admin/users/:id/revoke-sessions` (`tokenVersion++`).

---

### Sprint 6 — Admin User Management End-to-End (`/admin/users`) `[DONE]`

> **Release Phase:** Admin Portal & Templates (4 of 5) | **Complexity:** Medium (Vertical Feature) | **Progress:** `6 / 6 tasks done`  
> **Runnable Deliverable:** Open `/admin/users` in the browser to search/filter users, change roles/plans with self-demotion guards, suspend/unsuspend, revoke sessions, reset monthly quotas, or cascade-delete users end-to-end.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Destructive Admin User Endpoints & Backend Tests
- [x] **S6-T01** `[Backend]` Implement `POST /api/v1/admin/users/:id/reset-quota` resetting current-month `pdfExportCount`, `aiSummaryCount`, and `aiBulletsCount` to `0`.
- [x] **S6-T02** `[Backend]` Implement `DELETE /api/v1/admin/users/:id` cascading deletion of `User`, owned `Cv` docs, and `UsageQuota` records while strictly blocking self-delete and last-admin deletion.
- [x] **S6-T03** `[Test]` Add backend integration tests for `/api/v1/admin/stats`, `/api/v1/admin/users` CRUD/safety guards (self-demotion, last-admin, self-delete, suspended login/refresh block, quota reset), and seed script idempotency.

#### Admin User Directory UI (`/admin/users`)
- [x] **S6-T04** `[Frontend]` Build `AdminUsersPage` (`/admin/users`) with search bar, role/plan/status filters, paginated directory table, and user detail/metrics display.
- [x] **S6-T05** `[Frontend]` Add role and plan change controls with clear confirmation feedback and disabled self-demotion guard in UI.
- [x] **S6-T06** `[Frontend]` Wire Suspend/Unsuspend, Revoke Sessions, Reset Monthly Quota, and typed-confirmation Delete User modals inside `AdminUsersPage`.

---

### Sprint 7 — Template Studio Safety, Visual `TemplatePicker` & Admin QA `[DONE]`

> **Release Phase:** Admin Portal & Templates (5 of 5) | **Complexity:** Medium (UI + Tests + QA) | **Progress:** `6 / 6 tasks done`  
> **Runnable Deliverable:** Switch dynamic templates in the Builder via scaled visual specimen cards with category filters and resilient error/empty fallbacks, backed by frontend unit tests and full Admin Portal QA.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review (`PASS`) -> Commit & Push `dev`.

#### Template Studio Safety & Upgraded Builder `TemplatePicker`
- [x] **S7-T01** `[Frontend]` Add safe delete confirmation modal and unsaved-changes warning in Template Studio.
- [x] **S7-T02** `[Frontend]` Upgrade `TemplatePicker` cards with scaled live/thumbnail visual previews, category filter tabs (`All`, `ATS`, `Modern`, `Tech`, `Executive`), and tier/category badges.
- [x] **S7-T03** `[Frontend]` Highlight active template selection cleanly and sync `defaultDesign` preview hints without clobbering user content.
- [x] **S7-T04** `[Frontend]` Add graceful skeleton loading, empty-catalog state, and API error fallback with retry so Builder never crashes if templates fail to load.

#### Frontend Tests & Admin Portal Verification Gate
- [x] **S7-T05** `[Test]` Add frontend unit/component tests for `AdminRouteGuard`, `AdminDashboardPage`, `AdminUsersPage`, and `TemplatePicker` fallback states.
- [x] **S7-T06** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 7 to `dev`.

---

### Sprint 8 — Account Settings Modal, Dashboard Quota Strip & Security APIs `[DONE]`

> **Release Phase:** Account Settings & CV Media (1 of 4) | **Complexity:** High (Auth/Security — Vertical Feature) | **Progress:** `5 / 5 tasks done`  
> **Runnable Deliverable:** View your Plan & Monthly Usage Quota strip directly on `/dashboard` (no separate `/profile` page) and open the lightweight **Account Settings** modal from `StudioHeader` / `/dashboard` to edit your display name, rotate your password (`tokenVersion++`), sign out all devices, or cascade-delete your account.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review (`PASS`) -> Commit & Push `dev`.

#### Account APIs, Security Mutations & Modal/Dashboard UI
- [x] **S8-T01** `[Shared]` Define Zod schemas for `updateAccountSchema` (`name` only), `changePasswordSchema` (`currentPassword`, `newPassword`), `deleteAccountSchema` (`password`), and `AccountQuotaSummaryResponse`.
- [x] **S8-T02** `[Backend]` Implement `GET /api/v1/users/me` (account details + current-month `UsageQuota` counters & plan limits) and `PATCH /api/v1/users/me` (update display name only; strict Zod allowlist rejecting/stripping `role`, `plan`, and `isSuspended`).
- [x] **S8-T03** `[Backend]` Implement `PATCH /api/v1/users/me/password` (verify current password via `bcryptjs`, update hash, increment `tokenVersion`, reissue fresh httpOnly cookies for current session).
- [x] **S8-T04** `[Backend]` Implement `POST /api/v1/auth/logout-all` (increment `tokenVersion`, clear cookies) and `DELETE /api/v1/users/me` (verify current password, cascade delete `User` + `Cv` + `UsageQuota` + owned CV photo files, clear cookies).
- [x] **S8-T05** `[Frontend]` Add compact Plan & Monthly Usage Quota strip to `/dashboard` (signed-in view) and build lightweight `AccountSettingsModal` launched from `StudioHeader` user menu / `/dashboard` (Edit display name, Change Password form, **Sign Out All Devices** purging query/builder state, and password-confirmed **Delete Account** flow).

---

### Sprint 9 — Hardened CV Photo Upload API (Security Core) `[DONE]`

> **Release Phase:** Account Settings & CV Media (2 of 4) | **Complexity:** High (File Upload Security) | **Progress:** `5 / 5 tasks done`  
> **Runnable Deliverable:** Call `POST /api/v1/uploads/photo` with real JPEG/PNG/WebP images to store UUID-named CV headshot files safely under `UPLOAD_DIR`, while spoofed MIME types, SVGs, oversized files, and rate abuse are rejected before touching disk.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review (`PASS`) -> Commit & Push `dev`.

#### Validated CV Photo Upload API (`POST /api/v1/uploads/photo`)
- [x] **S9-T01** `[Shared]` Define Zod schemas and constants for CV photo upload constraints (allowed formats: JPEG/PNG/WebP, max size: `2 MB`, response DTO `{ photoUrl, filename }`).
- [x] **S9-T02** `[Backend]` Configure `multer` memory storage with strict `2 MB` size limit and single-file field enforcement.
- [x] **S9-T03** `[Security]` Implement magic-byte file signature inspector rejecting spoofed MIME types, SVGs, HTML, and executables before touching disk.
- [x] **S9-T04** `[Backend]` Implement `POST /api/v1/uploads/photo` writing validated CV headshots to `UPLOAD_DIR` under non-guessable UUID filenames and serving them with safe headers (`X-Content-Type-Options: nosniff`, non-executable content types).
- [x] **S9-T05** `[Backend]` Add upload-specific rate limiting and clean `400` / `413` error mapping.

---

### Sprint 10 — CV Photo Ownership, Cleanup & Builder Upload UI `[DONE]`

> **Release Phase:** Account Settings & CV Media (3 of 4) | **Complexity:** Medium (Vertical Feature) | **Progress:** `5 / 5 tasks done`  
> **Runnable Deliverable:** Upload, preview, replace, and delete CV headshot photos directly inside the CV Builder (`PersonalSectionForm` -> live A4 preview) with path-traversal protection and automatic orphan file cleanup.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review (`PASS`) -> Commit & Push `dev`.

#### Ownership Enforcement, Path-Traversal Safety & Orphan Cleanup
- [x] **S10-T01** `[Security]` Implement strict filename allowlist regex (UUID + whitelisted extension) and resolved-path containment check inside `UPLOAD_DIR` to eliminate path-traversal (`../`) risks.
- [x] **S10-T02** `[Backend]` Implement `DELETE /api/v1/uploads/photo/:filename` verifying authenticated ownership against user-owned `Cv.content.personal.photoUrl` before deleting from disk.
- [x] **S10-T03** `[Backend]` Clean up previous CV photo file automatically on photo replacement and integrate CV photo cleanup into CV delete, Admin user delete, and User self-delete flows.

#### Builder CV Photo Upload UX
- [x] **S10-T04** `[Frontend]` Build reusable `CvPhotoUploadControl` component (drag/drop or file picker, client-side size/type pre-check, upload progress, preview thumbnail, remove action).
- [x] **S10-T05** `[Frontend]` Integrate `CvPhotoUploadControl` into `PersonalSectionForm` (syncing `personal.photoUrl`) and verify clean rendering inside `LiveA4Preview` and `@nexcv/shared` `renderCvHtml`.

---

### Sprint 10B — Dashboard Redesign, Live A4 Thumbnails, P2 Polish & `6`/Page Pagination `[DONE]`

> **Release Phase:** UI/UX Redesign & Polish (Pre-Sprint 11 Dashboard Upgrade) | **Complexity:** Medium (Frontend UI + A11y + Pagination) | **Progress:** `5 / 5 tasks done`  
> **Runnable Deliverable:** Redesigned `/dashboard` workspace featuring real scaled live A4 resume card thumbnails (sandboxed `<iframe sandbox="">` for templated drafts, real-text scaled mini-sheet for standard/fallback drafts, clean empty-sheet state for 0% drafts), all Pass 1 `P2` a11y/copy polish fixes, and `6` resumes/page (`3×2` grid) client-side pagination across both signed-in and guest modes.  
> **Locked Shared Contracts & Boundaries:**
> - `DASHBOARD_PAGE_SIZE = 6` (`3×2` desktop grid, capping concurrent mounted live A4 thumbnail iframes to `<= 6` per page).
> - `CvDraftThumbnail` (`client/src/features/dashboard/CvDraftThumbnail.tsx`): reuses `useTemplateBundlePreview(slug, enabled)`, `@nexcv/shared` `renderCvHtml(..., { forPdf: false })`, `isSafeCvPhotoUrl`, `resolveCvPhotoDisplayUrl`, and `useGuestPhoto(draft.id, !draft.isServerBacked)`; renders strictly inside `<iframe sandbox="" tabIndex={-1} aria-hidden="true" srcDoc={...} />` with `IntersectionObserver` lazy-loading, `ResizeObserver` width/794 scaling, and `aria-hidden="true"` + `pointer-events-none` on the outer decorative wrapper.
> - `DashboardPagination` (`client/src/features/dashboard/DashboardPagination.tsx`): semantic `<nav aria-label="Resume pagination">` with `Previous`, numbered page buttons (`aria-current="page"`, WCAG 2.2 AA `focus-visible:ring-accent`), and `Next`; hidden when `totalPages <= 1`.
> - `DashboardToolbar` (`client/src/features/dashboard/DashboardToolbar.tsx`): extracted `DashboardHeader`, `DashboardGuestSyncBanner`, and `DashboardToolbar` keeping all production files strictly `<= 400` lines (`DashboardPage.tsx`, `CvDraftCard.tsx`, `CvDraftThumbnail.tsx`, `DashboardPagination.tsx`, `DashboardToolbar.tsx`, `AccountQuotaStrip.tsx`).
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review (`PASS`) -> Commit & Push `dev`.

#### Dashboard Redesign, Real A4 Thumbnails, P2 Polish & `6`/Page Pagination
- [x] **S10B-T01** `[Frontend]` Redesign `/dashboard` header, `AccountQuotaStrip` monthly usage dock, `GuestDraftImportBanner`, search + sort toolbar (`updated`, `completeness`, `title`), consumer-safe copy, and Pass 1 `P1` fixes (`Last updated` descending sort, `getSafeApiErrorMessage` in `apiClient.ts`, delete modal copy, dead `AccountQuotaStripProps` removal) — verified `PASS` in Pass 2 Independent Review.
- [x] **S10B-T02** `[Frontend]` Build `CvDraftThumbnail` (`client/src/features/dashboard/CvDraftThumbnail.tsx`) and integrate into `CvDraftCard`: replace CSS wireframe skeleton bars with real scaled live A4 previews (sandboxed `<iframe sandbox="">` via `useTemplateBundlePreview` + `renderCvHtml` for populated templated drafts with safe cloud/guest headshot resolution; scaled real-text mini A4 sheet fallback for `templateSlug === null` or loading/unavailable template bundle; clean blank A4 sheet prompt for 0% empty drafts).
- [x] **S10B-T03** `[Frontend]` Apply all 6 Pass 1 `P2` polish fixes across `CvDraftCard.tsx`, `DashboardPage.tsx`, and `AccountQuotaStrip.tsx`: single `formatUpdatedLabel` avoiding `"Updated Recently updated"`, accessible `aria-label="Open <title>"` on card Open links, bumped toolbar count contrast (`text-ink-secondary`), `flex-wrap` + full-height `<select>` on toolbar controls, and clamped `aria-valuenow` + `aria-valuetext` on over-quota progressbars.
- [x] **S10B-T04** `[Frontend]` Add `6`/page (`3×2` grid) client-side pagination on `/dashboard` via extracted `DashboardPagination.tsx`: paginate `filteredDrafts` (`DASHBOARD_PAGE_SIZE = 6`), show `Showing X–Y of Z` range counter, reset to page `1` on search/sort change, and clamp `currentPage` cleanly after deleting the last item on the final page (supporting both signed-in and guest drafts while keeping `DashboardPage.tsx <= 400` lines).
- [x] **S10B-T05** `[Test/QA]` Add automated frontend tests covering `TC-UI-019`–`TC-UI-021` (sandboxed live A4 thumbnail + fallback/empty states, `6`/page pagination + search reset + delete clamp, and `P2` a11y/copy/accent-hex regressions), run full workspace gate (`typecheck`, `lint`, `test`, `build`), and pass Independent `P0`/`P1` Review before commit.

---

### Sprint 10C — Builder Studio UI Redesign & Consumer-Safe Copy `[DONE]`

> **Release Phase:** UI/UX Redesign & Polish (Pre-Sprint 11 Builder Upgrade) | **Complexity:** Medium (Frontend UI + A11y + Consumer Copy) | **Progress:** `5 / 5 tasks done`  
> **Runnable Deliverable:** Redesigned `/builder` workspace aligned with the approved HTML preview (`builder-redesign-preview.html`) and NexCV Studio aesthetic: unified top bar with centered `Content | Templates | Design` switcher, architectural section rail with Resume strength completeness meter & `Previous / Next` section flow footer, elevated `rounded-2xl` white card editors across all 9 CV sections, redesigned Templates & Design cards, full-bleed A4 drafting mat with top-left specimen pill & bottom-center frosted zoom dock, and consumer-safe copy (`All changes saved`, `PDF export`, `Standard layout`).  
> **Locked Shared Contracts & Boundaries:**
> - **Single Accessible Workspace Tablist (`BuilderToolbar` / `BuilderPage`):** Render strictly ONE `role="tablist" aria-label="Builder workspace mode"` (`Content`, `Templates`, `Design`) with `aria-selected`, `aria-controls`, `aria-labelledby`, and roving `ArrowRight`/`ArrowLeft`/`Home`/`End` keyboard navigation.
> - **Auth & Toolbar Accessibility Contracts (`BuilderToolbar`, `BuilderAccountMenu`):** Preserve `Back to dashboard` (`/dashboard`) vs `Back to home` (`/`), `Sign in to download` (`/login?returnTo=%2Fbuilder`), **zero `span.w-px` divider in `<header>` when unauthenticated**, `Download PDF` (`whitespace-nowrap`, `focus-visible:outline-2`, `sr-only sm:not-sr-only`), mobile `Edit`/`Preview` toggle (`aria-pressed`, `text-slate-600`, `focus-visible:outline-2`), and circular monogram `BuilderAccountMenu` (`textContent === initial`, `hover:text-red-700`, `focus-visible:text-red-700`).
> - **Consumer-Safe Builder Copy:** Replace `'Synced to MongoDB'` -> `'All changes saved'`, `'Puppeteer PDF export'` modal (and Phase/shared jargon) -> `'PDF export'` with plain consumer copy, and `'Studio wireframe'` -> `'Standard layout'` (keeping `'Saved locally'` for local drafts).
> - **Live Preview Sandbox & File-Size Invariants:** Preserve `<iframe key={`${draft.id}:${matchedTemplateBundle.slug}`} title="Live CV template preview" sandbox="" srcDoc={...} />`, stale-bundle guard, accessible zoom buttons (`Zoom out`, `Zoom in`, `Reset zoom`), and keep all modified/new source files strictly `<= 400` lines.
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review (`PASS`) -> Commit & Push `dev`.

#### Builder Studio Redesign & Consumer-Safe Copy
- [x] **S10C-T01** `[Frontend]` Redesign `BuilderToolbar.tsx`, `BuilderAccountMenu.tsx`, and `BuilderPage.tsx` shell + extract `BuilderSectionRail.tsx` (unified Studio Top Bar with single responsive `Builder workspace mode` tablist, consumer-safe sync & PDF modal copy, Resume strength meter via `getDraftCompletionPercent`, and `Previous / Next` section flow footer).
- [x] **S10C-T02** `[Frontend]` Redesign all 9 section editor forms (`PersonalSectionForm`, `SummarySectionForm`, `ExperienceSectionForm`, `EducationSectionForm`, `SkillsSectionForm`, `ProjectsSectionForm`, `CertificationsSectionForm`, `LanguagesSectionForm`, `ReferencesSectionForm`, plus `CvPhotoUploadControl` card polish) into elevated `rounded-2xl` white studio cards over `#F8F9FC` canvas with icon-tile section headers while preserving all store bindings, validation limits, and photo upload/adjust flows.
- [x] **S10C-T03** `[Frontend]` Redesign `TemplatePicker.tsx`, `TemplatePreviewCard.tsx`, `DesignPanel.tsx`, and `SectionOrderList.tsx` into cohesive `rounded-2xl` architectural studio cards with drafting-mat specimen previews, Studio Violet accent swatch, and `'Standard layout'` labeling while preserving all ARIA/filter/reorder/isolation contracts.
- [x] **S10C-T04** `[Frontend]` Redesign `LiveA4Preview.tsx` into a full-bleed architectural A4 drafting mat with quiet top-left specimen pill (`<template>` or `Standard layout` · `A4 · 210×297mm`) and bottom-center floating frosted zoom dock (`Zoom out`, `%`, `Zoom in`, `Reset zoom`), preserving strict `<iframe sandbox="">` isolation and stale-switch protection.
- [x] **S10C-T05** `[Test/QA]` Update legacy string assertions (`All changes saved`, `PDF export`, `Standard layout`) in `BuilderPage.test.tsx`, `BuilderAccountMenu.test.tsx`, and `LiveA4Preview.switch.test.tsx`, add automated tests for `TC-UI-022`–`TC-UI-024`, run full workspace gate (`typecheck`, `lint`, `test`, `build`), and pass Independent `P0`/`P1` Review before commit.

---

### Sprint 10D — CV Templates Visual/Print Polish & Live Design Font Switching `[DONE]`

> **Release Phase:** UI/UX Redesign & Polish (Standalone Polish Sprint — Approved Preview: `cv-templates-polish-preview.html`) | **Complexity:** Medium (Shared Renderer + 5 Starter Templates + Client Preview) | **Progress:** `4 / 4 tasks done`  
> **Runnable Deliverable:** Selecting any of the 8 typefaces in the Builder Design tab visibly switches fonts in real time across both dynamic templates and Standard layout; all 5 starter templates (`classic-minimal`, `modern-two-column`, `executive-serif`, `technical-clean`, `compact-ats`) feature polished editorial typography, generous `108–136px` framed portraits (`object-position: top center`), dynamic CSS counters on `technical-clean`, empty-field/stray-comma fixes, print-safe A4 pagination rules, and updated MongoDB seed records.  
> **Locked Shared Contracts:**
> - **Allowlisted Font Helpers (`@nexcv/shared`):** Export `buildFontFamilyStack(fontFamily)` and `getGoogleFontImportUrl(fontFamily)` backed strictly by a static allowlist for the 8 `FONT_FAMILIES` (`Inter`, `Plus Jakarta Sans`, `Source Sans 3`, `IBM Plex Sans`, `Merriweather`, `Playfair Display`, `JetBrains Mono`, `Lato`) with category-matched system fallbacks (Serif -> `Georgia, 'Times New Roman', serif`; Mono -> `ui-monospace, 'Cascadia Code', Consolas, monospace`; Sans -> `system-ui, -apple-system, sans-serif`). Zero untrusted URL interpolation.
> - **Renderer `<style>` Separation (`renderCvHtml.ts`):** Emit `designCss` (with the selected allowlisted Google Font `@import` placed **before** `:root { ... }`) and `safeTemplateCss` in **two separate `<style>` blocks** so both the user-selected font and any template-specific Google Fonts `@import` (e.g., `JetBrains Mono` in `technical-clean`) load per CSS spec. Preserve all existing `renderCvHtml` sanitization and `forPdf` `@page` contracts.
> - **Starter Template Invariants (`server/src/data/templates/*.ts`):** Preserve exact 5 slugs/order/categories/tiers, `version: '1.0.0'`, `isActive: true`, `{{#personal.photoUrl}}`, all 5 `var(--cv-*)` vars, `{{itemsText}}` / `{{technologiesText}}`, photo CSS classes (`cv-photo`, `sb-photo`, `exec-photo`, `tech-photo`, `ats-photo`), generous photo sizes (`108–136px`), and `object-position: top center`.
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` + `npm run seed:templates -w @nexcv/server` -> Independent P0/P1 Review (`PASS`) -> Commit & Push `dev`.

#### Shared Font Loading, 5-Template Polish & Live Preview Parity
- [x] **S10D-T01** `[Shared]` Add strict static allowlist Google Font import & category-matched fallback helpers (`buildFontFamilyStack`, `getGoogleFontImportUrl`) in `shared/src/constants/cv.ts` + `shared/src/index.ts`, update `shared/src/renderer/renderCvHtml.ts` to inject the selected font `@import` before `:root` and separate `designCss` and `safeTemplateCss` into distinct `<style>` blocks, and add unit tests in `shared/tests/renderCvHtml.test.ts` (`TC-TPL-012`).
- [x] **S10D-T02** `[Backend]` Polish all 5 starter templates (`classicMinimal.ts`, `modernTwoColumn.ts`, `executiveSerif.ts`, `technicalClean.ts`, `compactAts.ts`) per approved preview (`cv-templates-polish-preview.html`) — typography, `108–136px` framed portraits (`object-position: top center`), middot/`/` contact bars, dynamic CSS counters on `technical-clean`, empty-field/stray-comma guards, `#1E3A5F` default accent + balanced header on `executive-serif`, true compact rhythm on `compact-ats`, and `@media print` / `break-after: avoid` hygiene — and add regression assertions in `server/tests/seedTemplates.test.ts` (`TC-TPL-013`).
- [x] **S10D-T03** `[Frontend]` Update `client/index.html` to load all 8 allowlisted CV fonts and update `WireframeSheet` in `client/src/features/builder/preview/LiveA4Preview.tsx` to use shared `buildFontFamilyStack(design.fontFamily)` (plus `object-top` on the Standard layout portrait), with regression test coverage in `client/src/features/builder/preview/LiveA4Preview.switch.test.tsx` (`TC-TPL-014`).
- [x] **S10D-T04** `[QA]` Run full 4-command workspace gate (`typecheck`, `lint`, `test`, `build`), re-seed templates into MongoDB (`npm run seed:templates -w @nexcv/server`), and pass Independent `P0`/`P1` Adversarial Review before committing Sprint 10D to `dev`.

---

### Sprint 11 — Account Settings & CV Media Security Test Suite & Phase QA `[PLANNED]`

> **Release Phase:** Account Settings & CV Media (4 of 4) | **Complexity:** Medium (Security Testing & QA) | **Progress:** `0 / 3 tasks done`  
> **Runnable Deliverable:** Full automated security & component test coverage verifying spoofed-byte rejection, path-traversal blocking, cross-user photo delete rejection, display-name allowlist, password rotation, `logout-all`, and self-delete cascade.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Account Settings & CV Media Verification Gate
- [ ] **S11-T01** `[Test]` Add backend security & integration tests for magic-byte spoof rejection, oversized file rejection, path-traversal blocking, cross-user photo delete rejection, display-name allowlist, password rotation (`tokenVersion++`), `logout-all`, and self-delete cascade.
- [ ] **S11-T02** `[Test]` Add frontend tests for `AccountSettingsModal`, Dashboard quota strip, and `CvPhotoUploadControl` states.
- [ ] **S11-T03** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 11 to `dev`.

---

### Sprint 12 — Puppeteer A4 PDF Engine & Real Builder Download End-to-End `[PLANNED]`

> **Release Phase:** Core Export Engine (1 of 3) | **Complexity:** High (Core Engine — Vertical Feature) | **Progress:** `0 / 5 tasks done`  
> **Runnable Deliverable:** Click **Export PDF** in `BuilderToolbar` to generate and download a real pixel-exact A4 PDF rendered by Puppeteer from `@nexcv/shared` `renderCvHtml` with safely inlined local CV photos.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Puppeteer PDF Engine, Export Endpoint & Builder Download Trigger
- [ ] **S12-T01** `[Backend]` Build `pdfRenderService` using Puppeteer headless Chromium rendering `@nexcv/shared` `renderCvHtml` with exact A4 dimensions, print margins, background graphics, and embedded fonts.
- [ ] **S12-T02** `[Backend]` Safely inline/resolve local `UPLOAD_DIR` CV photos for PDF rendering without exposing arbitrary host filesystem paths.
- [ ] **S12-T03** `[Backend]` Implement `POST /api/v1/cvs/:id/export/pdf` enforcing `requireAuth` and strict `userId` ownership check on the target CV.
- [ ] **S12-T04** `[Backend]` Stream generated PDF buffer with sanitized `Content-Disposition: attachment; filename="<slug>.pdf"` and `Content-Type: application/pdf` headers.
- [ ] **S12-T05** `[Frontend]` Replace the placeholder PDF modal in `BuilderToolbar` with real binary PDF download trigger, filename handling, and progress spinner.

---

### Sprint 13 — Puppeteer SSRF Isolation & Browser Lifecycle Hardening `[PLANNED]`

> **Release Phase:** Core Export Engine (2 of 3) | **Complexity:** High (Browser Security & Systems) | **Progress:** `0 / 3 tasks done`  
> **Runnable Deliverable:** Hardened Chromium runtime that blocks outbound SSRF URLs, enforces strict render timeouts & bounded concurrency, cleans up every page in `try/finally`, and exits cleanly on server shutdown.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Browser Resource Safety, SSRF Blocking & Timeouts
- [ ] **S13-T01** `[Security]` Enable Puppeteer request interception blocking all external/outbound network URLs (`http://`, `https://`, `file://` outside approved asset loader) to prevent SSRF.
- [ ] **S13-T02** `[Backend]` Enforce strict page render/navigation timeouts, bounded concurrency semaphore, and guaranteed `page.close()` cleanup inside `try/finally`.
- [ ] **S13-T03** `[Backend]` Register graceful Chromium shutdown hooks on server `SIGINT`/`SIGTERM`.

---

### Sprint 14 — Atomic Monthly PDF Quotas, Builder Quota UX & PDF QA `[PLANNED]`

> **Release Phase:** Core Export Engine (3 of 3) | **Complexity:** Medium (Vertical Feature + QA) | **Progress:** `0 / 7 tasks done`  
> **Runnable Deliverable:** Live monthly PDF quota tracking (`free` vs `pro`) with atomic rollback on render failure, quota badge + actionable `429`/timeout banners in Builder, and full backend PDF/SSRF/quota test coverage.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Atomic Monthly PDF Quota Enforcement
- [ ] **S14-T01** `[Shared]` Define plan-based monthly quota configuration (`free` vs `pro` limits for PDF, AI summary, AI bullets) and quota metadata response headers/DTOs.
- [ ] **S14-T02** `[Backend]` Implement atomic conditional MongoDB increment (`findOneAndUpdate`) on `UsageQuota.pdfExportCount` for `{ userId, monthKey }` with rollback/refund if PDF rendering fails.
- [ ] **S14-T03** `[Backend]` Return `429 Too Many Requests` with remaining/reset metadata when monthly limit is reached.

#### Builder Quota UX, Tests & PDF Verification Gate
- [ ] **S14-T04** `[Frontend]` Display remaining monthly PDF export quota badge (and guest sign-in prompt if unauthenticated).
- [ ] **S14-T05** `[Frontend]` Surface actionable error banners for `429` quota exhaustion, network failure, or render timeout.
- [ ] **S14-T06** `[Test]` Add backend tests covering ownership (IDOR), SSRF request blocking, atomic quota increment/limit `429`, failure rollback, and non-empty valid `%PDF-` output.
- [ ] **S14-T07** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 14 to `dev`.

---

### Sprint 15 — AI Summary Assist End-to-End (Gemini Core & Diff UI) `[PLANNED]`

> **Release Phase:** AI Capabilities (1 of 3) | **Complexity:** High (AI Service + Prompt Safety — Vertical Feature) | **Progress:** `0 / 6 tasks done`  
> **Runnable Deliverable:** Click **AI Enhance Summary** inside `SummarySectionForm` to invoke the prompt-safe server-side Gemini service, inspect side-by-side original vs suggested copy in `AiSuggestionDiffPanel`, and explicitly Apply, Regenerate, or Discard.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Gemini AI Core, Prompt Boundaries & Summary Endpoint
- [ ] **S15-T01** `[Shared]` Define Zod request/response schemas for `aiSummarySchema` and `aiBulletsSchema` (strict character/item caps, target role/tone options, structured output).
- [ ] **S15-T02** `[Backend]` Implement `geminiAiService` consuming server-only `GEMINI_API_KEY` with timeout handling and structured response parsing (graceful `503` if key missing/upstream down).
- [ ] **S15-T03** `[Security]` Add strict system/user prompt boundaries and input sanitization to mitigate prompt-injection payloads.
- [ ] **S15-T04** `[Backend]` Implement `POST /api/v1/ai/summary` returning tailored ATS-friendly professional summary options.

#### Preview-Before-Apply Diff Panel & Summary Form Integration
- [ ] **S15-T05** `[Frontend]` Build reusable `AiSuggestionDiffPanel` component showing original vs AI-suggested text with explicit **Apply**, **Regenerate**, and **Discard** buttons.
- [ ] **S15-T06** `[Frontend]` Integrate inline AI Summary trigger inside `SummarySectionForm` with loading state and remaining quota indicator.

---

### Sprint 16 — AI Bullet Enhancer, Rate Limits & Atomic AI Quotas End-to-End `[PLANNED]`

> **Release Phase:** AI Capabilities (2 of 3) | **Complexity:** High (Quotas & Rate Limiting — Vertical Feature) | **Progress:** `0 / 5 tasks done`  
> **Runnable Deliverable:** Rewrite work-experience bullets directly inside `ExperienceSectionForm` via `POST /api/v1/ai/bullets`, protected by AI rate limiting and atomic monthly `aiSummaryCount`/`aiBulletsCount` quotas with rollback on upstream error.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Bullet Enhancer API, Rate Limiting, Atomic Quotas & Experience UI
- [ ] **S16-T01** `[Backend]` Implement `POST /api/v1/ai/bullets` rewriting rough work-experience bullets into measurable achievement statements.
- [ ] **S16-T02** `[Security]` Add AI-specific Express rate limiter on `/api/v1/ai/*` routes.
- [ ] **S16-T03** `[Backend]` Enforce atomic monthly `UsageQuota.aiSummaryCount` and `UsageQuota.aiBulletsCount` increments per plan (`free`/`pro`) with rollback on upstream Gemini failure.
- [ ] **S16-T04** `[Backend]` Return remaining AI quota counts alongside generated suggestions (and `429` on limit exceeded).
- [ ] **S16-T05** `[Frontend]` Integrate inline AI Bullet Enhancer per experience item inside `ExperienceSectionForm` (ensuring **Discard** leaves original bullets untouched).

---

### Sprint 17 — AI Guest/Quota UX, Mocked AI Tests & AI QA `[PLANNED]`

> **Release Phase:** AI Capabilities (3 of 3) | **Complexity:** Medium (UX Polish & Testing) | **Progress:** `0 / 3 tasks done`  
> **Runnable Deliverable:** Polished guest sign-in & `429` quota-exhausted states across AI panels, deterministic mocked Gemini backend + frontend Apply/Discard tests, and full AI Capabilities QA sign-off.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### AI Error/Guest UX & Verification Gate
- [ ] **S17-T01** `[Frontend]` Display clear guest login prompt and `429` quota-exhausted messaging in AI panels.
- [ ] **S17-T02** `[Test]` Add backend unit/integration tests (mocked Gemini SDK) for Zod caps, prompt-boundary construction, atomic quota enforcement, rollback on error, and `429` responses; add frontend tests for Apply/Discard behavior.
- [ ] **S17-T03** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 17 to `dev`.

---

### Sprint 18 — Consumer Landing Page Redesign & Production Navigation Shell `[DONE]`

> **Release Phase:** UI/UX Redesign & Polish (1 of 2) | **Complexity:** Low–Medium (UI Milestone) | **Progress:** `7 / 7 tasks done`  
> **Runnable Deliverable:** Open `/` to experience the conversion-ready consumer landing page (live A4 preview hero, real seeded Template Showcase, 3-step workflow) framed by the production role-aware `StudioHeader` and responsive mobile drawer.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review (`PASS`) -> Commit & Push `dev`.

#### Consumer Landing Page Redesign (`/`)
- [x] **S18-T01** `[Frontend]` Remove developer diagnostics (`HealthStatusCard`, design token swatches, dummy studio settings) from the public `StudioHomePage` landing experience.
- [x] **S18-T02** `[Frontend]` Build consumer Hero section with clear value proposition, primary CTA (`Start Building Free` -> `/builder`) and secondary CTA (`Sign In` / `My Dashboard`), plus interactive live A4 CV preview visual.
- [x] **S18-T03** `[Frontend]` Build dynamic Template Showcase section fetching real seeded templates from `GET /api/v1/templates` with one-click "Use this template" launch into Builder.
- [x] **S18-T04** `[Frontend]` Build 3-step workflow & key capabilities showcase (ATS Exact-Parity PDF, Dynamic Templates, AI Assist, Privacy-First Guest Mode) and clean footer.

#### Production Header & Mobile Navigation Drawer
- [x] **S18-T05** `[Frontend]` Remove internal `API 22ms` latency badge from `StudioHeader` so end users see a clean production navbar.
- [x] **S18-T06** `[Frontend]` Refine `StudioHeader` navigation links by auth role: Guest (`Templates`, `Builder`, `Sign in`, `Get started`), User (`Dashboard`, `Builder`, Account menu -> `Account settings` modal & `Sign out`), Admin (+ `Admin`).
- [x] **S18-T07** `[Frontend]` Implement responsive mobile drawer/menu for `StudioHeader` with clean focus and escape-key dismissal.

---

### Sprint 19 — Auth, Dashboard Pagination & Mobile Builder Responsive Polish + QA `[PLANNED]`

> **Release Phase:** UI/UX Redesign & Polish (2 of 2) | **Complexity:** Medium (Full-Stack + UI & Responsive QA) | **Progress:** `0 / 7 tasks done`  
> **Runnable Deliverable:** Server-side paginated User Dashboard (`6` CVs/page in a `3×2` grid via `GET /api/v1/cvs?page=&limit=&search=`, scaling beyond 100 CVs), polished Auth & Dashboard screens, and a zero-overflow mobile/tablet Builder **Edit / Preview** toggle verified across `375px`, `768px`, and `1280px` viewports.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Auth, Dashboard Pagination & Mobile/Tablet Builder Polish
- [ ] **S19-T01** `[Frontend]` Polish `LoginPage` and `RegisterPage` visual hierarchy, inline validation copy, and suspended-account error states.
- [ ] **S19-T02** `[Frontend]` Polish `DashboardPage` cards, monthly quota strip, skeleton loaders, empty states, and search/action ergonomics.
- [ ] **S19-T02B** `[Shared/Backend/Frontend]` Upgrade User Dashboard pagination & search from client-side (Sprint 10B) to server-side (`6` CVs/page `3×2` grid): add shared Zod query/response schemas (`page`, `limit` default `6` / max `50`, `search` + `PaginationMeta`), upgrade `GET /api/v1/cvs` (`cvRoutes`, `cvController`, `cvService`, `cvRepository`) with safe escaped search, strict `userId` scoping, and removal of the hardcoded `100`-CV cap, wire debounced server search + `DashboardPagination` (`Showing X–Y of Z`, `Previous`/`Next`, page reset on search, page clamp after delete) in `DashboardPage` (and update `listCvsApi` callers like `useBuilderSync`), plus automated backend & frontend tests (`TC-UI-016`–`TC-UI-018`).
- [ ] **S19-T03** `[Frontend]` Add smooth mobile/tablet **Edit / Preview** segmented toggle in `BuilderPage` with zero horizontal overflow and responsive scaled A4 preview.
- [ ] **S19-T04** `[Frontend/Backend]` Polish modal layouts (including `AccountSettingsModal`), toolbar overflow wrapping, toast/sync status banners across narrow viewports (`375px`, `768px`, `1280px`), and execute a full **Consumer Copy & Safe Error Sweep**: remove all internal tech/infrastructure jargon (`MongoDB`, `MERN`, `Puppeteer`, `@nexcv/shared`, `Phase 1–3`) from user-facing UI (`LoginPage`, `RegisterPage`, `DashboardPage`, `BuilderToolbar`), map raw network/status/envelope errors in `client/src/lib/apiClient.ts` (`Failed to fetch`, `status 5xx`, `unexpected response envelope`) to friendly user messages, and replace `server/src/middleware/requireDb.ts` (`MONGODB_URI` / `MongoDB` leak) with a safe consumer `503` message while logging technical diagnostics server-side only.

#### Responsive Verification Gate
- [ ] **S19-T05** `[QA]` Perform visual & responsive verification across desktop, tablet, and mobile viewports (Landing, Auth, Dashboard + Account Settings modal, Builder, Admin).
- [ ] **S19-T06** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 19 to `dev`.

---

### Sprint 20 — WCAG 2.2 AA Accessibility Audit & Remediation `[PLANNED]`

> **Release Phase:** QA, A11y & Performance (1 of 3) | **Complexity:** Medium (Accessibility Audit & Fix) | **Progress:** `0 / 5 tasks done`  
> **Runnable Deliverable:** Full `axe-core` audit across every route followed by contrast, keyboard/focus, and ARIA remediation verified with zero critical or serious WCAG 2.2 AA violations.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### WCAG 2.2 AA Accessibility Audit & Remediation
- [ ] **S20-T01** `[QA]` Run automated accessibility audit (`axe-core` / Playwright) across Landing, Auth, Dashboard (including Account Settings modal), Builder, and Admin routes.
- [ ] **S20-T02** `[Frontend]` Remediate color contrast ratios (≥ 4.5:1 normal text, ≥ 3:1 large text/UI controls) and visible focus rings across light/accent components.
- [ ] **S20-T03** `[Frontend]` Enforce full keyboard navigation, logical tab order, modal focus trapping, and focus restoration on modal close.
- [ ] **S20-T04** `[Frontend]` Add semantic landmarks (`<main>`, `<nav>`, `<header>`), accessible button/icon `aria-label`s, and `aria-describedby` / `aria-live` announcements for form errors and autosave status.
- [ ] **S20-T05** `[QA]` Re-run WCAG 2.2 AA verification confirming zero critical or serious violations.

---

### Sprint 21 — Playwright E2E Critical Journey Suite `[PLANNED]`

> **Release Phase:** QA, A11y & Performance (2 of 3) | **Complexity:** High (E2E Infrastructure & Flows) | **Progress:** `0 / 4 tasks done`  
> **Runnable Deliverable:** Reproducible Playwright E2E test suite verifying all 3 critical end-to-end user journeys against an isolated seeded test database.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + Playwright E2E + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Playwright E2E Critical Journey Suite
- [ ] **S21-T01** `[Test]` Configure Playwright test runner, isolated test database seeding, and reproducible fixtures.
- [ ] **S21-T02** `[Test]` Write E2E Journey 1: Guest draft creation -> 9-section edit -> reload persistence -> Register/Login -> cloud CV creation & autosave sync.
- [ ] **S21-T03** `[Test]` Write E2E Journey 2: Template switch -> Account Settings modal & Builder CV photo upload -> PDF export download -> AI Summary/Bullet assist (mocked upstream in CI).
- [ ] **S21-T04** `[Test]` Write E2E Journey 3: Admin login -> `/admin` KPIs -> `/admin/templates` create/toggle -> `/admin/users` plan/suspend guard checks.

---

### Sprint 22 — Performance Tuning (Bundle, DB Indexes & Puppeteer) & QA `[PLANNED]`

> **Release Phase:** QA, A11y & Performance (3 of 3) | **Complexity:** Medium–High (Performance & QA) | **Progress:** `0 / 5 tasks done`  
> **Runnable Deliverable:** Route-split production client bundle, lag-free `LiveA4Preview`, `explain()`-verified MongoDB compound indexes, benchmarked Puppeteer concurrency, and full QA + E2E review pass.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + Playwright E2E + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Frontend Bundle, DB Index & Puppeteer Performance Tuning + QA Gate
- [ ] **S22-T01** `[Frontend]` Audit Vite production bundle and apply `React.lazy` + `Suspense` route-level code splitting for Admin routes (`/admin/*`) and heavy Builder panels.
- [ ] **S22-T02** `[Frontend]` Debounce/memoize `LiveA4Preview` rendering to eliminate typing lag on large CVs.
- [ ] **S22-T03** `[DB]` Verify MongoDB query plans (`explain()`) confirm index usage on `User`, `Cv`, `Template`, and `UsageQuota` compound indexes (zero hot-path collection scans).
- [ ] **S22-T04** `[Backend]` Benchmark Puppeteer memory footprint and PDF render latency under concurrent requests and tune pool/concurrency limits.
- [ ] **S22-T05** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, Playwright E2E suite, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 22 to `dev`.

---

### Sprint 23 — OWASP Security Audit, Dependency Scan & Secret Hygiene `[PLANNED]`

> **Release Phase:** Security & Go-Live (1 of 3) | **Complexity:** High (Deep Security Audit) | **Progress:** `0 / 4 tasks done`  
> **Runnable Deliverable:** Completed OWASP Top 10, sanitizer/upload/SSRF, dependency, and Git/bundle secret-leak audits with all high/critical findings remediated.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### OWASP Audit, Sanitizer/SSRF Review & Secret/Dependency Hygiene
- [ ] **S23-T01** `[Security]` Conduct full OWASP Top 10 review across all Express routes: IDOR scoping, auth/role guards, CSRF/cookie flags (`httpOnly`, `sameSite`, `secure`), and strict CORS origin allowlist.
- [ ] **S23-T02** `[Security]` Audit `sanitizeHtml.ts`, template HTML/CSS rendering, upload magic-byte/path-traversal guards, and Puppeteer SSRF isolation.
- [ ] **S23-T03** `[Security]` Run `npm audit` across all workspaces and remediate high/critical dependency vulnerabilities.
- [ ] **S23-T04** `[Security]` Scan Git history, API error responses, consumer UI copy, and client build artifacts (`client/dist`) to confirm zero leaked secrets, `.env` files, `GEMINI_API_KEY` references, env var names (`MONGODB_URI`, `UPLOAD_DIR`), stack traces, or internal DB/library error strings exposed to end users.

---

### Sprint 24 — Production Security Config, GitHub Actions CI & Docker Stack `[PLANNED]`

> **Release Phase:** Security & Go-Live (2 of 3) | **Complexity:** High (Production Infra & DevOps) | **Progress:** `0 / 4 tasks done`  
> **Runnable Deliverable:** Fail-fast Zod startup environment validation, production Helmet/CSP/rate limits, automated GitHub Actions CI workflow, and buildable multi-stage Docker Compose stack.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Production Hardening Config, CI Pipeline & Multi-Stage Dockerfiles
- [ ] **S24-T01** `[Security]` Tune Helmet CSP headers, trust-proxy settings, and global/endpoint rate limits for production traffic.
- [ ] **S24-T02** `[Backend]` Implement strict Zod startup environment validation (`server/src/config/env.ts`) failing fast with clear diagnostics if required production variables are missing or weak.
- [ ] **S24-T03** `[DevOps]` Add GitHub Actions CI workflow (`.github/workflows/ci.yml`) running `npm ci`, `typecheck`, `lint`, `test`, and `build` on all PRs to `dev` and `main`.
- [ ] **S24-T04** `[DevOps]` Create multi-stage production `Dockerfile`s (`server` with Chromium/Puppeteer deps, `client` static/nginx build) and `docker-compose.yml` + `.env.example` documentation.

---

### Sprint 25 — Cold-Start Verification, Ops Runbook & `v1.0.0` Go-Live `[PLANNED]`

> **Release Phase:** Security & Go-Live (3 of 3) | **Complexity:** Medium (Release & Smoke QA) | **Progress:** `0 / 4 tasks done`  
> **Runnable Deliverable:** Verified clean Docker cold-start + seeding, complete operations/rollback runbook, green staging smoke checklist, and tagged `v1.0.0` production release on `main`.  
> **Sprint Gate:** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev` -> Approved PR `dev -> main`.

#### Docker Verification, Runbook & Production Launch
- [ ] **S25-T01** `[DevOps]` Verify clean cold-start container boot, healthcheck (`/api/v1/health`), and template seeding inside Docker.
- [ ] **S25-T02** `[DevOps]` Document deployment, MongoDB backup/restore, env rotation, and rollback runbook (`docs/deployment-runbook.md`).
- [ ] **S25-T03** `[QA]` Execute full staging smoke checklist (Auth, Autosave, Templates, Account Settings/CV Photo Uploads, PDF Export, AI Assist, Admin Portal).
- [ ] **S25-T04** `[DevOps]` Complete final release review, merge `dev` -> `main` via approved PR, tag `v1.0.0`, and verify live production health.

---

## 5. Key Risks & Mitigations

| Risk | Severity | Mitigation |
| :--- | :--- | :--- |
| **Client/Server Sync Races & Data Loss** | High | Per-draft serialized queue (`builderSyncQueue`), `userId`-scoped flush guards, TanStack Query cache sync, and explicit retry UX (Sprint 2 Hardening). |
| **Cross-Account / LocalStorage Data Leakage** | High | Server-backed drafts are excluded from `localStorage` (`persistence.ts`), `useAuth` resets store & query cache on user change, and `server` enforces strict `userId` ownership on every CV query. |
| **Untrusted HTML/CSS Injection in Templates** | High | Strict sanitization in `shared/src/renderer/sanitizeHtml.ts`, admin-only template mutations, and Zod schema validation on all inputs (Sprints 0, 2, 3–7). |
| **Malicious File Uploads / Path Traversal (Sprints 9–11)** | High | Magic-byte MIME verification, strict 2 MB limit, UUID filenames, and blocked executable serving from `UPLOAD_DIR`. |
| **Puppeteer Memory / SSRF / Timeout Pressure (Sprints 12–14)** | Medium | Bounded browser/page lifecycle (`try/finally`), request interception blocking arbitrary outbound URLs, strict timeouts, and monthly quotas. |
| **Privilege Escalation / Admin Lockout (Sprints 5–6)** | High | Enforce `requireAuth` + `requireRole('admin')` server-side on all `/api/v1/admin/*` routes, block self-demotion/self-deletion, protect last remaining admin, and increment `tokenVersion` on account suspension. |
| **AI Cost & Abuse (Sprints 15–17)** | Medium | Server-only `GEMINI_API_KEY`, per-user monthly `UsageQuota` counters, rate limits, and input length caps via Zod. |
