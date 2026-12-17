# NexCV (`nexcv-mern`) — Agile Delivery Plan (Sprint & Task Breakdown)

> **Document Type:** Agile Product, Sprint & Task-Level Delivery Plan  
> **Repository:** `nexcv-mern` (`@nexcv/shared`, `@nexcv/server`, `@nexcv/client`)  
> **Active Branch:** `dev`  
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
Real-world delivery is broken into **10 focused, vertical sprints (Sprints 0–9)** where every sprint is decomposed into trackable engineering tasks tagged by layer (`[Shared]`, `[DB]`, `[Backend]`, `[Frontend]`, `[Security]`, `[Test]`, `[QA]`, `[DevOps]`):

1. **Architecture & Shared Contracts** (Sprint 0)
2. **Core UI Primitives & Local Builder MVP** (Sprint 1)
3. **Database Design, Auth, Core APIs & Sync Hardening** (Sprint 2)
4. **Admin Portal (Dashboard, Templates & Users), User Profile & Media Uploads** (Sprints 3–4)
5. **Document Export & AI Features** (Sprints 5–6)
6. **Consumer UI/UX Redesign & Visual Polish** (Sprint 7)
7. **Accessibility, E2E QA & Performance** (Sprint 8)
8. **Security Hardening, CI/CD & Production Go-Live** (Sprint 9)

### Sprint Execution & Review Gate
- **Branching Strategy:** Sprint work lands on `dev`; `main` stays protected and release-ready.
- **Quality Gate:** Every sprint passes automated checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`) plus an independent adversarial P0/P1 code review before sign-off.

```mermaid
flowchart LR
    B["Product Backlog"] --> SP["Sprint Planning & Contract Lock"]
    SP --> DEV["Task Execution (TDD & Scoped Commits)"]
    DEV --> VER["Automated Checks (Typecheck, Lint, Test, Build)"]
    VER --> REV["Independent Adversarial Review (P0/P1 Gate)"]
    REV -->|Findings Found| FIX["Approved Targeted Fix Pass"]
    FIX --> REV
    REV -->|PASS Verdict| DONE["Sprint Increment Done (Commit & Push dev)"]
```

### Definition of Done (DoD)
1. Code complies with strict TypeScript (`npm run typecheck` passes with zero `any` leaks).
2. `npm run lint` passes across `shared/src`, `server/src`, and `client/src`.
3. Unit, integration, and regression tests cover new behavior and failure paths (`npm test` passes).
4. Production build succeeds cleanly (`npm run build`).
5. Independent Reviewer confirms zero unresolved `P0` / `P1` issues.
6. No secrets, `.env` files, or server-only data leaked to client bundles or Git history.

---

## 3. Master Release Roadmap (Sprints 0–9)

| Sprint | Lifecycle Stage | Theme | Tasks | Status | Target Outcome |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **[Sprint 0](#sprint-0--monorepo-zod-contracts--shared-renderer-done)** | Architecture & Setup | Monorepo, Zod Contracts & Shared Renderer | 12 / 12 | **Done** (`41b6ba1`) | Typed workspaces, Zod schemas, sanitized HTML/CSS renderer, Express core & health API |
| **[Sprint 1](#sprint-1--design-system-dashboard--local-cv-builder-done)** | Core UI & Frontend MVP | Design System, Dashboard & Local CV Builder | 13 / 13 | **Done** (`c3fbdc3`) | Studio UI kit, Dashboard, 9-section split-pane Builder, live A4 preview, `localStorage` persistence |
| **[Sprint 2](#sprint-2--mongodb-models-jwt-auth-cv-apis--sync-hardening-done)** | Database, Auth & Sync | MongoDB Models, JWT Auth, CV APIs & Sync Hardening | 23 / 23 | **Done** (`0fa9b46`, `e3aee9f`) | Mongoose schemas/repos, httpOnly JWT cookies, CV/Template APIs, resilient autosave queue & 13 tests |
| **[Sprint 3](#sprint-3--admin-dashboard-starter-template-seeding-template-studio--user-management-planned)** | Content & Admin Ops | Admin Dashboard, Template Seeding, Template Studio & User Management | 0 / 30 | **Planned (Next)** | Seeded ATS templates, `/admin` KPI Dashboard, `/admin/templates` Studio, `/admin/users` Directory, upgraded `TemplatePicker` |
| **[Sprint 4](#sprint-4--user-profile-page-profile-photo-uploads--media-security-planned)** | Profile & Media Pipeline | User Profile Page, Photo Uploads & Media Security | 0 / 21 | **Planned** | Authenticated `/profile` page, password change & logout-all, magic-byte validated avatar uploads & Builder/Profile UX |
| **[Sprint 5](#sprint-5--puppeteer-a4-pdf-export--monthly-quotas-planned)** | Core Export Engine | Puppeteer A4 PDF Export & Monthly Quotas | 0 / 15 | **Planned** | Exact-parity A4 PDF download endpoint, bounded Chromium lifecycle, SSRF protection, atomic `pdfExportCount` quota & UI meter |
| **[Sprint 6](#sprint-6--gemini-ai-career-assistant--ai-quotas-planned)** | AI Capabilities | Gemini AI Writing Assistant & AI Quotas | 0 / 14 | **Planned** | Server-side Gemini summary & bullet enhancer, prompt safety, `aiSummaryCount`/`aiBulletsCount` quotas, inline diff UI |
| **[Sprint 7](#sprint-7--consumer-landing-page-redesign--full-app-uiux-polish-planned)** | UI/UX Redesign & Polish | Consumer Landing Page & Full-App Visual Polish | 0 / 13 | **Planned** | Consumer product landing page, clean production Header, Auth/Dashboard polish, mobile/tablet Builder ergonomics |
| **[Sprint 8](#sprint-8--wcag-22-aa-accessibility-e2e-suite--performance-planned)** | QA, A11y & Performance | WCAG 2.2 AA Audit, E2E Suite & Speed Tuning | 0 / 14 | **Planned** | WCAG 2.2 AA conformance fixes, Playwright E2E critical user journeys, bundle splitting & DB/Puppeteer tuning |
| **[Sprint 9](#sprint-9--security-hardening-cicd--production-go-live-planned)** | Security & Go-Live | Security Hardening, CI/CD & Production Release | 0 / 12 | **Planned** | OWASP/IDOR/XSS/CSRF final audit, Dockerfiles, GitHub Actions CI, startup env validation & `dev -> main` launch |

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
- [x] **S1-T05** `[Frontend]` Build initial `StudioHomePage` with API health connectivity check (scheduled for consumer landing redesign in Sprint 7).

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

### Sprint 3 — Admin Dashboard, Starter Template Seeding, Template Studio & User Management `[PLANNED]`

> **Progress:** `0 / 30 tasks done` | **Status:** Next Up  
> **Sprint Goal:** Populate curated dynamic ATS templates, launch the role-guarded Admin Portal (`/admin`, `/admin/templates`, `/admin/users`), ship full user/account governance with lockout safeguards, and upgrade the Builder's visual `TemplatePicker`.  
> **Schema Change Approval Required:** Adds `isSuspended: boolean` (`default: false`, indexed) to `server/src/models/User.ts`.

#### US-3.1 — Starter Template Seed Script (`npm run seed:templates`)
- [ ] **S3-T01** `[Shared/DB]` Author 4–5 clean, ATS-friendly starter templates (`Classic Minimal`, `Modern Two-Column`, `Technical Clean`, `Executive Serif`, `Compact ATS`) using sanitized HTML/CSS placeholders compatible with `renderCvHtml`.
- [ ] **S3-T02** `[Backend]` Implement idempotent `server/src/scripts/seedTemplates.ts` that validates every template via `@nexcv/shared` Zod schemas and upserts by `slug` without duplicating or corrupting active records.
- [ ] **S3-T03** `[DevOps]` Add `seed:templates` npm script to root `package.json` and `server/package.json`, and verify clean re-run idempotency.

#### US-3.2 — Admin Dashboard (`/admin`), Stats API & Shared Role Guard
- [ ] **S3-T04** `[Shared]` Define Zod response contracts for `AdminStatsResponse` (total/active/suspended users, free vs pro split, total CVs, active/inactive templates, current-month PDF/AI usage totals, recent signups).
- [ ] **S3-T05** `[Backend]` Implement `adminStatsService` MongoDB aggregation queries across `User`, `Cv`, `Template`, and `UsageQuota` (excluding sensitive fields like `passwordHash`).
- [ ] **S3-T06** `[Backend]` Expose `GET /api/v1/admin/stats` protected by `requireAuth` + `requireRole('admin')`.
- [ ] **S3-T07** `[Frontend]` Implement shared `AdminRouteGuard` (blocks guests & non-admin users with safe redirect) and `AdminLayout` navigation shell linking `/admin`, `/admin/templates`, and `/admin/users`.
- [ ] **S3-T08** `[Frontend]` Build `AdminDashboardPage` (`/admin`) displaying platform KPI cards, current-month usage breakdown, recent signups table, and quick-action links.

#### US-3.3 — Admin Template Studio (`/admin/templates`)
- [ ] **S3-T09** `[Frontend]` Build `adminTemplatesApi` client hooks (`useAdminTemplates`, `useCreateTemplate`, `useUpdateTemplate`, `useDeleteTemplate`) with TanStack Query cache invalidation.
- [ ] **S3-T10** `[Frontend]` Build `AdminTemplatesPage` list/sidebar showing all templates (active & inactive), category/tier badges, version tags, and quick `isActive` toggle.
- [ ] **S3-T11** `[Frontend]` Build Template Editor workspace (metadata form, default design token controls, HTML & CSS code editors, explicit semver bump helper).
- [ ] **S3-T12** `[Frontend]` Wire real-time side-by-side preview rendering curated sample CV data through `@nexcv/shared` `renderCvHtml` + `sanitizeHtml`.
- [ ] **S3-T13** `[Frontend]` Add safe delete confirmation modal and unsaved-changes warning in Template Studio.

#### US-3.4 — Upgraded Builder `TemplatePicker`
- [ ] **S3-T14** `[Frontend]` Upgrade `TemplatePicker` cards with scaled live/thumbnail visual previews, category filter tabs (`All`, `ATS`, `Modern`, `Tech`, `Executive`), and tier/category badges.
- [ ] **S3-T15** `[Frontend]` Highlight active template selection cleanly and sync `defaultDesign` preview hints without clobbering user content.
- [ ] **S3-T16** `[Frontend]` Add graceful skeleton loading, empty-catalog state, and API error fallback with retry so Builder never crashes if templates fail to load.

#### US-3.5 — Admin User Directory, Roles & Plans (`/admin/users`)
- [ ] **S3-T17** `[Shared]` Define Zod schemas for admin user list query (`search`, `role`, `plan`, `status`, `page`, `limit`), user summary DTO (with `cvCount` & current-month `UsageQuota`), and `PATCH /api/v1/admin/users/:id` payload.
- [ ] **S3-T18** `[Backend]` Implement paginated `GET /api/v1/admin/users` aggregation joining `cvCount` and current-month `UsageQuota` counts (strictly projecting out `passwordHash`).
- [ ] **S3-T19** `[Backend]` Implement `PATCH /api/v1/admin/users/:id` for updating `role` (`user`/`admin`) and `plan` (`free`/`pro`) with server-side **self-demotion** and **last-admin lockout** protection (`400 Bad Request`).
- [ ] **S3-T20** `[Frontend]` Build `AdminUsersPage` (`/admin/users`) with search bar, role/plan/status filters, paginated directory table, and user detail/metrics display.
- [ ] **S3-T21** `[Frontend]` Add role and plan change controls with clear confirmation feedback and disabled self-demotion guard in UI.

#### US-3.6 — Account Suspension, Session Revocation, Quota Reset & Cascade Delete
- [ ] **S3-T22** `[DB]` Add `isSuspended: { type: Boolean, default: false, index: true }` to `server/src/models/User.ts` and expose `isSuspended` in safe user DTOs.
- [ ] **S3-T23** `[Security]` Enforce `isSuspended` checks in `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, and `requireAuth` (returning `403 Account Suspended`).
- [ ] **S3-T24** `[Backend]` Implement `POST /api/v1/admin/users/:id/suspend` (toggle `isSuspended` + increment `tokenVersion` on suspend; block self-suspend & last-admin suspend) and `POST /api/v1/admin/users/:id/revoke-sessions` (`tokenVersion++`).
- [ ] **S3-T25** `[Backend]` Implement `POST /api/v1/admin/users/:id/reset-quota` resetting current-month `pdfExportCount`, `aiSummaryCount`, and `aiBulletsCount` to `0`.
- [ ] **S3-T26** `[Backend]` Implement `DELETE /api/v1/admin/users/:id` cascading deletion of `User`, owned `Cv` docs, and `UsageQuota` records while strictly blocking self-delete and last-admin deletion.
- [ ] **S3-T27** `[Frontend]` Wire Suspend/Unsuspend, Revoke Sessions, Reset Monthly Quota, and typed-confirmation Delete User modals inside `AdminUsersPage`.

#### Sprint 3 Verification & Review Gate
- [ ] **S3-T28** `[Test]` Add backend integration tests for `/api/v1/admin/stats`, `/api/v1/admin/users` CRUD/safety guards (self-demotion, last-admin, self-delete, suspended login/refresh block, quota reset), and seed script idempotency.
- [ ] **S3-T29** `[Test]` Add frontend unit/component tests for `AdminRouteGuard`, `AdminDashboardPage`, `AdminUsersPage`, and `TemplatePicker` fallback states.
- [ ] **S3-T30** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 3 to `dev`.

---

### Sprint 4 — User Profile Page, Profile Photo Uploads & Media Security `[PLANNED]`

> **Progress:** `0 / 21 tasks done`  
> **Sprint Goal:** Deliver a secure, magic-byte-validated avatar upload pipeline and a dedicated authenticated `/profile` page for personal info, quota transparency, password rotation, session revocation, and self-service account deletion.

#### US-4.1 — Validated Avatar Upload API (`POST /api/v1/uploads/avatar`)
- [ ] **S4-T01** `[Shared]` Define Zod schemas and constants for avatar upload constraints (allowed formats: JPEG/PNG/WebP, max size: `2 MB`, response DTO `{ avatarUrl, filename }`).
- [ ] **S4-T02** `[Backend]` Configure `multer` memory storage with strict `2 MB` size limit and single-file field enforcement.
- [ ] **S4-T03** `[Security]` Implement magic-byte file signature inspector rejecting spoofed MIME types, SVGs, HTML, and executables before touching disk.
- [ ] **S4-T04** `[Backend]` Implement `POST /api/v1/uploads/avatar` writing validated images to `UPLOAD_DIR` under non-guessable UUID filenames and serving them with safe headers (`X-Content-Type-Options: nosniff`, non-executable content types).
- [ ] **S4-T05** `[Backend]` Add upload-specific rate limiting and clean `400` / `413` error mapping.

#### US-4.2 — Ownership Enforcement, Path-Traversal Safety & Orphan Cleanup
- [ ] **S4-T06** `[Security]` Implement strict filename allowlist regex (UUID + whitelisted extension) and resolved-path containment check inside `UPLOAD_DIR` to eliminate path-traversal (`../`) risks.
- [ ] **S4-T07** `[Backend]` Implement `DELETE /api/v1/uploads/avatar/:filename` verifying authenticated ownership against `User.avatarUrl` / user-owned `Cv.content.personal.photoUrl` before deleting from disk.
- [ ] **S4-T08** `[Backend]` Clean up previous avatar file automatically on photo replacement and integrate avatar cleanup into both Admin user delete and User self-delete flows.

#### US-4.3 — Builder & Profile Photo Upload UX
- [ ] **S4-T09** `[Frontend]` Build reusable `AvatarUploadControl` component (drag/drop or file picker, client-side size/type pre-check, upload progress, preview thumbnail, remove action).
- [ ] **S4-T10** `[Frontend]` Integrate `AvatarUploadControl` into `PersonalSectionForm` (syncing `personal.photoUrl`) and verify clean rendering inside `LiveA4Preview` and `@nexcv/shared` `renderCvHtml`.
- [ ] **S4-T11** `[Frontend]` Integrate `AvatarUploadControl` into `/profile` (updating `User.avatarUrl` and header avatar chip).

#### US-4.4 — User Profile & Security Page (`/profile` & `/api/v1/users/me`)
- [ ] **S4-T12** `[Shared]` Define Zod schemas for `updateProfileSchema` (`name`, `avatarUrl`), `changePasswordSchema` (`currentPassword`, `newPassword`), `deleteAccountSchema` (`password`), and `UserProfileWithQuotaResponse`.
- [ ] **S4-T13** `[Backend]` Implement `GET /api/v1/users/me` (profile + current-month `UsageQuota` counters & plan limits) and `PATCH /api/v1/users/me` (update display name / avatar).
- [ ] **S4-T14** `[Backend]` Implement `PATCH /api/v1/users/me/password` (verify current password via `bcryptjs`, update hash, increment `tokenVersion`, reissue fresh httpOnly cookies for current session).
- [ ] **S4-T15** `[Backend]` Implement `POST /api/v1/auth/logout-all` (increment `tokenVersion`, clear cookies) and `DELETE /api/v1/users/me` (verify current password, cascade delete `User` + `Cv` + `UsageQuota` + uploaded avatar files, clear cookies).
- [ ] **S4-T16** `[Frontend]` Add `AuthRouteGuard` and `/profile` route to `router.tsx` + profile navigation link in `StudioHeader`.
- [ ] **S4-T17** `[Frontend]` Build `ProfilePage` sections: Profile Details & Avatar card, Plan & Monthly Usage Quota meter card (`pdfExportCount`, `aiSummaryCount`, `aiBulletsCount`).
- [ ] **S4-T18** `[Frontend]` Build Account Security & Danger Zone sections: Change Password form, **Sign Out All Devices** action (purging query/builder state), and password-confirmed **Delete Account** modal.

#### Sprint 4 Verification & Review Gate
- [ ] **S4-T19** `[Test]` Add backend security & integration tests for magic-byte spoof rejection, oversized file rejection, path-traversal blocking, cross-user delete rejection, password rotation (`tokenVersion++`), `logout-all`, and self-delete cascade.
- [ ] **S4-T20** `[Test]` Add frontend tests for `ProfilePage`, `AuthRouteGuard`, and `AvatarUploadControl` states.
- [ ] **S4-T21** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 4 to `dev`.

---

### Sprint 5 — Puppeteer A4 PDF Export & Monthly Quotas `[PLANNED]`

> **Progress:** `0 / 15 tasks done`  
> **Sprint Goal:** Deliver exact-parity, text-selectable ATS A4 PDF export via Puppeteer with strict resource/SSRF safeguards and atomic monthly quota enforcement.

#### US-5.1 — Puppeteer A4 PDF Export Engine
- [ ] **S5-T01** `[Backend]` Build `pdfRenderService` using Puppeteer headless Chromium rendering `@nexcv/shared` `renderCvHtml` with exact A4 dimensions, print margins, background graphics, and embedded fonts.
- [ ] **S5-T02** `[Backend]` Safely inline/resolve local `UPLOAD_DIR` profile photos for PDF rendering without exposing arbitrary host filesystem paths.
- [ ] **S5-T03** `[Backend]` Implement `POST /api/v1/cvs/:id/export/pdf` enforcing `requireAuth` and strict `userId` ownership check on the target CV.
- [ ] **S5-T04** `[Backend]` Stream generated PDF buffer with sanitized `Content-Disposition: attachment; filename="<slug>.pdf"` and `Content-Type: application/pdf` headers.

#### US-5.2 — Browser Resource Safety, SSRF Blocking & Timeouts
- [ ] **S5-T05** `[Security]` Enable Puppeteer request interception blocking all external/outbound network URLs (`http://`, `https://`, `file://` outside approved asset loader) to prevent SSRF.
- [ ] **S5-T06** `[Backend]` Enforce strict page render/navigation timeouts, bounded concurrency semaphore, and guaranteed `page.close()` cleanup inside `try/finally`.
- [ ] **S5-T07** `[Backend]` Register graceful Chromium shutdown hooks on server `SIGINT`/`SIGTERM`.

#### US-5.3 — Atomic Monthly PDF Quota Enforcement
- [ ] **S5-T08** `[Shared]` Define plan-based monthly quota configuration (`free` vs `pro` limits for PDF, AI summary, AI bullets) and quota metadata response headers/DTOs.
- [ ] **S5-T09** `[Backend]` Implement atomic conditional MongoDB increment (`findOneAndUpdate`) on `UsageQuota.pdfExportCount` for `{ userId, monthKey }` with rollback/refund if PDF rendering fails.
- [ ] **S5-T10** `[Backend]` Return `429 Too Many Requests` with remaining/reset metadata when monthly limit is reached.

#### US-5.4 — Builder PDF Export Streaming & Quota UX
- [ ] **S5-T11** `[Frontend]` Replace the placeholder PDF modal in `BuilderToolbar` with real binary PDF download trigger, filename handling, and progress spinner.
- [ ] **S5-T12** `[Frontend]` Display remaining monthly PDF export quota badge (and guest sign-in prompt if unauthenticated).
- [ ] **S5-T13** `[Frontend]` Surface actionable error banners for `429` quota exhaustion, network failure, or render timeout.

#### Sprint 5 Verification & Review Gate
- [ ] **S5-T14** `[Test]` Add backend tests covering ownership (IDOR), SSRF request blocking, atomic quota increment/limit `429`, failure rollback, and non-empty valid `%PDF-` output.
- [ ] **S5-T15** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 5 to `dev`.

---

### Sprint 6 — Gemini AI Career Assistant & AI Quotas `[PLANNED]`

> **Progress:** `0 / 14 tasks done`  
> **Sprint Goal:** Integrate server-side Google Gemini writing assistance for professional summaries and experience bullets with strict prompt safety, atomic quotas, and preview-before-apply UX.

#### US-6.1 — Server-Side Gemini AI Service & Endpoints
- [ ] **S6-T01** `[Shared]` Define Zod request/response schemas for `aiSummarySchema` and `aiBulletsSchema` (strict character/item caps, target role/tone options, structured output).
- [ ] **S6-T02** `[Backend]` Implement `geminiAiService` consuming server-only `GEMINI_API_KEY` with timeout handling and structured response parsing (graceful `503` if key missing/upstream down).
- [ ] **S6-T03** `[Backend]` Implement `POST /api/v1/ai/summary` returning tailored ATS-friendly professional summary options.
- [ ] **S6-T04** `[Backend]` Implement `POST /api/v1/ai/bullets` rewriting rough work-experience bullets into measurable achievement statements.

#### US-6.2 — Prompt Safety, Rate Limiting & Atomic AI Quotas
- [ ] **S6-T05** `[Security]` Add strict system/user prompt boundaries and input sanitization to mitigate prompt-injection payloads.
- [ ] **S6-T06** `[Security]` Add AI-specific Express rate limiter on `/api/v1/ai/*` routes.
- [ ] **S6-T07** `[Backend]` Enforce atomic monthly `UsageQuota.aiSummaryCount` and `UsageQuota.aiBulletsCount` increments per plan (`free`/`pro`) with rollback on upstream Gemini failure.
- [ ] **S6-T08** `[Backend]` Return remaining AI quota counts alongside generated suggestions (and `429` on limit exceeded).

#### US-6.3 — Inline AI Preview-Before-Apply UX
- [ ] **S6-T09** `[Frontend]` Build reusable `AiSuggestionDiffPanel` component showing original vs AI-suggested text with explicit **Apply**, **Regenerate**, and **Discard** buttons.
- [ ] **S6-T10** `[Frontend]` Integrate inline AI Summary trigger inside `SummarySectionForm` with loading state and remaining quota indicator.
- [ ] **S6-T11** `[Frontend]` Integrate inline AI Bullet Enhancer per experience item inside `ExperienceSectionForm` (ensuring **Discard** leaves original bullets untouched).
- [ ] **S6-T12** `[Frontend]` Display clear guest login prompt and `429` quota-exhausted messaging in AI panels.

#### Sprint 6 Verification & Review Gate
- [ ] **S6-T13** `[Test]` Add backend unit/integration tests (mocked Gemini SDK) for Zod caps, prompt-boundary construction, atomic quota enforcement, rollback on error, and `429` responses; add frontend tests for Apply/Discard behavior.
- [ ] **S6-T14** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 6 to `dev`.

---

### Sprint 7 — Consumer Landing Page Redesign & Full-App UI/UX Polish `[PLANNED]`

> **Progress:** `0 / 13 tasks done`  
> **Sprint Goal:** Replace the Phase 0/1 developer diagnostic home screen with a conversion-ready consumer landing page, declutter navigation for end users, and polish cross-device responsiveness.

#### US-7.1 — Consumer Landing Page Redesign (`/`)
- [ ] **S7-T01** `[Frontend]` Remove developer diagnostics (`HealthStatusCard`, design token swatches, dummy studio settings) from the public `StudioHomePage` landing experience.
- [ ] **S7-T02** `[Frontend]` Build consumer Hero section with clear value proposition, primary CTA (`Start Building Free` -> `/builder`) and secondary CTA (`Sign In` / `My Dashboard`), plus interactive live A4 CV preview visual.
- [ ] **S7-T03** `[Frontend]` Build dynamic Template Showcase section fetching real seeded templates from `GET /api/v1/templates` with one-click "Use this template" launch into Builder.
- [ ] **S7-T04** `[Frontend]` Build 3-step workflow & key capabilities showcase (ATS Exact-Parity PDF, Dynamic Templates, AI Assist, Privacy-First Guest Mode) and clean footer.

#### US-7.2 — Production Header & Navigation Cleanup
- [ ] **S7-T05** `[Frontend]` Hide internal `API 22ms` latency badge behind `import.meta.env.DEV` (or admin-only diagnostics) so end users see a clean production navbar.
- [ ] **S7-T06** `[Frontend]` Refine `StudioHeader` navigation links by auth role: Guest (`Templates`, `Builder`, `Log In`, `Get Started`), User (`Dashboard`, `Builder`, User Avatar menu -> `/profile`, `Logout`), Admin (+ `Admin Portal`).
- [ ] **S7-T07** `[Frontend]` Implement responsive mobile drawer/menu for `StudioHeader` with clean focus and escape-key dismissal.

#### US-7.3 — Cross-Page Visual & Mobile/Tablet Builder Polish
- [ ] **S7-T08** `[Frontend]` Polish `LoginPage` and `RegisterPage` visual hierarchy, inline validation copy, and suspended-account error states.
- [ ] **S7-T09** `[Frontend]` Polish `DashboardPage` cards, skeleton loaders, empty states, and search/action ergonomics.
- [ ] **S7-T10** `[Frontend]` Add smooth mobile/tablet **Edit / Preview** segmented toggle in `BuilderPage` with zero horizontal overflow and responsive scaled A4 preview.
- [ ] **S7-T11** `[Frontend]` Polish modal layouts, toolbar overflow wrapping, and toast/sync status banners across narrow viewports (`375px`, `768px`, `1280px`).

#### Sprint 7 Verification & Review Gate
- [ ] **S7-T12** `[QA]` Perform visual & responsive verification across desktop, tablet, and mobile viewports (Landing, Auth, Dashboard, Builder, Profile, Admin).
- [ ] **S7-T13** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 7 to `dev`.

---

### Sprint 8 — WCAG 2.2 AA Accessibility, E2E Suite & Performance `[PLANNED]`

> **Progress:** `0 / 14 tasks done`  
> **Sprint Goal:** Achieve WCAG 2.2 AA conformance across all screens, automate end-to-end critical user journeys with Playwright, and optimize frontend bundles, MongoDB queries, and PDF latency.

#### US-8.1 — WCAG 2.2 AA Accessibility Audit & Remediation
- [ ] **S8-T01** `[QA]` Run automated accessibility audit (`axe-core` / Playwright) across Landing, Auth, Dashboard, Builder, Profile, and Admin routes.
- [ ] **S8-T02** `[Frontend]` Remediate color contrast ratios (≥ 4.5:1 normal text, ≥ 3:1 large text/UI controls) and visible focus rings across light/accent components.
- [ ] **S8-T03** `[Frontend]` Enforce full keyboard navigation, logical tab order, modal focus trapping, and focus restoration on modal close.
- [ ] **S8-T04** `[Frontend]` Add semantic landmarks (`<main>`, `<nav>`, `<header>`), accessible button/icon `aria-label`s, and `aria-describedby` / `aria-live` announcements for form errors and autosave status.
- [ ] **S8-T05** `[QA]` Re-run WCAG 2.2 AA verification confirming zero critical or serious violations.

#### US-8.2 — Playwright E2E Critical Journey Suite
- [ ] **S8-T06** `[Test]` Configure Playwright test runner, isolated test database seeding, and reproducible fixtures.
- [ ] **S8-T07** `[Test]` Write E2E Journey 1: Guest draft creation -> 9-section edit -> reload persistence -> Register/Login -> cloud CV creation & autosave sync.
- [ ] **S8-T08** `[Test]` Write E2E Journey 2: Template switch -> Profile update & photo upload -> PDF export download -> AI Summary/Bullet assist (mocked upstream in CI).
- [ ] **S8-T09** `[Test]` Write E2E Journey 3: Admin login -> `/admin` KPIs -> `/admin/templates` create/toggle -> `/admin/users` plan/suspend guard checks.

#### US-8.3 — Frontend Bundle, DB Index & Puppeteer Performance Tuning
- [ ] **S8-T10** `[Frontend]` Audit Vite production bundle and apply `React.lazy` + `Suspense` route-level code splitting for Admin routes (`/admin/*`), `/profile`, and heavy Builder panels.
- [ ] **S8-T11** `[Frontend]` Debounce/memoize `LiveA4Preview` rendering to eliminate typing lag on large CVs.
- [ ] **S8-T12** `[DB]` Verify MongoDB query plans (`explain()`) confirm index usage on `User`, `Cv`, `Template`, and `UsageQuota` compound indexes (zero hot-path collection scans).
- [ ] **S8-T13** `[Backend]` Benchmark Puppeteer memory footprint and PDF render latency under concurrent requests and tune pool/concurrency limits.

#### Sprint 8 Verification & Review Gate
- [ ] **S8-T14** `[QA]` Run `npm run typecheck`, `npm run lint`, `npm test`, Playwright E2E suite, `npm run build` + Independent P0/P1 Adversarial Review before committing Sprint 8 to `dev`.

---

### Sprint 9 — Security Hardening, CI/CD & Production Go-Live `[PLANNED]`

> **Progress:** `0 / 12 tasks done`  
> **Sprint Goal:** Complete final OWASP security sign-off, automate CI/CD pipelines and container builds, enforce fail-fast production env validation, and execute a controlled `dev` -> `main` release.

#### US-9.1 — Final OWASP Security Hardening & Dependency Audit
- [ ] **S9-T01** `[Security]` Conduct full OWASP Top 10 review across all Express routes: IDOR scoping, auth/role guards, CSRF/cookie flags (`httpOnly`, `sameSite`, `secure`), and strict CORS origin allowlist.
- [ ] **S9-T02** `[Security]` Audit `sanitizeHtml.ts`, template HTML/CSS rendering, upload magic-byte/path-traversal guards, and Puppeteer SSRF isolation.
- [ ] **S9-T03** `[Security]` Run `npm audit` across all workspaces and remediate high/critical dependency vulnerabilities.
- [ ] **S9-T04** `[Security]` Scan Git history and client build artifacts (`client/dist`) to confirm zero leaked secrets, `.env` files, or `GEMINI_API_KEY` references.
- [ ] **S9-T05** `[Security]` Tune Helmet CSP headers, trust-proxy settings, and global/endpoint rate limits for production traffic.

#### US-9.2 — GitHub Actions CI, Docker & Startup Env Validation
- [ ] **S9-T06** `[Backend]` Implement strict Zod startup environment validation (`server/src/config/env.ts`) failing fast with clear diagnostics if required production variables are missing or weak.
- [ ] **S9-T07** `[DevOps]` Add GitHub Actions CI workflow (`.github/workflows/ci.yml`) running `npm ci`, `typecheck`, `lint`, `test`, and `build` on all PRs to `dev` and `main`.
- [ ] **S9-T08** `[DevOps]` Create multi-stage production `Dockerfile`s (`server` with Chromium/Puppeteer deps, `client` static/nginx build) and `docker-compose.yml` + `.env.example` documentation.
- [ ] **S9-T09** `[DevOps]` Verify clean cold-start container boot, healthcheck (`/api/v1/health`), and template seeding inside Docker.

#### US-9.3 — Staging Verification, Runbook & Production Go-Live
- [ ] **S9-T10** `[DevOps]` Document deployment, MongoDB backup/restore, env rotation, and rollback runbook (`docs/deployment-runbook.md`).
- [ ] **S9-T11** `[QA]` Execute full staging smoke checklist (Auth, Autosave, Templates, Profile/Uploads, PDF Export, AI Assist, Admin Portal).
- [ ] **S9-T12** `[DevOps]` Complete final release review, merge `dev` -> `main` via approved PR, tag `v1.0.0`, and verify live production health.

---

## 5. Key Risks & Mitigations

| Risk | Severity | Mitigation |
| :--- | :--- | :--- |
| **Client/Server Sync Races & Data Loss** | High | Per-draft serialized queue (`builderSyncQueue`), `userId`-scoped flush guards, TanStack Query cache sync, and explicit retry UX (Sprint 2 Hardening). |
| **Cross-Account / LocalStorage Data Leakage** | High | Server-backed drafts are excluded from `localStorage` (`persistence.ts`), `useAuth` resets store & query cache on user change, and `server` enforces strict `userId` ownership on every CV query. |
| **Untrusted HTML/CSS Injection in Templates** | High | Strict sanitization in `shared/src/renderer/sanitizeHtml.ts`, admin-only template mutations, and Zod schema validation on all inputs (Sprints 0, 2, 3). |
| **Malicious File Uploads / Path Traversal (Sprint 4)** | High | Magic-byte MIME verification, strict 2 MB limit, UUID filenames, and blocked executable serving from `UPLOAD_DIR`. |
| **Puppeteer Memory / SSRF / Timeout Pressure (Sprint 5)** | Medium | Bounded browser/page lifecycle (`try/finally`), request interception blocking arbitrary outbound URLs, strict timeouts, and monthly quotas. |
| **Privilege Escalation / Admin Lockout (Sprint 3)** | High | Enforce `requireAuth` + `requireRole('admin')` server-side on all `/api/v1/admin/*` routes, block self-demotion/self-deletion, protect last remaining admin, and increment `tokenVersion` on account suspension. |
| **AI Cost & Abuse (Sprint 6)** | Medium | Server-only `GEMINI_API_KEY`, per-user monthly `UsageQuota` counters, rate limits, and input length caps via Zod. |
