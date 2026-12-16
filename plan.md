# NexCV (`nexcv-mern`) — Agile Delivery Plan

> **Document Type:** Agile Product & Sprint Delivery Plan  
> **Repository:** `nexcv-mern` (`@nexcv/shared`, `@nexcv/server`, `@nexcv/client`)  
> **Active Branch:** `dev`  
> **Related Diagrams:** [docs/scope-and-diagrams.md](./docs/scope-and-diagrams.md) (In-Scope / Out-of-Scope Boundary, Architecture, Data & Sync Flows)

---

## 1. Product Vision & Target Users

**Vision:** Build a clean, minimalist, ATS-friendly AI CV Builder on a typed MERN monorepo where a single `@nexcv/shared` schema and HTML/CSS rendering engine drives both the live browser A4 preview and server-side Puppeteer PDF export, backed by dynamic versioned MongoDB templates (zero hardcoded layouts in app code).

### Core Personas
| Persona | Primary Goal | Key Flows |
| :--- | :--- | :--- |
| **Guest Job Seeker** | Try the split-pane builder immediately with zero friction | Product landing page, local draft creation, 9-section editing, live A4 preview, browser storage persistence |
| **Authenticated User** | Manage multiple tailored resumes synced securely across devices | Cookie-based JWT auth, multi-CV dashboard CRUD, debounced MongoDB autosave, profile photo upload, PDF export, AI assistance |
| **Template Admin** | Publish and version dynamic HTML/CSS templates without redeploying code | Admin template CRUD UI & API (`/api/v1/admin/templates`), schema validation, publishing status control |

---

## 2. Agile Lifecycle & Quality Gates

### Development Lifecycle Order
Real-world delivery is broken into **10 focused, vertical sprints (Sprints 0–9)** rather than cramming unrelated subsystems together. Each sprint has a single clear focus, 3–5 manageable stories, and ships a working increment:

1. **Architecture & Shared Contracts** (Sprint 0)
2. **Core UI Primitives & Local Builder MVP** (Sprint 1)
3. **Database Design, Auth, Core APIs & Sync Hardening** (Sprint 2)
4. **Template Content, Admin Studio & Media Uploads** (Sprints 3–4)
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
    SP --> DEV["Sprint Execution (TDD & Scoped Commits)"]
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

| Sprint | Lifecycle Stage | Theme | Status | Target Outcome |
| :--- | :--- | :--- | :--- | :--- |
| **Sprint 0** | Architecture & Setup | Monorepo, Zod Contracts & Shared Renderer | **Done** (`41b6ba1`) | Typed workspaces, Zod schemas, sanitized HTML/CSS renderer, Express core & health API |
| **Sprint 1** | Core UI & Frontend MVP | Design System, Dashboard & Local CV Builder | **Done** (`c3fbdc3`) | Studio UI kit, Dashboard, 9-section split-pane Builder, live A4 preview, `localStorage` persistence |
| **Sprint 2** | Database, Auth & Sync | MongoDB Models, JWT Auth, CV APIs & Sync Hardening | **Done** (`0fa9b46`, `e3aee9f`) | Mongoose schemas/repos, httpOnly JWT cookies, CV/Template APIs, resilient autosave queue & 13 tests |
| **Sprint 3** | Content & Admin Ops | Starter Template Seeding & Admin Template Studio | **Planned** | Curated ATS-friendly MongoDB template seed script, Admin CRUD UI (`/admin/templates`), rich template previews |
| **Sprint 4** | Media & File Pipeline | Profile Photo Uploads & Media Security | **Planned** | Validated avatar upload API (MIME + magic-byte + size + ownership), upload/remove UX in Builder & preview |
| **Sprint 5** | Core Export Engine | Puppeteer A4 PDF Export & Monthly Quotas | **Planned** | Exact-parity A4 PDF download endpoint, bounded Chromium lifecycle, atomic `UsageQuota.pdfExportCount` & UI meter |
| **Sprint 6** | AI Capabilities | Gemini AI Writing Assistant & AI Quotas | **Planned** | Server-side Gemini summary & bullet enhancer, prompt safety, `aiSummaryCount`/`aiBulletsCount` quotas, inline diff UI |
| **Sprint 7** | UI/UX Redesign & Polish | Consumer Landing Page & Full-App Visual Polish | **Planned** | Replace dev diagnostic Home page with product landing page, clean production Header, mobile/tablet & state polish |
| **Sprint 8** | QA, A11y & Performance | WCAG 2.2 AA Audit, E2E Suite & Speed Tuning | **Planned** | WCAG 2.2 AA conformance fixes, Playwright E2E critical user journeys, bundle splitting & DB index tuning |
| **Sprint 9** | Security & Go-Live | Security Hardening, CI/CD & Production Release | **Planned** | OWASP/IDOR/XSS/CSRF final audit, Dockerfiles, GitHub Actions CI, env validation & `dev -> main` launch |

---

## 4. Detailed Sprint Backlogs

### Sprint 0 — Monorepo, Zod Contracts & Shared Renderer `[DONE]`
- **US-0.1:** Initialize npm workspaces (`@nexcv/shared`, `@nexcv/server`, `@nexcv/client`) with shared TypeScript and ESLint 9 configs.
- **US-0.2:** Define shared Zod contracts for CV content, design settings, auth payloads, templates, and API envelopes (`shared/src/schemas/*`).
- **US-0.3:** Implement deterministic HTML/CSS CV renderer and strict HTML sanitizer (`renderCvHtml.ts`, `sanitizeHtml.ts`) with Vitest coverage.
- **US-0.4:** Scaffold Express app with `helmet`, `cors`, rate limiting, centralized `errorHandler`, and `/api/v1/health`.

### Sprint 1 — Design System, Dashboard & Local CV Builder `[DONE]`
- **US-1.1:** Build reusable Studio UI primitives (`Button`, `Input`, `Textarea`, `Select`, `Slider`, `Modal`, `Tabs`, `Card`, `Badge`, `EmptyState`).
- **US-1.2:** Build initial Studio Foundation Home page (`StudioHomePage`) with API health diagnostics (scheduled for consumer redesign in Sprint 7).
- **US-1.3:** Build Resume Dashboard (`DashboardPage`) supporting create, search, rename, duplicate, and delete for local drafts.
- **US-1.4:** Build split-pane CV Builder (`BuilderPage`, `BuilderToolbar`, `LiveA4Preview`, `DesignPanel`, `SectionOrderList`) with all 9 structured section forms and Zustand local persistence.

### Sprint 2 — MongoDB Models, JWT Auth, CV APIs & Sync Hardening `[DONE]`
#### Core Backend & Integration (`0fa9b46`)
- **US-2.1 (Done):** MongoDB/Mongoose schemas & repositories for `User`, `Cv`, `Template`, and `UsageQuota`.
- **US-2.2 (Done):** httpOnly JWT access/refresh cookie auth (`/api/v1/auth`: register, login, logout, refresh, me) with `bcryptjs` hashing and auth rate limiting.
- **US-2.3 (Done):** Public & Admin dynamic template APIs (`/api/v1/templates`, `/api/v1/admin/templates`) and frontend `TemplatePicker`.
- **US-2.4 (Done):** Authenticated CV CRUD (`/api/v1/cvs`) with strict server-side ownership checks (IDOR prevention) and Zod validation.
- **US-2.5 (Done):** Frontend `useAuth`, TanStack Query dashboard integration, and initial `useBuilderSync` debounced autosave.

#### Sync Hardening & Regression Suite (`e3aee9f` — Verified `PASS`)
| ID | Priority | Status | Summary | Target Files |
| :--- | :--- | :--- | :--- | :--- |
| **BUG-2.1** | P1 | **Done** | Sync & invalidate TanStack Query `['cvs', userId]` cache after autosave | `builderSyncQueue.ts`, `useBuilderSync.ts` |
| **BUG-2.2** | P1 | **Done** | Serialize `GET /cvs/:id` vs in-flight/queued `PATCH` across unmount/remount | `builderSyncQueue.ts`, `useBuilderSync.ts` |
| **BUG-2.3** | P1 | **Done** | Abort pending sync & clear state on logout, expiry, or account switch | `builderSyncQueue.ts`, `useBuilderSync.ts` |
| **BUG-2.4** | P1 | **Done** | Flush `idA` edits instead of discarding when uncached `/builder/:idB` loads | `builderSyncQueue.ts`, `useBuilderSync.ts` |
| **BUG-2.5** | P1 | **Done** | Retain failed snapshots, notify on background failure & clickable retry UX | `builderSyncQueue.ts`, `useBuilderSync.ts`, `BuilderPage.tsx`, `BuilderToolbar.tsx` |
| **TEST-2.6** | P1 | **Done** | 13 deterministic Vitest regression tests covering all 5 sync failure modes | `builderSyncQueue.test.ts` |

---

### Sprint 3 — Starter Template Seeding & Admin Template Studio `[PLANNED]`
- **US-3.1 (DB Seed):** Create an idempotent MongoDB seed script (`npm run seed:templates`) providing 4–5 clean, ATS-friendly starter templates (e.g., Classic Minimal, Modern Two-Column, Technical Clean, Executive Serif) validated through `@nexcv/shared` schemas.
- **US-3.2 (Admin Route Guard):** Add frontend admin role guard and `/admin/templates` management view wired to `/api/v1/admin/templates`.
- **US-3.3 (Admin Editor):** Support creating, editing HTML/CSS, incrementing versions, live-previewing with sample CV data, and toggling `isActive` status safely.
- **US-3.4 (Builder Picker):** Enhance `TemplatePicker` with clean visual previews, category badges, and graceful empty/fallback handling.

### Sprint 4 — Profile Photo Uploads & Media Security `[PLANNED]`
- **US-4.1 (Upload API):** Implement `POST /api/v1/uploads/avatar` and `DELETE /api/v1/uploads/avatar/:filename` (`UPLOAD_DIR=uploads`) with `multer` memory/disk limits, strict MIME + magic-byte signature validation (JPEG/PNG/WebP), max size limit (2 MB), and non-guessable filenames.
- **US-4.2 (Access & Cleanup):** Enforce user ownership on photo deletion/replacement and clean up orphaned files safely without path-traversal risk.
- **US-4.3 (Builder UX):** Add photo upload, preview, and remove controls inside `PersonalSectionForm`, rendering cleanly in `LiveA4Preview` and `@nexcv/shared` `renderCvHtml`.

### Sprint 5 — Puppeteer A4 PDF Export & Monthly Quotas `[PLANNED]`
- **US-5.1 (PDF Engine):** Implement `POST /api/v1/cvs/:id/export/pdf` using Puppeteer headless Chromium + `@nexcv/shared` `renderCvHtml` with exact A4 print margins, embedded fonts/photos, and selectable ATS text.
- **US-5.2 (Resource Safety):** Enforce bounded browser/page lifecycle (`try/finally`), strict navigation/render timeouts, SSRF/network request blocking inside Puppeteer, and CV ownership checks.
- **US-5.3 (Quota Tracking):** Enforce atomic monthly `UsageQuota.pdfExportCount` limits per user and return remaining quota metadata.
- **US-5.4 (Export UX):** Replace the placeholder PDF modal in `BuilderToolbar` with real PDF download streaming, progress spinner, quota badge, and clear error feedback.

### Sprint 6 — Gemini AI Career Assistant & AI Quotas `[PLANNED]`
- **US-6.1 (AI Service):** Build server-side Gemini AI service (`GEMINI_API_KEY` server-only) with endpoints for professional summary generation (`POST /api/v1/ai/summary`) and experience bullet enhancement (`POST /api/v1/ai/bullets`).
- **US-6.2 (Safety & Quotas):** Add strict Zod input length limits, prompt-injection boundaries, rate limiting, and atomic monthly `UsageQuota` (`aiSummaryCount`, `aiBulletsCount`) enforcement.
- **US-6.3 (Inline AI UX):** Add non-intrusive inline AI assist panels in `SummarySectionForm` and `ExperienceSectionForm` with preview-before-apply accept/discard UX and remaining AI quota display.

### Sprint 7 — Consumer Landing Page Redesign & Full-App UI/UX Polish `[PLANNED]`
- **US-7.1 (Landing Page Redesign):** Replace the Phase 0/1 developer diagnostic `StudioHomePage` (removing `HealthStatusCard`, dev token swatches, and dummy `Studio settings` from public users) with a real consumer-facing landing page: compelling job-seeker hero, live interactive A4 CV preview visual, real seeded template showcase, and 3-step workflow.
- **US-7.2 (Navigation Cleanup):** Clean up `StudioHeader` for end users (hide internal `API 22ms` diagnostics behind dev-only flag or admin status, clear Auth/Dashboard/Builder CTAs).
- **US-7.3 (Cross-Page Polish):** Refine Auth screens (`LoginPage`, `RegisterPage`), Dashboard cards/empty/skeleton states, and mobile/tablet responsive ergonomics inside the split-pane Builder.

### Sprint 8 — WCAG 2.2 AA Accessibility, E2E Suite & Performance `[PLANNED]`
- **US-8.1 (Accessibility):** Run WCAG 2.2 AA audit across Landing, Auth, Dashboard, Builder, and Admin views; remediate contrast, keyboard focus order, modal focus traps, form errors, and ARIA labels.
- **US-8.2 (E2E Verification):** Add Playwright E2E smoke tests covering Guest → Register/Login → Create/Edit/Autosave → Template Switch → Photo Upload → PDF Export → AI Assist.
- **US-8.3 (Performance):** Audit Vite bundle splitting, lazy-load heavy routes (Admin / Builder sections), verify MongoDB compound indexes, and benchmark Puppeteer memory/latency.

### Sprint 9 — Security Hardening, CI/CD & Production Go-Live `[PLANNED]`
- **US-9.1 (Security Audit):** Full OWASP Top 10, IDOR, XSS/sanitization, CSRF/cookie flags, upload path-traversal, and `npm audit` dependency review.
- **US-9.2 (CI/CD & Containers):** Add GitHub Actions CI (`typecheck`, `lint`, `test`, `build`), production Dockerfiles + `docker-compose.yml`, and startup env validation.
- **US-9.3 (Go-Live):** Final staging verification, backup/rollback runbook, and controlled `dev` → `main` production release.

---

## 5. Key Risks & Mitigations

| Risk | Severity | Mitigation |
| :--- | :--- | :--- |
| **Client/Server Sync Races & Data Loss** | High | Per-draft serialized queue (`builderSyncQueue`), `userId`-scoped flush guards, TanStack Query cache sync, and explicit retry UX (Sprint 2 Hardening). |
| **Cross-Account / LocalStorage Data Leakage** | High | Server-backed drafts are excluded from `localStorage` (`persistence.ts`), `useAuth` resets store & query cache on user change, and `server` enforces strict `userId` ownership on every CV query. |
| **Untrusted HTML/CSS Injection in Templates** | High | Strict sanitization in `shared/src/renderer/sanitizeHtml.ts`, admin-only template mutations, and Zod schema validation on all inputs (Sprints 0, 2, 3). |
| **Malicious File Uploads / Path Traversal (Sprint 4)** | High | Magic-byte MIME verification, strict 2 MB limit, UUID filenames, and blocked executable serving from `UPLOAD_DIR`. |
| **Puppeteer Memory / SSRF / Timeout Pressure (Sprint 5)** | Medium | Bounded browser/page lifecycle (`try/finally`), request interception blocking arbitrary outbound URLs, strict timeouts, and monthly quotas. |
| **AI Cost & Abuse (Sprint 6)** | Medium | Server-only `GEMINI_API_KEY`, per-user monthly `UsageQuota` counters, rate limits, and input length caps via Zod. |
