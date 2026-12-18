# NexCV (`nexcv-mern`) — Agile Delivery Plan (Sprint & Task Breakdown)

> **Document Type:** Agile Product, Sprint & Task-Level Delivery Plan  
> **Repository:** `nexcv-mern` (`@nexcv/shared`, `@nexcv/server`, `@nexcv/client`)  
> **Active Branch:** `dev`  
> **Sprint Cadence Rule (Sprint 3+):** Maximum **6 tasks per sprint** (`4–6` tasks per sprint, grouped by cohesive vertical slice) — **Execute -> Automated Checks -> Independent P0/P1 Review -> Commit & Push `dev`** after every single sprint so context stays clean and quality never degrades.  
> **Related Diagrams:** [docs/scope-and-diagrams.md](./docs/scope-and-diagrams.md) (Scope Boundary, System Architecture, ER Diagram, Data & Sync Flows)  
> **Site Map, Use Cases & User Stories:** [docs/sitemap-usecases-user-stories.md](./docs/sitemap-usecases-user-stories.md) (App Site Map, UML Use Case Diagram, Epics 1–8 User Stories & Acceptance Criteria)

---

## 1. Product Vision & Target Users

**Vision:** Build a clean, minimalist, ATS-friendly AI CV Builder on a typed MERN monorepo where a single `@nexcv/shared` schema and HTML/CSS rendering engine drives both the live browser A4 preview and server-side Puppeteer PDF export, backed by dynamic versioned MongoDB templates (zero hardcoded layouts in app code).

### Core Personas
| Persona | Primary Goal | Key Flows |
| :--- | :--- | :--- |
| **Guest Job Seeker** | Try the split-pane builder immediately with zero friction | Product landing page, local draft creation, 9-section editing, live A4 preview, browser storage persistence |
| **Authenticated User** | Manage multiple tailored resumes synced securely across devices | Cookie-based JWT auth, multi-CV dashboard CRUD, debounced MongoDB autosave, `/profile` account & quota management, profile photo upload, PDF export, AI assistance |
| **System Admin** | Monitor platform metrics, manage dynamic HTML/CSS templates, and administer user accounts | Admin Dashboard (`/admin`, `/api/v1/admin/stats`), Admin Template Studio (`/admin/templates`, `/api/v1/admin/templates`), Admin User Management (`/admin/users`, `/api/v1/admin/users`: roles, plans, suspension, session revocation, quota reset) |

---

## 2. Agile Lifecycle & Quality Gates

### Development Lifecycle Order
Real-world delivery is organized into **8 Release Phases** executed as **short, focused micro-sprints (Sprints 0–25)** where every upcoming sprint (Sprints 3–25) contains **at most 6 tasks** tagged by layer (`[Shared]`, `[DB]`, `[Backend]`, `[Frontend]`, `[Security]`, `[Test]`, `[QA]`, `[DevOps]`):

1. **Architecture & Shared Contracts** — Sprint 0 *(Done)*
2. **Core UI Primitives & Local Builder MVP** — Sprint 1 *(Done)*
3. **Database Design, Auth, Core APIs & Sync Hardening** — Sprint 2 *(Done)*
4. **Admin Portal (Dashboard, Templates & Users) & Builder Picker** — Sprints 3–7 *(30 tasks -> 5 sprints × 6 tasks)*
5. **User Profile Page, Profile Photo Uploads & Media Security** — Sprints 8–11 *(21 tasks -> 4 sprints of 5–6 tasks)*
6. **Puppeteer A4 PDF Export & Gemini AI Assistant** — Sprints 12–17 *(29 tasks -> 6 sprints of 4–6 tasks)*
7. **Consumer UI/UX Redesign, WCAG 2.2 AA, E2E & Performance** — Sprints 18–23 *(27 tasks -> 6 sprints of 4–5 tasks)*
8. **Security Hardening, CI/CD & Production Go-Live** — Sprints 24–25 *(12 tasks -> 2 sprints × 6 tasks)*

### Mandatory Per-Sprint Execution & Review Gate (Every ≤6 Tasks)
- **Branching Strategy:** Every sprint lands as a clean, reviewed commit on `dev`; `main` stays protected and release-ready.
- **Strict Micro-Sprint Cap:** Never batch more than **6 tasks** before running verification, review, and commit.
- **Per-Sprint Quality Gate:** After completing the sprint's 4–6 tasks, run automated checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`), run an independent adversarial `P0`/`P1` code review, fix approved findings if any, and **commit + push to `dev`** before starting the next sprint.

```mermaid
flowchart LR
    B["Sprint Backlog (Max 6 Tasks)"] --> SP["Sprint Plan & Contract Check"]
    SP --> DEV["Execute 4-6 Tasks (TDD & Scoped Edits)"]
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

## 3. Master Release Roadmap (Sprints 0–25 — 167 Total Tasks)

| Sprint | Release Phase | Theme | Tasks | Status | Target Outcome |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **[Sprint 0](#sprint-0--monorepo-zod-contracts--shared-renderer-done)** | Architecture & Setup | Monorepo, Zod Contracts & Shared Renderer | 12 / 12 | **Done** (`41b6ba1`) | Typed workspaces, Zod schemas, sanitized HTML/CSS renderer, Express core & health API |
| **[Sprint 1](#sprint-1--design-system-dashboard--local-cv-builder-done)** | Core UI & Frontend MVP | Design System, Dashboard & Local CV Builder | 13 / 13 | **Done** (`c3fbdc3`) | Studio UI kit, Dashboard, 9-section split-pane Builder, live A4 preview, `localStorage` persistence |
| **[Sprint 2](#sprint-2--mongodb-models-jwt-auth-cv-apis--sync-hardening-done)** | Database, Auth & Sync | MongoDB Models, JWT Auth, CV APIs & Sync Hardening | 23 / 23 | **Done** (`0fa9b46`, `e3aee9f`) | Mongoose schemas/repos, httpOnly JWT cookies, CV/Template APIs, resilient autosave queue & 13 tests |
| **[Sprint 3](#sprint-3--starter-template-seeding--admin-stats-api-done)** | Admin Portal & Templates | Starter Template Seeding & Admin Stats API | 6 / 6 | **Done** | 5 curated ATS starter templates, idempotent `seed:templates` script, `AdminStatsResponse` & `GET /api/v1/admin/stats` |
| **[Sprint 4](#sprint-4--admin-portal-shell-dashboard--template-studio-core-done)** | Admin Portal & Templates | Admin Portal Shell, `/admin` Dashboard & Template Studio Core | 6 / 6 | **Done** | `AdminRouteGuard`, `AdminLayout`, `AdminDashboardPage`, `adminTemplatesApi`, Template Studio list/editor/live preview |
| **[Sprint 5](#sprint-5--account-suspension-security--admin-users-core-api-done)** | Admin Portal & Templates | Account Suspension Security & Admin Users Core API | 6 / 6 | **Done** | `User.isSuspended`, login/refresh/`requireAuth` `403` enforcement, admin user list/role/plan/suspend/revoke APIs |
| **[Sprint 6](#sprint-6--admin-quota-reset-cascade-delete-backend-tests--adminusers-ui-in-progress)** | Admin Portal & Templates | Admin Quota Reset, Cascade Delete, Backend Tests & `/admin/users` UI | 3 / 6 | **In Progress (Next)** | Quota reset & cascade delete APIs, backend admin integration tests, `/admin/users` directory, controls & action modals |
| **[Sprint 7](#sprint-7--template-studio-safety-upgraded-templatepicker--admin-qa-in-progress)** | Admin Portal & Templates | Template Studio Safety, Upgraded `TemplatePicker` & Admin QA | 1 / 6 | **In Progress** | Template Studio delete/unsaved modals, visual `TemplatePicker` upgrade, frontend admin/picker tests & Admin Portal QA |
| **[Sprint 8](#sprint-8--validated-avatar-upload-api-planned)** | Profile & Media Pipeline | Validated Avatar Upload API (`POST /api/v1/uploads/avatar`) | 0 / 5 | **Planned** | Upload Zod schemas, `multer` 2 MB memory limit, magic-byte inspection, UUID disk storage, rate limit & error mapping |
| **[Sprint 9](#sprint-9--avatar-ownership-safety-orphan-cleanup--upload-ux-planned)** | Profile & Media Pipeline | Avatar Ownership Safety, Orphan Cleanup & Upload UX | 0 / 6 | **Planned** | Path-traversal guard, ownership-checked delete, orphan cleanup, `AvatarUploadControl` in Builder & `/profile` |
| **[Sprint 10](#sprint-10--user-profile-api-password-rotation--auth-guard-planned)** | Profile & Media Pipeline | User Profile API (`/api/v1/users/me`), Password Rotation & Auth Guard | 0 / 5 | **Planned** | Profile/password/delete Zod schemas, `GET/PATCH /users/me`, password rotation, `logout-all`, self-delete, `AuthRouteGuard` |
| **[Sprint 11](#sprint-11--user-profile-page-ui-tests--profile-qa-planned)** | Profile & Media Pipeline | User Profile Page UI (`/profile`), Tests & Profile QA | 0 / 5 | **Planned** | `ProfilePage` details/quota/security/danger zone, backend security & frontend tests, Profile/Uploads QA gate |
| **[Sprint 12](#sprint-12--puppeteer-a4-pdf-export-engine-planned)** | Core Export Engine | Puppeteer A4 PDF Export Engine | 0 / 4 | **Planned** | `pdfRenderService`, safe local photo inlining, `POST /api/v1/cvs/:id/export/pdf` ownership check & PDF streaming headers |
| **[Sprint 13](#sprint-13--browser-ssrfresource-safety--atomic-pdf-quotas-planned)** | Core Export Engine | Browser SSRF/Resource Safety & Atomic Monthly PDF Quotas | 0 / 6 | **Planned** | Puppeteer SSRF request blocking, timeouts/concurrency/shutdown hooks, plan quota config, atomic `pdfExportCount` & `429` |
| **[Sprint 14](#sprint-14--builder-pdf-export-ux-tests--pdf-qa-planned)** | Core Export Engine | Builder PDF Export UX, Tests & PDF QA | 0 / 5 | **Planned** | Real binary PDF download in `BuilderToolbar`, quota badge, error banners, backend PDF/SSRF/quota tests & QA |
| **[Sprint 15](#sprint-15--server-side-gemini-ai-service--endpoints-planned)** | AI Capabilities | Server-Side Gemini AI Service & Endpoints | 0 / 4 | **Planned** | AI Zod schemas, `geminiAiService` (`GEMINI_API_KEY`), `POST /api/v1/ai/summary` & `POST /api/v1/ai/bullets` |
| **[Sprint 16](#sprint-16--ai-prompt-safety-rate-limiting--atomic-ai-quotas-planned)** | AI Capabilities | AI Prompt Safety, Rate Limiting & Atomic AI Quotas | 0 / 4 | **Planned** | Prompt-injection boundaries, AI rate limiter, atomic `aiSummaryCount`/`aiBulletsCount` increments & `429` responses |
| **[Sprint 17](#sprint-17--inline-ai-preview-before-apply-ux-tests--ai-qa-planned)** | AI Capabilities | Inline AI Preview-Before-Apply UX, Tests & AI QA | 0 / 6 | **Planned** | `AiSuggestionDiffPanel`, Summary & Experience inline AI triggers, guest/`429` UX, AI tests & QA gate |
| **[Sprint 18](#sprint-18--consumer-landing-page-redesign-planned)** | UI/UX Redesign & Polish | Consumer Landing Page Redesign (`/`) | 0 / 4 | **Planned** | Remove dev diagnostics from `/`, consumer Hero + live preview visual, dynamic Template Showcase, 3-step workflow & footer |
| **[Sprint 19](#sprint-19--production-header-mobile-drawer-auth--dashboard-polish-planned)** | UI/UX Redesign & Polish | Production Header, Mobile Drawer, Auth & Dashboard Polish | 0 / 5 | **Planned** | Dev-only latency badge, role-aware `StudioHeader`, mobile drawer, polished Login/Register & Dashboard states |
| **[Sprint 20](#sprint-20--mobiletablet-builder-ergonomics--responsive-qa-planned)** | UI/UX Redesign & Polish | Mobile/Tablet Builder Ergonomics & Responsive QA | 0 / 4 | **Planned** | Mobile/tablet Edit/Preview toggle, modal/toolbar wrapping at `375px`/`768px`/`1280px`, responsive verification & QA |
| **[Sprint 21](#sprint-21--wcag-22-aa-accessibility-audit--remediation-planned)** | QA, A11y & Performance | WCAG 2.2 AA Accessibility Audit & Remediation | 0 / 5 | **Planned** | `axe-core` audit, contrast/focus fixes, keyboard nav & modal focus traps, landmarks/ARIA, zero critical/serious re-check |
| **[Sprint 22](#sprint-22--playwright-e2e-critical-journey-suite-planned)** | QA, A11y & Performance | Playwright E2E Critical Journey Suite | 0 / 4 | **Planned** | Playwright setup & isolated fixtures + E2E Journeys 1 (Guest->Cloud), 2 (Profile/PDF/AI), and 3 (Admin Portal) |
| **[Sprint 23](#sprint-23--bundle-splitting-db-index--puppeteer-performance-tuning-planned)** | QA, A11y & Performance | Bundle Splitting, DB Index & Puppeteer Performance Tuning | 0 / 5 | **Planned** | `React.lazy` route splitting, `LiveA4Preview` debounce/memo, MongoDB `explain()` index checks, Puppeteer benchmark & QA |
| **[Sprint 24](#sprint-24--owasp-security-hardening-dependency-audit--env-validation-planned)** | Security & Go-Live | OWASP Security Hardening, Dependency Audit & Startup Env Validation | 0 / 6 | **Planned** | OWASP Top 10 audit, sanitizer/upload/SSRF review, `npm audit`, secret scan, Helmet/CSP tuning, Zod startup `env.ts` |
| **[Sprint 25](#sprint-25--github-actions-ci-docker-runbook--production-go-live-planned)** | Security & Go-Live | GitHub Actions CI, Docker, Runbook & Production Go-Live | 0 / 6 | **Planned** | `.github/workflows/ci.yml`, Dockerfiles & Compose, cold-start test, deployment runbook, staging smoke & `v1.0.0` launch |

---

## 4. Sprint-by-Sprint Task Breakdown

---

### Sprint 0 — Monorepo, Zod Contracts & Shared Renderer `[DONE]`

> **Commit:** `41b6ba1` | **Progress:** `12 / 12 tasks done`  
> **Sprint Goal:** Establish strict typed npm workspaces, shared Zod contracts, deterministic sanitized HTML/CSS CV rendering, and the hardened Express API foundation.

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

> **Commit:** `c3fbdc3` | **Progress:** `13 / 13 tasks done`  
> **Sprint Goal:** Deliver reusable Studio UI primitives, a local multi-draft Dashboard, and a full 9-section split-pane CV Builder with real-time A4 preview.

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

> **Commits:** `0fa9b46`, `e3aee9f` | **Progress:** `23 / 23 tasks done`  
> **Sprint Goal:** Connect MongoDB persistence, ship secure httpOnly JWT authentication, expose CV & Template APIs, integrate cloud autosave, and harden all sync race conditions.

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

> **Release Phase:** Admin Portal & Templates (1 of 5) | **Progress:** `6 / 6 tasks done`  
> **Sprint Goal:** Author curated ATS-friendly starter templates with an idempotent `seed:templates` script and expose the role-protected Admin KPI stats API (`GET /api/v1/admin/stats`).  
> **Sprint Gate (After 6 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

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

> **Release Phase:** Admin Portal & Templates (2 of 5) | **Progress:** `6 / 6 tasks done`  
> **Sprint Goal:** Ship the role-guarded `/admin` portal shell, the Admin KPI Dashboard (`/admin`), and the core Admin Template Studio (`/admin/templates`) with live sanitized side-by-side preview.  
> **Sprint Gate (After 6 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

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

> **Release Phase:** Admin Portal & Templates (3 of 5) | **Progress:** `6 / 6 tasks done`  
> **Sprint Goal:** Add `User.isSuspended` schema + live auth lockout enforcement and build the core `/api/v1/admin/users` directory, role/plan governance, suspension, and session-revocation endpoints.  
> **Schema Change Approval:** Adds `isSuspended: boolean` (`default: false`, indexed) to `server/src/models/User.ts`.  
> **Sprint Gate (After 6 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Account Suspension Schema & Auth Enforcement
- [x] **S5-T01** `[DB]` Add `isSuspended: { type: Boolean, default: false, index: true }` to `server/src/models/User.ts` and expose `isSuspended` in safe user DTOs.
- [x] **S5-T02** `[Security]` Enforce `isSuspended` checks in `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, and `requireAuth` (returning `403 Account Suspended`).

#### Admin User Directory, Role/Plan & Session Control APIs
- [x] **S5-T03** `[Shared]` Define Zod schemas for admin user list query (`search`, `role`, `plan`, `status`, `page`, `limit`), user summary DTO (with `cvCount` & current-month `UsageQuota`), and `PATCH /api/v1/admin/users/:id` payload.
- [x] **S5-T04** `[Backend]` Implement paginated `GET /api/v1/admin/users` aggregation joining `cvCount` and current-month `UsageQuota` counts (strictly projecting out `passwordHash`).
- [x] **S5-T05** `[Backend]` Implement `PATCH /api/v1/admin/users/:id` for updating `role` (`user`/`admin`) and `plan` (`free`/`pro`) with server-side **self-demotion** and **last-admin lockout** protection (`400 Bad Request`).
- [x] **S5-T06** `[Backend]` Implement `POST /api/v1/admin/users/:id/suspend` (toggle `isSuspended` + increment `tokenVersion` on suspend; block self-suspend & last-admin suspend) and `POST /api/v1/admin/users/:id/revoke-sessions` (`tokenVersion++`).

---

### Sprint 6 — Admin Quota Reset, Cascade Delete, Backend Tests & `/admin/users` UI `[IN PROGRESS]`

> **Release Phase:** Admin Portal & Templates (4 of 5) | **Progress:** `3 / 6 tasks done`  
> **Sprint Goal:** Complete remaining Admin Users backend endpoints (quota reset, cascade delete), lock backend admin integration tests, and deliver the full `/admin/users` management UI and safety modals.  
> **Sprint Gate (After 6 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Destructive Admin User Endpoints & Backend Tests
- [x] **S6-T01** `[Backend]` Implement `POST /api/v1/admin/users/:id/reset-quota` resetting current-month `pdfExportCount`, `aiSummaryCount`, and `aiBulletsCount` to `0`.
- [x] **S6-T02** `[Backend]` Implement `DELETE /api/v1/admin/users/:id` cascading deletion of `User`, owned `Cv` docs, and `UsageQuota` records while strictly blocking self-delete and last-admin deletion.
- [x] **S6-T03** `[Test]` Add backend integration tests for `/api/v1/admin/stats`, `/api/v1/admin/users` CRUD/safety guards (self-demotion, last-admin, self-delete, suspended login/refresh block, quota reset), and seed script idempotency.

#### Admin User Directory UI (`/admin/users`)
- [ ] **S6-T04** `[Frontend]` Build `AdminUsersPage` (`/admin/users`) with search bar, role/plan/status filters, paginated directory table, and user detail/metrics display.
- [ ] **S6-T05** `[Frontend]` Add role and plan change controls with clear confirmation feedback and disabled self-demotion guard in UI.
- [ ] **S6-T06** `[Frontend]` Wire Suspend/Unsuspend, Revoke Sessions, Reset Monthly Quota, and typed-confirmation Delete User modals inside `AdminUsersPage`.

---

### Sprint 7 — Template Studio Safety, Upgraded `TemplatePicker` & Admin QA `[IN PROGRESS]`

> **Release Phase:** Admin Portal & Templates (5 of 5) | **Progress:** `1 / 6 tasks done`  
> **Sprint Goal:** Add Template Studio delete/unsaved safety guards, upgrade the Builder's visual `TemplatePicker` with category filters & graceful fallbacks, add frontend unit tests, and complete the Admin Portal verification gate.  
> **Sprint Gate (After 6 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Template Studio Safety & Upgraded Builder `TemplatePicker`
- [x] **S7-T01** `[Frontend]` Add safe delete confirmation modal and unsaved-changes warning in Template Studio.
- [ ] **S7-T02** `[Frontend]` Upgrade `TemplatePicker` cards with scaled live/thumbnail visual previews, category filter tabs (`All`, `ATS`, `Modern`, `Tech`, `Executive`), and tier/category badges.
- [ ] **S7-T03** `[Frontend]` Highlight active template selection cleanly and sync `defaultDesign` preview hints without clobbering user content.
- [ ] **S7-T04** `[Frontend]` Add graceful skeleton loading, empty-catalog state, and API error fallback with retry so Builder never crashes if templates fail to load.

#### Frontend Tests & Admin Portal Verification Gate
- [ ] **S7-T05** `[Test]` Add frontend unit/component tests for `AdminRouteGuard`, `AdminDashboardPage`, `AdminUsersPage`, and `TemplatePicker` fallback states.
- [ ] **S7-T06** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 3 to `dev`.

---

### Sprint 8 — Validated Avatar Upload API `[PLANNED]`

> **Release Phase:** Profile & Media Pipeline (1 of 4) | **Progress:** `0 / 5 tasks done`  
> **Sprint Goal:** Build a hardened, magic-byte-validated avatar upload endpoint (`POST /api/v1/uploads/avatar`) with strict size limits, UUID filenames, safe static headers, and upload rate limiting.  
> **Sprint Gate (After 5 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Validated Avatar Upload API (`POST /api/v1/uploads/avatar`)
- [ ] **S8-T01** `[Shared]` Define Zod schemas and constants for avatar upload constraints (allowed formats: JPEG/PNG/WebP, max size: `2 MB`, response DTO `{ avatarUrl, filename }`).
- [ ] **S8-T02** `[Backend]` Configure `multer` memory storage with strict `2 MB` size limit and single-file field enforcement.
- [ ] **S8-T03** `[Security]` Implement magic-byte file signature inspector rejecting spoofed MIME types, SVGs, HTML, and executables before touching disk.
- [ ] **S8-T04** `[Backend]` Implement `POST /api/v1/uploads/avatar` writing validated images to `UPLOAD_DIR` under non-guessable UUID filenames and serving them with safe headers (`X-Content-Type-Options: nosniff`, non-executable content types).
- [ ] **S8-T05** `[Backend]` Add upload-specific rate limiting and clean `400` / `413` error mapping.

---

### Sprint 9 — Avatar Ownership Safety, Orphan Cleanup & Upload UX `[PLANNED]`

> **Release Phase:** Profile & Media Pipeline (2 of 4) | **Progress:** `0 / 6 tasks done`  
> **Sprint Goal:** Enforce strict path-traversal protection, ownership-verified avatar deletion, automatic orphan cleanup, and reusable `AvatarUploadControl` UX in Builder and `/profile`.  
> **Sprint Gate (After 6 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Ownership Enforcement, Path-Traversal Safety & Orphan Cleanup
- [ ] **S9-T01** `[Security]` Implement strict filename allowlist regex (UUID + whitelisted extension) and resolved-path containment check inside `UPLOAD_DIR` to eliminate path-traversal (`../`) risks.
- [ ] **S9-T02** `[Backend]` Implement `DELETE /api/v1/uploads/avatar/:filename` verifying authenticated ownership against `User.avatarUrl` / user-owned `Cv.content.personal.photoUrl` before deleting from disk.
- [ ] **S9-T03** `[Backend]` Clean up previous avatar file automatically on photo replacement and integrate avatar cleanup into both Admin user delete and User self-delete flows.

#### Builder & Profile Photo Upload UX
- [ ] **S9-T04** `[Frontend]` Build reusable `AvatarUploadControl` component (drag/drop or file picker, client-side size/type pre-check, upload progress, preview thumbnail, remove action).
- [ ] **S9-T05** `[Frontend]` Integrate `AvatarUploadControl` into `PersonalSectionForm` (syncing `personal.photoUrl`) and verify clean rendering inside `LiveA4Preview` and `@nexcv/shared` `renderCvHtml`.
- [ ] **S9-T06** `[Frontend]` Integrate `AvatarUploadControl` into `/profile` (updating `User.avatarUrl` and header avatar chip).

---

### Sprint 10 — User Profile API, Password Rotation & Auth Guard `[PLANNED]`

> **Release Phase:** Profile & Media Pipeline (3 of 4) | **Progress:** `0 / 5 tasks done`  
> **Sprint Goal:** Deliver `/api/v1/users/me` profile + quota endpoints, password rotation with `tokenVersion` bump, `logout-all`, password-confirmed self-delete cascade, and the frontend `AuthRouteGuard`.  
> **Sprint Gate (After 5 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Profile & Account Security Backend + Route Guard
- [ ] **S10-T01** `[Shared]` Define Zod schemas for `updateProfileSchema` (`name`, `avatarUrl`), `changePasswordSchema` (`currentPassword`, `newPassword`), `deleteAccountSchema` (`password`), and `UserProfileWithQuotaResponse`.
- [ ] **S10-T02** `[Backend]` Implement `GET /api/v1/users/me` (profile + current-month `UsageQuota` counters & plan limits) and `PATCH /api/v1/users/me` (update display name / avatar).
- [ ] **S10-T03** `[Backend]` Implement `PATCH /api/v1/users/me/password` (verify current password via `bcryptjs`, update hash, increment `tokenVersion`, reissue fresh httpOnly cookies for current session).
- [ ] **S10-T04** `[Backend]` Implement `POST /api/v1/auth/logout-all` (increment `tokenVersion`, clear cookies) and `DELETE /api/v1/users/me` (verify current password, cascade delete `User` + `Cv` + `UsageQuota` + uploaded avatar files, clear cookies).
- [ ] **S10-T05** `[Frontend]` Add `AuthRouteGuard` and `/profile` route to `router.tsx` + profile navigation link in `StudioHeader`.

---

### Sprint 11 — User Profile Page UI, Tests & Profile QA `[PLANNED]`

> **Release Phase:** Profile & Media Pipeline (4 of 4) | **Progress:** `0 / 5 tasks done`  
> **Sprint Goal:** Build the complete `/profile` UI (details, monthly quota meters, password change, sign-out-all, delete account), add backend/frontend security tests, and pass the Profile & Media QA gate.  
> **Sprint Gate (After 5 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Profile Page UI & Verification Gate
- [ ] **S11-T01** `[Frontend]` Build `ProfilePage` sections: Profile Details & Avatar card, Plan & Monthly Usage Quota meter card (`pdfExportCount`, `aiSummaryCount`, `aiBulletsCount`).
- [ ] **S11-T02** `[Frontend]` Build Account Security & Danger Zone sections: Change Password form, **Sign Out All Devices** action (purging query/builder state), and password-confirmed **Delete Account** modal.
- [ ] **S11-T03** `[Test]` Add backend security & integration tests for magic-byte spoof rejection, oversized file rejection, path-traversal blocking, cross-user delete rejection, password rotation (`tokenVersion++`), `logout-all`, and self-delete cascade.
- [ ] **S11-T04** `[Test]` Add frontend tests for `ProfilePage`, `AuthRouteGuard`, and `AvatarUploadControl` states.
- [ ] **S11-T05** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 4 to `dev`.

---

### Sprint 12 — Puppeteer A4 PDF Export Engine `[PLANNED]`

> **Release Phase:** Core Export Engine (1 of 3) | **Progress:** `0 / 4 tasks done`  
> **Sprint Goal:** Build the Puppeteer A4 PDF renderer matching `@nexcv/shared` `renderCvHtml` with safe local photo inlining, ownership-enforced export endpoint, and proper PDF streaming headers.  
> **Sprint Gate (After 4 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Puppeteer A4 PDF Export Engine
- [ ] **S12-T01** `[Backend]` Build `pdfRenderService` using Puppeteer headless Chromium rendering `@nexcv/shared` `renderCvHtml` with exact A4 dimensions, print margins, background graphics, and embedded fonts.
- [ ] **S12-T02** `[Backend]` Safely inline/resolve local `UPLOAD_DIR` profile photos for PDF rendering without exposing arbitrary host filesystem paths.
- [ ] **S12-T03** `[Backend]` Implement `POST /api/v1/cvs/:id/export/pdf` enforcing `requireAuth` and strict `userId` ownership check on the target CV.
- [ ] **S12-T04** `[Backend]` Stream generated PDF buffer with sanitized `Content-Disposition: attachment; filename="<slug>.pdf"` and `Content-Type: application/pdf` headers.

---

### Sprint 13 — Browser SSRF/Resource Safety & Atomic PDF Quotas `[PLANNED]`

> **Release Phase:** Core Export Engine (2 of 3) | **Progress:** `0 / 6 tasks done`  
> **Sprint Goal:** Harden Puppeteer against SSRF, runaway memory, and hanging pages, and enforce atomic monthly `pdfExportCount` quotas per plan with failure rollback and `429` responses.  
> **Sprint Gate (After 6 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Browser Resource Safety, SSRF Blocking & Timeouts
- [ ] **S13-T01** `[Security]` Enable Puppeteer request interception blocking all external/outbound network URLs (`http://`, `https://`, `file://` outside approved asset loader) to prevent SSRF.
- [ ] **S13-T02** `[Backend]` Enforce strict page render/navigation timeouts, bounded concurrency semaphore, and guaranteed `page.close()` cleanup inside `try/finally`.
- [ ] **S13-T03** `[Backend]` Register graceful Chromium shutdown hooks on server `SIGINT`/`SIGTERM`.

#### Atomic Monthly PDF Quota Enforcement
- [ ] **S13-T04** `[Shared]` Define plan-based monthly quota configuration (`free` vs `pro` limits for PDF, AI summary, AI bullets) and quota metadata response headers/DTOs.
- [ ] **S13-T05** `[Backend]` Implement atomic conditional MongoDB increment (`findOneAndUpdate`) on `UsageQuota.pdfExportCount` for `{ userId, monthKey }` with rollback/refund if PDF rendering fails.
- [ ] **S13-T06** `[Backend]` Return `429 Too Many Requests` with remaining/reset metadata when monthly limit is reached.

---

### Sprint 14 — Builder PDF Export UX, Tests & PDF QA `[PLANNED]`

> **Release Phase:** Core Export Engine (3 of 3) | **Progress:** `0 / 5 tasks done`  
> **Sprint Goal:** Wire real binary PDF downloads, quota indicators, and error recovery into `BuilderToolbar`, add backend PDF/SSRF/quota tests, and pass the PDF Export QA gate.  
> **Sprint Gate (After 5 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Builder PDF Export Streaming & Quota UX + Verification Gate
- [ ] **S14-T01** `[Frontend]` Replace the placeholder PDF modal in `BuilderToolbar` with real binary PDF download trigger, filename handling, and progress spinner.
- [ ] **S14-T02** `[Frontend]` Display remaining monthly PDF export quota badge (and guest sign-in prompt if unauthenticated).
- [ ] **S14-T03** `[Frontend]` Surface actionable error banners for `429` quota exhaustion, network failure, or render timeout.
- [ ] **S14-T04** `[Test]` Add backend tests covering ownership (IDOR), SSRF request blocking, atomic quota increment/limit `429`, failure rollback, and non-empty valid `%PDF-` output.
- [ ] **S14-T05** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 5 to `dev`.

---

### Sprint 15 — Server-Side Gemini AI Service & Endpoints `[PLANNED]`

> **Release Phase:** AI Capabilities (1 of 3) | **Progress:** `0 / 4 tasks done`  
> **Sprint Goal:** Define strict AI Zod contracts, build the server-only `geminiAiService`, and expose `POST /api/v1/ai/summary` and `POST /api/v1/ai/bullets`.  
> **Sprint Gate (After 4 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Server-Side Gemini AI Service & Endpoints
- [ ] **S15-T01** `[Shared]` Define Zod request/response schemas for `aiSummarySchema` and `aiBulletsSchema` (strict character/item caps, target role/tone options, structured output).
- [ ] **S15-T02** `[Backend]` Implement `geminiAiService` consuming server-only `GEMINI_API_KEY` with timeout handling and structured response parsing (graceful `503` if key missing/upstream down).
- [ ] **S15-T03** `[Backend]` Implement `POST /api/v1/ai/summary` returning tailored ATS-friendly professional summary options.
- [ ] **S15-T04** `[Backend]` Implement `POST /api/v1/ai/bullets` rewriting rough work-experience bullets into measurable achievement statements.

---

### Sprint 16 — AI Prompt Safety, Rate Limiting & Atomic AI Quotas `[PLANNED]`

> **Release Phase:** AI Capabilities (2 of 3) | **Progress:** `0 / 4 tasks done`  
> **Sprint Goal:** Harden AI endpoints against prompt injection and abuse with strict prompt boundaries, AI-specific rate limits, and atomic monthly AI quota accounting with failure rollback.  
> **Sprint Gate (After 4 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Prompt Safety, Rate Limiting & Atomic AI Quotas
- [ ] **S16-T01** `[Security]` Add strict system/user prompt boundaries and input sanitization to mitigate prompt-injection payloads.
- [ ] **S16-T02** `[Security]` Add AI-specific Express rate limiter on `/api/v1/ai/*` routes.
- [ ] **S16-T03** `[Backend]` Enforce atomic monthly `UsageQuota.aiSummaryCount` and `UsageQuota.aiBulletsCount` increments per plan (`free`/`pro`) with rollback on upstream Gemini failure.
- [ ] **S16-T04** `[Backend]` Return remaining AI quota counts alongside generated suggestions (and `429` on limit exceeded).

---

### Sprint 17 — Inline AI Preview-Before-Apply UX, Tests & AI QA `[PLANNED]`

> **Release Phase:** AI Capabilities (3 of 3) | **Progress:** `0 / 6 tasks done`  
> **Sprint Goal:** Deliver non-destructive inline AI suggestion diffs inside Summary and Experience forms with guest/`429` states, full mocked AI tests, and the AI QA review gate.  
> **Sprint Gate (After 6 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Inline AI Preview-Before-Apply UX & Verification Gate
- [ ] **S17-T01** `[Frontend]` Build reusable `AiSuggestionDiffPanel` component showing original vs AI-suggested text with explicit **Apply**, **Regenerate**, and **Discard** buttons.
- [ ] **S17-T02** `[Frontend]` Integrate inline AI Summary trigger inside `SummarySectionForm` with loading state and remaining quota indicator.
- [ ] **S17-T03** `[Frontend]` Integrate inline AI Bullet Enhancer per experience item inside `ExperienceSectionForm` (ensuring **Discard** leaves original bullets untouched).
- [ ] **S17-T04** `[Frontend]` Display clear guest login prompt and `429` quota-exhausted messaging in AI panels.
- [ ] **S17-T05** `[Test]` Add backend unit/integration tests (mocked Gemini SDK) for Zod caps, prompt-boundary construction, atomic quota enforcement, rollback on error, and `429` responses; add frontend tests for Apply/Discard behavior.
- [ ] **S17-T06** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 6 to `dev`.

---

### Sprint 18 — Consumer Landing Page Redesign `[PLANNED]`

> **Release Phase:** UI/UX Redesign & Polish (1 of 3) | **Progress:** `0 / 4 tasks done`  
> **Sprint Goal:** Replace the developer diagnostic home screen with a conversion-ready consumer landing page featuring a live A4 preview hero, dynamic seeded template showcase, and workflow highlights.  
> **Sprint Gate (After 4 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Consumer Landing Page Redesign (`/`)
- [ ] **S18-T01** `[Frontend]` Remove developer diagnostics (`HealthStatusCard`, design token swatches, dummy studio settings) from the public `StudioHomePage` landing experience.
- [ ] **S18-T02** `[Frontend]` Build consumer Hero section with clear value proposition, primary CTA (`Start Building Free` -> `/builder`) and secondary CTA (`Sign In` / `My Dashboard`), plus interactive live A4 CV preview visual.
- [ ] **S18-T03** `[Frontend]` Build dynamic Template Showcase section fetching real seeded templates from `GET /api/v1/templates` with one-click "Use this template" launch into Builder.
- [ ] **S18-T04** `[Frontend]` Build 3-step workflow & key capabilities showcase (ATS Exact-Parity PDF, Dynamic Templates, AI Assist, Privacy-First Guest Mode) and clean footer.

---

### Sprint 19 — Production Header, Mobile Drawer, Auth & Dashboard Polish `[PLANNED]`

> **Release Phase:** UI/UX Redesign & Polish (2 of 3) | **Progress:** `0 / 5 tasks done`  
> **Sprint Goal:** Clean up `StudioHeader` for production roles with a responsive mobile drawer and polish visual hierarchy across Login, Register, and Dashboard screens.  
> **Sprint Gate (After 5 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Production Header, Navigation & Auth/Dashboard Polish
- [ ] **S19-T01** `[Frontend]` Hide internal `API 22ms` latency badge behind `import.meta.env.DEV` (or admin-only diagnostics) so end users see a clean production navbar.
- [ ] **S19-T02** `[Frontend]` Refine `StudioHeader` navigation links by auth role: Guest (`Templates`, `Builder`, `Log In`, `Get Started`), User (`Dashboard`, `Builder`, User Avatar menu -> `/profile`, `Logout`), Admin (+ `Admin Portal`).
- [ ] **S19-T03** `[Frontend]` Implement responsive mobile drawer/menu for `StudioHeader` with clean focus and escape-key dismissal.
- [ ] **S19-T04** `[Frontend]` Polish `LoginPage` and `RegisterPage` visual hierarchy, inline validation copy, and suspended-account error states.
- [ ] **S19-T05** `[Frontend]` Polish `DashboardPage` cards, skeleton loaders, empty states, and search/action ergonomics.

---

### Sprint 20 — Mobile/Tablet Builder Ergonomics & Responsive QA `[PLANNED]`

> **Release Phase:** UI/UX Redesign & Polish (3 of 3) | **Progress:** `0 / 4 tasks done`  
> **Sprint Goal:** Perfect mobile/tablet Builder ergonomics with an Edit/Preview segmented toggle, eliminate overflow across breakpoints, and pass visual/responsive QA.  
> **Sprint Gate (After 4 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Mobile/Tablet Builder Polish & Responsive Verification Gate
- [ ] **S20-T01** `[Frontend]` Add smooth mobile/tablet **Edit / Preview** segmented toggle in `BuilderPage` with zero horizontal overflow and responsive scaled A4 preview.
- [ ] **S20-T02** `[Frontend]` Polish modal layouts, toolbar overflow wrapping, and toast/sync status banners across narrow viewports (`375px`, `768px`, `1280px`).
- [ ] **S20-T03** `[QA]` Perform visual & responsive verification across desktop, tablet, and mobile viewports (Landing, Auth, Dashboard, Builder, Profile, Admin).
- [ ] **S20-T04** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 7 to `dev`.

---

### Sprint 21 — WCAG 2.2 AA Accessibility Audit & Remediation `[PLANNED]`

> **Release Phase:** QA, A11y & Performance (1 of 3) | **Progress:** `0 / 5 tasks done`  
> **Sprint Goal:** Audit every application route with `axe-core`, remediate contrast, keyboard/focus trapping, and ARIA semantics, and verify zero critical or serious WCAG 2.2 AA violations.  
> **Sprint Gate (After 5 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### WCAG 2.2 AA Accessibility Audit & Remediation
- [ ] **S21-T01** `[QA]` Run automated accessibility audit (`axe-core` / Playwright) across Landing, Auth, Dashboard, Builder, Profile, and Admin routes.
- [ ] **S21-T02** `[Frontend]` Remediate color contrast ratios (≥ 4.5:1 normal text, ≥ 3:1 large text/UI controls) and visible focus rings across light/accent components.
- [ ] **S21-T03** `[Frontend]` Enforce full keyboard navigation, logical tab order, modal focus trapping, and focus restoration on modal close.
- [ ] **S21-T04** `[Frontend]` Add semantic landmarks (`<main>`, `<nav>`, `<header>`), accessible button/icon `aria-label`s, and `aria-describedby` / `aria-live` announcements for form errors and autosave status.
- [ ] **S21-T05** `[QA]` Re-run WCAG 2.2 AA verification confirming zero critical or serious violations.

---

### Sprint 22 — Playwright E2E Critical Journey Suite `[PLANNED]`

> **Release Phase:** QA, A11y & Performance (2 of 3) | **Progress:** `0 / 4 tasks done`  
> **Sprint Goal:** Configure reproducible Playwright E2E testing and automate end-to-end coverage across Guest/Cloud Sync, Profile/PDF/AI, and Admin Portal journeys.  
> **Sprint Gate (After 4 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Playwright E2E Critical Journey Suite
- [ ] **S22-T01** `[Test]` Configure Playwright test runner, isolated test database seeding, and reproducible fixtures.
- [ ] **S22-T02** `[Test]` Write E2E Journey 1: Guest draft creation -> 9-section edit -> reload persistence -> Register/Login -> cloud CV creation & autosave sync.
- [ ] **S22-T03** `[Test]` Write E2E Journey 2: Template switch -> Profile update & photo upload -> PDF export download -> AI Summary/Bullet assist (mocked upstream in CI).
- [ ] **S22-T04** `[Test]` Write E2E Journey 3: Admin login -> `/admin` KPIs -> `/admin/templates` create/toggle -> `/admin/users` plan/suspend guard checks.

---

### Sprint 23 — Bundle Splitting, DB Index & Puppeteer Performance Tuning `[PLANNED]`

> **Release Phase:** QA, A11y & Performance (3 of 3) | **Progress:** `0 / 5 tasks done`  
> **Sprint Goal:** Optimize Vite bundle splitting, eliminate preview typing lag, verify MongoDB compound index plans, benchmark Puppeteer concurrency, and pass full QA + E2E review.  
> **Sprint Gate (After 5 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + Playwright E2E + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Frontend Bundle, DB Index & Puppeteer Performance Tuning + QA Gate
- [ ] **S23-T01** `[Frontend]` Audit Vite production bundle and apply `React.lazy` + `Suspense` route-level code splitting for Admin routes (`/admin/*`), `/profile`, and heavy Builder panels.
- [ ] **S23-T02** `[Frontend]` Debounce/memoize `LiveA4Preview` rendering to eliminate typing lag on large CVs.
- [ ] **S23-T03** `[DB]` Verify MongoDB query plans (`explain()`) confirm index usage on `User`, `Cv`, `Template`, and `UsageQuota` compound indexes (zero hot-path collection scans).
- [ ] **S23-T04** `[Backend]` Benchmark Puppeteer memory footprint and PDF render latency under concurrent requests and tune pool/concurrency limits.
- [ ] **S23-T05** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, Playwright E2E suite, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 8 to `dev`.

---

### Sprint 24 — OWASP Security Hardening, Dependency Audit & Env Validation `[PLANNED]`

> **Release Phase:** Security & Go-Live (1 of 2) | **Progress:** `0 / 6 tasks done`  
> **Sprint Goal:** Complete full OWASP Top 10, sanitizer/SSRF/upload, dependency, and secret-leak audits, tune production Helmet/CSP/rate limits, and enforce fail-fast Zod startup environment validation.  
> **Sprint Gate (After 6 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev`.

#### Final OWASP Security Hardening, Dependency Audit & Startup Env Validation
- [ ] **S24-T01** `[Security]` Conduct full OWASP Top 10 review across all Express routes: IDOR scoping, auth/role guards, CSRF/cookie flags (`httpOnly`, `sameSite`, `secure`), and strict CORS origin allowlist.
- [ ] **S24-T02** `[Security]` Audit `sanitizeHtml.ts`, template HTML/CSS rendering, upload magic-byte/path-traversal guards, and Puppeteer SSRF isolation.
- [ ] **S24-T03** `[Security]` Run `npm audit` across all workspaces and remediate high/critical dependency vulnerabilities.
- [ ] **S24-T04** `[Security]` Scan Git history and client build artifacts (`client/dist`) to confirm zero leaked secrets, `.env` files, or `GEMINI_API_KEY` references.
- [ ] **S24-T05** `[Security]` Tune Helmet CSP headers, trust-proxy settings, and global/endpoint rate limits for production traffic.
- [ ] **S24-T06** `[Backend]` Implement strict Zod startup environment validation (`server/src/config/env.ts`) failing fast with clear diagnostics if required production variables are missing or weak.

---

### Sprint 25 — GitHub Actions CI, Docker, Runbook & Production Go-Live `[PLANNED]`

> **Release Phase:** Security & Go-Live (2 of 2) | **Progress:** `0 / 6 tasks done`  
> **Sprint Goal:** Automate CI checks and multi-stage Docker builds, verify container cold-start + template seeding, document the operations runbook, pass staging smoke tests, and release `v1.0.0` to `main`.  
> **Sprint Gate (After 6 Tasks):** `npm run typecheck` + `npm run lint` + `npm test` + `npm run build` -> Independent P0/P1 Review -> Commit & Push `dev` -> Approved PR `dev -> main`.

#### GitHub Actions CI, Docker, Runbook & Production Go-Live
- [ ] **S25-T01** `[DevOps]` Add GitHub Actions CI workflow (`.github/workflows/ci.yml`) running `npm ci`, `typecheck`, `lint`, `test`, and `build` on all PRs to `dev` and `main`.
- [ ] **S25-T02** `[DevOps]` Create multi-stage production `Dockerfile`s (`server` with Chromium/Puppeteer deps, `client` static/nginx build) and `docker-compose.yml` + `.env.example` documentation.
- [ ] **S25-T03** `[DevOps]` Verify clean cold-start container boot, healthcheck (`/api/v1/health`), and template seeding inside Docker.
- [ ] **S25-T04** `[DevOps]` Document deployment, MongoDB backup/restore, env rotation, and rollback runbook (`docs/deployment-runbook.md`).
- [ ] **S25-T05** `[QA]` Execute full staging smoke checklist (Auth, Autosave, Templates, Profile/Uploads, PDF Export, AI Assist, Admin Portal).
- [ ] **S25-T06** `[DevOps]` Complete final release review, merge `dev` -> `main` via approved PR, tag `v1.0.0`, and verify live production health.

---

## 5. Key Risks & Mitigations

| Risk | Severity | Mitigation |
| :--- | :--- | :--- |
| **Client/Server Sync Races & Data Loss** | High | Per-draft serialized queue (`builderSyncQueue`), `userId`-scoped flush guards, TanStack Query cache sync, and explicit retry UX (Sprint 2 Hardening). |
| **Cross-Account / LocalStorage Data Leakage** | High | Server-backed drafts are excluded from `localStorage` (`persistence.ts`), `useAuth` resets store & query cache on user change, and `server` enforces strict `userId` ownership on every CV query. |
| **Untrusted HTML/CSS Injection in Templates** | High | Strict sanitization in `shared/src/renderer/sanitizeHtml.ts`, admin-only template mutations, and Zod schema validation on all inputs (Sprints 0, 2, 3–7). |
| **Malicious File Uploads / Path Traversal (Sprints 8–11)** | High | Magic-byte MIME verification, strict 2 MB limit, UUID filenames, and blocked executable serving from `UPLOAD_DIR`. |
| **Puppeteer Memory / SSRF / Timeout Pressure (Sprints 12–14)** | Medium | Bounded browser/page lifecycle (`try/finally`), request interception blocking arbitrary outbound URLs, strict timeouts, and monthly quotas. |
| **Privilege Escalation / Admin Lockout (Sprints 5–6)** | High | Enforce `requireAuth` + `requireRole('admin')` server-side on all `/api/v1/admin/*` routes, block self-demotion/self-deletion, protect last remaining admin, and increment `tokenVersion` on account suspension. |
| **AI Cost & Abuse (Sprints 15–17)** | Medium | Server-only `GEMINI_API_KEY`, per-user monthly `UsageQuota` counters, rate limits, and input length caps via Zod. |
