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
| **Guest Job Seeker** | Try the split-pane builder immediately with zero friction | Local draft creation, 9-section editing, live A4 preview, browser storage persistence |
| **Authenticated User** | Manage multiple tailored resumes synced securely across devices | Cookie-based JWT auth, multi-CV dashboard CRUD, debounced MongoDB autosave, PDF export, AI assistance |
| **Template Admin** | Publish and version dynamic HTML/CSS templates without redeploying code | Admin template CRUD (`/api/v1/admin/templates`), schema validation, publishing status control |

---

## 2. Agile Methodology & Quality Gates

### Workflow & Cadence
- **Iteration Style:** Phase-gated Agile Sprints (Sprints 0–5), each delivering a vertical, shippable increment verified by typecheck, lint, automated tests, and independent adversarial code review.
- **Branching Strategy:** Feature/sprint work lands on `dev`; `main` stays protected and release-ready.
- **Quality & Review Gate:** Every sprint passes automated checks (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`) plus an independent P0/P1 Reviewer audit before release sign-off.

```mermaid
flowchart LR
    B["Product Backlog"] --> SP["Sprint Planning & Contract Lock"]
    SP --> DEV["Sprint Execution (TDD & Scoped Commits)"]
    DEV --> VER["Automated Checks (Typecheck, Lint, Test, Build)"]
    VER --> REV["Independent Adversarial Review (P0/P1 Gate)"]
    REV -->|Findings Found| FIX["Approved Targeted Fix Pass"]
    FIX --> REV
    REV -->|PASS Verdict| DONE["Sprint Increment Done (Merge / Push dev)"]
```

### Definition of Done (DoD)
1. Code complies with strict TypeScript (`npm run typecheck` passes with zero `any` leaks).
2. `npm run lint` passes across `shared/src`, `server/src`, and `client/src`.
3. Unit, integration, and regression tests cover new behavior and failure paths (`npm test` passes).
4. Production build succeeds cleanly (`npm run build`).
5. Independent Reviewer confirms zero unresolved `P0` / `P1` issues.
6. No secrets, `.env` files, or server-only data leaked to client bundles or Git history.

---

## 3. Release Roadmap Overview

| Sprint / Phase | Theme | Status | Target Outcome |
| :--- | :--- | :--- | :--- |
| **Sprint 0 (Phase 0)** | Monorepo & Shared Engine Foundation | **Done** (`41b6ba1`) | Typed workspaces, Zod schemas, sanitized HTML/CSS renderer, Express core & health API |
| **Sprint 1 (Phase 1)** | Minimalist Studio UI & Local Builder | **Done** (`c3fbdc3`) | Design system primitives, Dashboard, 9-section split-pane Builder, live A4 preview, local persistence |
| **Sprint 2 (Phase 2)** | Auth, MongoDB Persistence & Live Sync | **Done** (`0fa9b46` + hardening) | JWT cookie auth, MongoDB models/repos, dynamic templates API, CV CRUD, resilient frontend autosave |
| **Sprint 3 (Phase 3)** | Puppeteer PDF Export & Template Library | **Planned** | Exact-parity A4 PDF export, template seeding & Admin UI, quota tracking, profile photo uploads |
| **Sprint 4 (Phase 4)** | Gemini AI Writing Assistant | **Planned** | AI summary & bullet enhancer, prompt safety, monthly `UsageQuota` enforcement |
| **Sprint 5 (Phase 5)** | Go-Live Hardening & Deployment | **Planned** | WCAG 2.2 AA audit, performance tuning, E2E verification, CI/CD & production release |

---

## 4. Detailed Sprint Backlogs

### Sprint 0 (Phase 0) — Foundation & Shared Engine `[DONE]`
- **US-0.1:** Initialize npm workspaces (`@nexcv/shared`, `@nexcv/server`, `@nexcv/client`) with shared TypeScript and ESLint 9 configs.
- **US-0.2:** Define shared Zod contracts for CV content, design settings, auth payloads, templates, and API envelopes (`shared/src/schemas/*`).
- **US-0.3:** Implement deterministic HTML/CSS CV renderer and strict HTML sanitizer (`renderCvHtml.ts`, `sanitizeHtml.ts`) with Vitest coverage.
- **US-0.4:** Scaffold Express app with `helmet`, `cors`, rate limiting, centralized `errorHandler`, and `/api/v1/health`.

### Sprint 1 (Phase 1) — Clean Minimalist Studio UI & Local Builder `[DONE]`
- **US-1.1:** Build reusable Studio UI primitives (`Button`, `Input`, `Textarea`, `Select`, `Slider`, `Modal`, `Tabs`, `Card`, `Badge`, `EmptyState`).
- **US-1.2:** Build Studio Landing page (`StudioHomePage`) with live system health diagnostics.
- **US-1.3:** Build Resume Dashboard (`DashboardPage`) supporting create, search, rename, duplicate, and delete for local drafts.
- **US-1.4:** Build split-pane CV Builder (`BuilderPage`, `BuilderToolbar`, `LiveA4Preview`, `DesignPanel`, `SectionOrderList`) with all 9 structured section forms and Zustand local persistence.

### Sprint 2 (Phase 2) — MongoDB Backend, Auth & Sync `[DONE]`

#### Completed Core Stories (`0fa9b46`)
- **US-2.1 (Done):** MongoDB/Mongoose schemas & repositories for `User`, `Cv`, `Template`, and `UsageQuota`.
- **US-2.2 (Done):** httpOnly JWT access/refresh cookie auth (`/api/v1/auth`: register, login, logout, refresh, me) with `bcryptjs` hashing and auth rate limiting.
- **US-2.3 (Done):** Public & Admin dynamic template APIs (`/api/v1/templates`, `/api/v1/admin/templates`) and frontend `TemplatePicker`.
- **US-2.4 (Done):** Authenticated CV CRUD (`/api/v1/cvs`) with strict server-side ownership checks (IDOR prevention) and Zod validation.
- **US-2.5 (Done):** Frontend `useAuth`, TanStack Query dashboard integration, and initial `useBuilderSync` debounced autosave.

#### Completed Sprint 2 Hardening Backlog (5 Confirmed P1 Defects + Regression Suite — Verified `PASS`)
| Story / Bug ID | Priority | Status | Summary | Acceptance Criteria | Target Files |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **BUG-2.1** | **P1** | **Done** | Update/invalidate TanStack Query `['cvs']` cache after autosave | Successful `PATCH /cvs/:id` updates cached `['cvs', userId]` entries and invalidates `['cvs', userId]` so returning to Dashboard within 30s never re-hydrates stale CV data | `builderSyncQueue.ts`, `useBuilderSync.ts` |
| **BUG-2.2** | **P1** | **Done** | Guard same-draft `GET /cvs/:id` vs in-flight/queued `PATCH` race | Switching `A -> B -> A` (including `/builder/:id -> /dashboard -> /builder/:id` unmount/remount) waits for pending/in-flight `PATCH` for `A` before fetching/hydrating `GET /cvs/:idA` | `builderSyncQueue.ts`, `useBuilderSync.ts` |
| **BUG-2.3** | **P1** | **Done** | Abort pending sync & clear state on logout / expiry / account switch | Track `user?.id` (`AUTH_QUERY_KEY`), tag queued saves with `userId`, cancel pending timers/queues on auth end or user switch, and block stale `PATCH` calls | `builderSyncQueue.ts`, `useBuilderSync.ts` |
| **BUG-2.4** | **P1** | **Done** | Preserve edits to `idA` while uncached `/builder/:idB` loads | When `getCvApi(idB)` resolves and `dirtySnapshot` belongs to `idA`, flush `idA` instead of clearing the timer and discarding edits | `builderSyncQueue.ts`, `useBuilderSync.ts` |
| **BUG-2.5** | **P1** | **Done** | Retain failed snapshots, notify on background failure & enable clickable retry | Retain failed saves in `failedSaves`, alert via toast on background/unmounted save errors, restore failed edits on reopen without offline redirect, track per-draft revisions, and provide clickable `Retry sync` button | `builderSyncQueue.ts`, `useBuilderSync.ts`, `BuilderPage.tsx`, `BuilderToolbar.tsx` |
| **TEST-2.6** | **P1** | **Done** | Deterministic regression test suite for all 5 sync P1 bugs | 13 Vitest tests verify cache update, `GET`/`PATCH` serialization, unmount/remount lifecycle, logout/account-switch abort, cross-draft flush, and failure/retry recovery | `builderSyncQueue.test.ts` |

### Sprint 3 (Phase 3) — Puppeteer PDF Export & Template Operations `[PLANNED]`
- **US-3.1:** Implement `POST /api/v1/cvs/:id/export/pdf` using Puppeteer headless Chromium and `@nexcv/shared` `renderCvHtml` with A4 print margins and selectable text.
- **US-3.2:** Enforce monthly `UsageQuota.pdfExportCount` limits atomically and surface quota status in the Builder UI.
- **US-3.3:** Connect `BuilderToolbar` "Export PDF" action to real streaming PDF download with loading/error states.
- **US-3.4:** Add initial MongoDB seed script for starter ATS-friendly templates and an Admin Template management view.
- **US-3.5:** Implement validated profile photo upload pipeline (`UPLOAD_DIR=uploads`, MIME/size checks, ownership protection).

### Sprint 4 (Phase 4) — Gemini AI Career Assistant `[PLANNED]`
- **US-4.1:** Build server-side Gemini AI service (`GEMINI_API_KEY`) for tailored professional summary drafting and achievement-focused bullet rewriting.
- **US-4.2:** Enforce per-user monthly `UsageQuota` (`aiSummaryCount`, `aiBulletsCount`) and API rate limiting.
- **US-4.3:** Add non-intrusive inline AI assist controls inside `SummarySectionForm` and `ExperienceSectionForm` with preview-before-apply UX.

### Sprint 5 (Phase 5) — Pre-Release Hardening & Go-Live `[PLANNED]`
- **US-5.1:** Run WCAG 2.2 AA accessibility audit across Auth, Dashboard, and Split-Pane Builder.
- **US-5.2:** Add E2E smoke tests covering Guest-to-Auth flow, CV editing/autosave, template switching, and PDF download.
- **US-5.3:** Performance & bundle audit, production Docker/deployment configuration, environment validation, and final Go/No-Go security audit.

---

## 5. Key Risks & Mitigations

| Risk | Severity | Mitigation |
| :--- | :--- | :--- |
| **Client/Server Sync Races & Data Loss** | High | Per-draft serialized queue (`builderSyncQueue`), `userId`-scoped flush guards, TanStack Query cache sync, and explicit retry UX (Sprint 2 Hardening). |
| **Cross-Account / LocalStorage Data Leakage** | High | Server-backed drafts are excluded from `localStorage` (`persistence.ts`), `useAuth` resets store & query cache on user change, and `server` enforces strict `userId` ownership on every CV query. |
| **Untrusted HTML/CSS Injection in Templates** | High | Strict sanitization in `shared/src/renderer/sanitizeHtml.ts`, admin-only template mutations, and Zod schema validation on all inputs. |
| **Puppeteer Memory / Timeout Pressure (Phase 3)** | Medium | Bounded browser pool / single-page lifecycle cleanup (`try/finally`), strict render timeouts, and monthly quota + rate limits. |
| **AI Cost & Abuse (Phase 4)** | Medium | Server-only `GEMINI_API_KEY`, per-user monthly `UsageQuota` counters, and input length caps via Zod. |
