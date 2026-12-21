# NexCV (`nexcv-mern`) — Site Map, Use Case Diagram & User Stories

> **Companion Documents:**  
> - Agile Delivery Plan: [../plan.md](../plan.md)  
> - Scope & Architecture Diagrams: [./scope-and-diagrams.md](./scope-and-diagrams.md)  
> **Scope:** Visual Site Map, UML Use Case Diagram, Route Guard Matrix, Use Case Specifications, and formal Agile User Stories with Acceptance Criteria across Sprints 0–25 — including **Dashboard Quotas & Account Settings Modal**, **Admin Dashboard (`/admin`)**, **Admin Template Studio (`/admin/templates`)**, and **Admin User Management (`/admin/users`)**. *(No dedicated `/profile` page in this release.)*

---

## 1. Application Site Map (Information Architecture)

Visual hierarchical site map covering Public Pages, Account Auth & Settings Modal (launched from Header / Dashboard — no dedicated `/profile` route), Resume Dashboard (with Monthly Quota Strip), Split-Pane CV Builder (9 sections including CV Photo Upload, Design & AI, Toolbar & PDF Export), Admin Dashboard (`/admin`), Admin Template Studio (`/admin/templates`), and Admin User Management (`/admin/users`).

![NexCV Application Site Map](./diagrams/nexcv-sitemap.svg)

### Route Access & Guard Matrix

| Route | View / Component | Access Level | Runtime Behavior | Delivery Status |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `StudioHomePage` → Consumer Landing | Public | Introduces NexCV, showcases seeded templates, routes to Builder or Auth | Done (Sprint 1), Redesign in Sprint 18 |
| `/login` | `LoginPage` | Public (Guest) | Authenticates via `POST /api/v1/auth/login` (httpOnly JWT cookies) | Done (Sprint 2) |
| `/register` | `RegisterPage` | Public (Guest) | Registers account via `POST /api/v1/auth/register` | Done (Sprint 2) |
| `/dashboard` | `DashboardPage` | Public (Hybrid) | Lists `localStorage` drafts for Guests; lists MongoDB CVs via `/api/v1/cvs`, compact monthly quota strip, and **Account Settings** modal trigger (edit display name, change password, logout-all, delete account) for Signed-in Users | Done (Sprints 1–2); Quotas & Modal in Sprint 8 |
| `/builder` | `BuilderPage` | Public (Hybrid) | Opens active local draft or creates a starter draft | Done (Sprints 1–2) |
| `/builder/:id` | `BuilderPage` | Public (Hybrid) | Loads local draft or authenticated cloud CV with serialized autosave, CV photo upload (Sprint 10), PDF export & AI assist | Done (Sprints 1–2) |
| `/admin` | `AdminDashboardPage` | `admin` role only | Role-guarded Admin Overview: platform KPIs (users, CVs, templates), monthly AI/PDF usage stats, recent signups, quick links | Done (Sprint 4) |
| `/admin/templates` | `AdminTemplatesPage` | `admin` role only | Role-guarded CRUD UI for `/api/v1/admin/templates` (HTML/CSS editor, version, active toggle, live preview) | Done (Sprint 4) |
| `/admin/users` | `AdminUsersPage` | `admin` role only | Role-guarded User Directory for `/api/v1/admin/users` (search, role/plan updates, suspend/revoke sessions, quota reset, safe delete) | Done (Sprint 6) |
| `*` | Fallback Redirect | Public | Redirects unknown routes safely to `/` | Done (Sprint 1) |

---

## 2. UML Use Case Diagram

Classic UML Use Case Diagram showing primary human actors (`Guest Job Seeker`, `Authenticated User`, `System Admin` with generalization), system boundary (`NexCV Resume Builder System`), `<<include>>` relationships, and secondary service actors (`Shared HTML Engine`, `JWT Authentication`, `Media File Storage`, `Puppeteer PDF Engine`, `Google Gemini AI`, `MongoDB Persistence`).

![NexCV UML Use Case Diagram](./diagrams/nexcv-use-case-diagram.svg)

### Actors
- **Primary Actors:**
  - **Guest Job Seeker:** Unauthenticated visitor who can explore dynamic templates, manage local drafts in browser storage, edit all 9 sections, customize design, and view the live A4 preview.
  - **Authenticated User** *(extends Guest Job Seeker)*: Registered job seeker who unlocks cloud CV persistence, debounced autosave with retry, Dashboard monthly quota strip & Account Settings modal (display name, password rotation, logout-all, account deletion), CV headshot photo uploads in Builder, Puppeteer ATS PDF export, and Gemini AI writing assistance subject to monthly quotas.
  - **System Admin** *(extends Authenticated User)*: Privileged administrator (`role: admin`) who monitors platform KPIs on the **Admin Dashboard (`/admin`)**, manages dynamic HTML/CSS templates (`/admin/templates`), **and** manages platform users, roles, plans, account suspension, session revocation, and monthly quota resets (`/admin/users`).
- **Secondary (`<<service>>`) Actors:**
  - **Shared HTML Engine (`@nexcv/shared`)** — Deterministic sanitized HTML/CSS rendering for live preview and PDF parity.
  - **JWT Authentication** — httpOnly access/refresh token issuance, rotation, and `tokenVersion` revocation.
  - **Media File Storage** — Magic-byte validated CV photo storage and cleanup (`UPLOAD_DIR`).
  - **Puppeteer PDF Engine** — Headless Chromium server-side A4 ATS PDF export.
  - **Google Gemini AI** — Server-side summary generation and experience bullet enhancement.
  - **MongoDB Persistence** — Collections for `users`, `cvs`, `templates`, and `usagequotas`.

### Use Case Specification Summary

| ID | Use Case | Primary Actor(s) | Key Endpoints / Modules | Sprint |
| :--- | :--- | :--- | :--- | :--- |
| **UC-01** | Browse & Select Dynamic Template | Guest, User | `GET /api/v1/templates`, `TemplatePicker` | Sprints 2–3 |
| **UC-02** | Edit 9 CV Sections & Design Layout | Guest, User | `SectionEditorRouter`, `DesignPanel`, `SectionOrderList` | Sprint 1 (Done) |
| **UC-03** | Render Sanitized Live A4 Preview | System (`include`) | `@nexcv/shared` `renderCvHtml` + `sanitizeHtml` | Sprints 0–1 (Done) |
| **UC-04** | Manage Local Guest Drafts | Guest | `DashboardPage`, `cvBuilderStore` + `localStorage` | Sprint 1 (Done) |
| **UC-05** | Register / Login / Logout | Guest, User, Admin | `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout`, `GET /me` | Sprint 2 (Done) |
| **UC-06** | Manage Account Settings, Password & Quota View | User, Admin | `GET/PATCH /api/v1/users/me`, `PATCH /me/password`, `POST /auth/logout-all`, `DELETE /me`, `/dashboard` quota strip & `AccountSettingsModal` | Sprint 8 |
| **UC-07** | Upload / Remove CV Headshot Photo (Builder) | User | `POST /api/v1/uploads/photo`, `DELETE /:filename`, `PersonalSectionForm` | Sprints 9–10 |
| **UC-08** | Export ATS-Friendly A4 PDF | User | `POST /api/v1/cvs/:id/export/pdf` + Puppeteer | Sprints 12–14 |
| **UC-09** | Enforce Monthly Usage Quota | System (`include`) | `UsageQuota` repository (atomic monthly counters) | Sprints 14, 16 |
| **UC-10** | AI Summary & Bullet Assist | User | `POST /api/v1/ai/summary`, `POST /api/v1/ai/bullets` | Sprints 15–17 |
| **UC-11** | Manage Cloud CVs & Autosave Sync | User | `GET/POST/PATCH/DELETE /api/v1/cvs`, `useBuilderSync`, `builderSyncQueue` | Sprint 2 (Done) |
| **UC-12** | View Admin Dashboard & Platform KPIs | System Admin | `GET /api/v1/admin/stats`, `/admin` | Sprint 3 |
| **UC-13** | Manage Dynamic Templates (CRUD) | System Admin | `POST/PATCH/DELETE /api/v1/admin/templates`, `/admin/templates` | Sprints 2–3 |
| **UC-14** | Manage Users (Roles & Plans) | System Admin | `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id`, `/admin/users` | Sprint 3 |
| **UC-15** | Suspend / Delete User & Reset Quota | System Admin | `POST /api/v1/admin/users/:id/suspend`, `/revoke-sessions`, `/reset-quota`, `DELETE /:id` | Sprint 3 |

---

## 3. Agile User Stories & Acceptance Criteria

Stories are organized by **Epic** and mapped to the **26-Sprint Delivery Roadmap (Sprints 0–25)** in [../plan.md](../plan.md).

---

### Epic 1 — Guest CV Studio & Live A4 Builder (Sprints 0–1) `[DONE]`

#### US-101: Start Building Immediately as a Guest
> **As a** Guest Job Seeker,  
> **I want to** open the CV Builder and create or edit a resume without signing up first,  
> **So that** I can evaluate the builder experience with zero onboarding friction.

- **Priority:** High | **Status:** Done (Sprint 1)
- **Acceptance Criteria:**
  - **Given** I am not logged in and visit `/dashboard` or `/builder`, **When** I create or edit a resume, **Then** my changes are persisted automatically in browser `localStorage`.
  - **Given** I refresh the browser tab as a guest, **When** the page reloads, **Then** my local drafts remain intact.

#### US-102: Edit All 9 Structured Resume Sections with Live A4 Preview
> **As a** Job Seeker,  
> **I want to** fill in 9 structured resume sections (Personal, Summary, Experience, Education, Skills, Projects, Certifications, Languages, References) while seeing a real-time A4 preview,  
> **So that** I know exactly how my final resume looks as I type.

- **Priority:** High | **Status:** Done (Sprints 0–1)
- **Acceptance Criteria:**
  - **Given** I am in the split-pane Builder, **When** I edit any field across the 9 sections, **Then** the `LiveA4Preview` re-renders deterministically using `@nexcv/shared` (`renderCvHtml` + `sanitizeHtml`).
  - **Given** I type raw HTML/script payloads into a text field, **When** the preview renders, **Then** all executable scripts and unsafe markup are stripped or escaped.

#### US-103: Customize Typography, Spacing, Colors & Section Order
> **As a** Job Seeker,  
> **I want to** adjust font scale, accent colors, margins, spacing, and reorder or hide resume sections,  
> **So that** I can tailor visual hierarchy and fit my content cleanly onto A4 pages.

- **Priority:** High | **Status:** Done (Sprint 1)
- **Acceptance Criteria:**
  - **Given** I open the Design & Layout tab, **When** I change design tokens or reorder/toggle sections in `SectionOrderList`, **Then** the A4 preview reflects the updated styling and section order immediately.

---

### Epic 2 — Authentication, Cloud CV CRUD & Resilient Sync (Sprint 2) `[DONE]`

#### US-201: Register, Login & Maintain Secure Cookie Session
> **As a** Guest Job Seeker,  
> **I want to** register and log in using email and password with secure httpOnly cookies,  
> **So that** my resumes are protected and accessible across sessions and devices.

- **Priority:** High | **Status:** Done (Sprint 2)
- **Acceptance Criteria:**
  - **Given** I submit valid registration or login credentials, **When** the server validates input with Zod and `bcryptjs`, **Then** it issues httpOnly access and refresh JWT cookies and returns my user profile without `passwordHash`.
  - **Given** I log out or switch accounts, **When** logout completes, **Then** auth cookies are cleared, TanStack Query `['cvs']` cache is purged, pending autosaves are aborted, and no previous user's CV leaks into local storage or UI state.

#### US-202: Manage Multiple Cloud Resumes with Strict Ownership
> **As an** Authenticated User,  
> **I want to** create, search, rename, duplicate, and delete multiple tailored CVs stored in MongoDB,  
> **So that** I can maintain role-specific resumes safely in the cloud.

- **Priority:** High | **Status:** Done (Sprint 2)
- **Acceptance Criteria:**
  - **Given** I am signed in on `/dashboard`, **When** I create, duplicate, rename, or delete a CV, **Then** the change persists in MongoDB and updates the dashboard list immediately.
  - **Given** I request another user's CV ID via `/api/v1/cvs/:id`, **When** the server checks `userId` ownership, **Then** the request is rejected (`404` / `403`) preventing IDOR access.

#### US-203: Resilient Debounced Autosave & Retry Recovery
> **As an** Authenticated User,  
> **I want** my Builder edits to autosave reliably without race conditions or silent data loss,  
> **So that** switching routes or temporary network glitches never overwrite or discard my work.

- **Priority:** High | **Status:** Done (Sprint 2 Hardening — `e3aee9f`)
- **Acceptance Criteria:**
  - **Given** I edit a cloud CV and quickly switch to another CV or navigate back, **When** a `PATCH` is queued or in flight, **Then** pending edits flush before subsequent `GET` hydration overwrites the draft.
  - **Given** a background `PATCH` fails due to a network error, **When** the failure occurs, **Then** the failed snapshot is retained, the toolbar displays a clear retry state, and clicking **Retry** re-sends the saved snapshot successfully.

---

### Epic 3 — Admin Portal: Dashboard, Starter Templates, Template Studio & User Management (Sprint 3) `[PLANNED]`

#### US-301: Seed Curated ATS-Friendly Starter Templates
> **As a** Platform Operator / Developer,  
> **I want** an idempotent seed script (`npm run seed:templates`) that populates 4–5 clean, ATS-friendly MongoDB templates,  
> **So that** fresh environments immediately offer polished, dynamic resume designs without hardcoded client layouts.

- **Priority:** High | **Status:** Planned (Sprint 3)
- **Acceptance Criteria:**
  - **Given** a fresh or existing MongoDB database, **When** I run `npm run seed:templates`, **Then** 4–5 starter templates (e.g., Classic Minimal, Modern Two-Column, Technical Clean, Executive Serif) are upserted and validated against `@nexcv/shared` schemas.
  - **Given** the seed script is executed more than once, **When** it runs again, **Then** it remains idempotent without creating duplicate slugs or corrupting existing active templates.

#### US-302: Guarded Admin Dashboard & Portal Shell (`/admin`, `/admin/templates`, `/admin/users`)
> **As a** System Admin,  
> **I want** a role-protected Admin Dashboard at `/admin` displaying live platform KPIs (total users by plan/status, total CVs, active/inactive templates, current-month PDF/AI usage, recent signups) and shared navigation to `/admin/templates` and `/admin/users`,  
> **So that** I can monitor platform health at a glance and navigate directly to management tasks.

- **Priority:** High | **Status:** Planned (Sprint 3)
- **Acceptance Criteria:**
  - **Given** a Guest or standard `user` visits `/admin`, `/admin/templates`, or `/admin/users`, **When** the route guard evaluates auth state, **Then** access is blocked and the user is redirected safely.
  - **Given** a standard `user` calls `/api/v1/admin/*` (including `GET /api/v1/admin/stats`) directly, **When** `requireAuth` and `requireRole('admin')` execute, **Then** the API returns `403 Forbidden`.
  - **Given** an `admin` user opens `/admin`, **When** `GET /api/v1/admin/stats` succeeds, **Then** KPI summary cards, monthly usage totals, recent user signups, and quick links to Template Studio and User Directory render accurately.

#### US-303: Create, Edit, Version & Live-Preview Dynamic Templates
> **As a** System Admin,  
> **I want to** edit template HTML/CSS, preview changes live against sample CV data, bump versions, and toggle `isActive`,  
> **So that** I can ship new or updated resume designs safely without redeploying application code.

- **Priority:** High | **Status:** Planned (Sprint 3)
- **Acceptance Criteria:**
  - **Given** I edit a template's HTML or CSS in `/admin/templates`, **When** I view the side-by-side preview, **Then** it renders sample CV data through `@nexcv/shared` `renderCvHtml` with full sanitization.
  - **Given** I save a valid update or toggle `isActive`, **When** `PATCH /api/v1/admin/templates/:slug` succeeds, **Then** the version increments as configured and inactive templates are hidden from public `GET /api/v1/templates`.

#### US-304: Rich Visual Template Picker in Builder
> **As a** Job Seeker,  
> **I want** visual preview thumbnails and category badges in the Builder's `TemplatePicker`,  
> **So that** I can compare layouts quickly and switch templates with confidence.

- **Priority:** Medium | **Status:** Planned (Sprint 3)
- **Acceptance Criteria:**
  - **Given** active templates exist in MongoDB, **When** I open `TemplatePicker`, **Then** each template displays a clean visual preview, name, category badge, and active selection highlight.
  - **Given** no templates are returned or the API fails, **When** `TemplatePicker` renders, **Then** it shows a graceful empty/fallback state without crashing the Builder.

#### US-305: Admin User Directory — Search, Filter, Roles & Plans
> **As a** System Admin,  
> **I want to** view, search, and filter registered users (with their role, plan, CV count, monthly quota usage, and status) and update a user's `role` (`user`/`admin`) or `plan` (`free`/`pro`),  
> **So that** I can support users, grant Pro tier access, and delegate admin permissions without manual database edits.

- **Priority:** High | **Status:** Planned (Sprint 3)
- **Acceptance Criteria:**
  - **Given** I open `/admin/users`, **When** `GET /api/v1/admin/users` loads, **Then** a paginated, searchable table shows each user's name, email, `role`, `plan`, `status`, CV count, current-month quota usage, and `createdAt` (never returning `passwordHash`).
  - **Given** I update a user's `plan` (`free` ↔ `pro`) or `role` (`user` ↔ `admin`) via `PATCH /api/v1/admin/users/:id`, **When** the update succeeds, **Then** the change persists in MongoDB and updates the UI immediately.
  - **Given** I attempt to demote myself from `admin` to `user` (or demote the last remaining admin), **When** the server validates the mutation, **Then** it rejects the request with `400 Bad Request` to prevent accidental admin lockout.

#### US-306: Suspend Account, Revoke Sessions, Reset Quota & Safe Delete
> **As a** System Admin,  
> **I want to** suspend/unsuspend abusive accounts, force-revoke active sessions, reset a user's monthly quota, or delete an account cleanly,  
> **So that** I can enforce platform safety and resolve customer support requests reliably.

- **Priority:** High | **Status:** Planned (Sprint 3)
- **Acceptance Criteria:**
  - **Given** I suspend a user account, **When** the server sets `isSuspended: true` and increments `tokenVersion`, **Then** the user's active refresh/access flow is invalidated and subsequent login/refresh attempts are blocked with `403 Account Suspended`.
  - **Given** I reset a user's current-month quota, **When** `POST /api/v1/admin/users/:id/reset-quota` completes, **Then** their `pdfExportCount`, `aiSummaryCount`, and `aiBulletsCount` reset to `0` for the active `monthKey`.
  - **Given** I confirm deleting a non-self user account, **When** `DELETE /api/v1/admin/users/:id` executes, **Then** the user document plus their owned `Cv` and `UsageQuota` records are removed cleanly, while self-deletion is blocked by the server.

---

### Epic 4 — Account Settings Modal, Dashboard Quotas & CV Photo Uploads (Sprints 8–11) `[PLANNED]`

#### US-401: Upload Validated CV Headshot Photo Safely (Builder Only)
> **As an** Authenticated User,  
> **I want to** upload a JPEG, PNG, or WebP headshot photo (up to 2 MB) inside the Builder's Personal Info section,  
> **So that** CV templates supporting headshots display my photo clearly in live preview and PDF export without needing a separate profile page.

- **Priority:** High | **Status:** Planned (Sprints 9–10)
- **Acceptance Criteria:**
  - **Given** I upload a valid JPEG/PNG/WebP image ≤ 2 MB via `POST /api/v1/uploads/photo`, **When** the server validates MIME type and magic-byte file signature, **Then** the image is stored under a non-guessable UUID filename and rendered cleanly in `LiveA4Preview` via `personal.photoUrl`.
  - **Given** I upload an oversized file (> 2 MB) or a spoofed executable/SVG disguised as `.png`, **When** magic-byte validation runs, **Then** the upload is rejected with a clear `400` / `413` validation error and nothing is written to disk.

#### US-402: Replace & Delete Owned CV Photos Without Orphan Leaks
> **As an** Authenticated User,  
> **I want to** replace or remove my CV headshot photo at any time inside the Builder,  
> **So that** I stay in control of my personal image and old files are cleaned up securely.

- **Priority:** Medium | **Status:** Planned (Sprint 10)
- **Acceptance Criteria:**
  - **Given** I click **Remove Photo** or upload a replacement, **When** `DELETE /api/v1/uploads/photo/:filename` executes, **Then** the server verifies ownership against my owned CVs and rejects path-traversal inputs (`../`) before deleting the file.

#### US-403: Dashboard Monthly Quota Strip & Account Settings Modal (No Separate `/profile` Page)
> **As an** Authenticated User,  
> **I want** to see my current plan (`free` / `pro`) and monthly PDF & AI quota usage directly on `/dashboard` and update my display name from a lightweight **Account Settings** modal,  
> **So that** I don't need to navigate to an unnecessary standalone profile page just to check limits or edit my name.

- **Priority:** High | **Status:** Planned (Sprint 8)
- **Acceptance Criteria:**
  - **Given** I am signed in on `/dashboard`, **When** `GET /api/v1/users/me` loads, **Then** a compact quota strip shows my `plan` and current-month `UsageQuota` counters (`pdfExportCount`, `aiSummaryCount`, `aiBulletsCount`) alongside my resumes.
  - **Given** I open the **Account Settings** modal from `StudioHeader` or `/dashboard` and update my display name, **When** `PATCH /api/v1/users/me` succeeds with strict Zod validation (ignoring/rejecting `role`, `plan`, `isSuspended`), **Then** the header and auth cache reflect the updated name immediately.

#### US-404: Account Security — Change Password, Sign Out All Devices & Delete Account (Modal)
> **As an** Authenticated User,  
> **I want to** change my password securely, revoke all other active sessions, or permanently delete my account from the **Account Settings** modal,  
> **So that** I retain full security and ownership over my personal data without cluttering the app with extra routes.

- **Priority:** High | **Status:** Planned (Sprint 8)
- **Acceptance Criteria:**
  - **Given** I submit my current password and a valid new password via `PATCH /api/v1/users/me/password`, **When** `bcryptjs` verifies the current password, **Then** the new hash is saved, `tokenVersion` is incremented, and fresh auth cookies are issued for the current session while older sessions are invalidated.
  - **Given** I click **Sign Out All Devices**, **When** `POST /api/v1/auth/logout-all` runs, **Then** `tokenVersion` increments, cookies clear, and local query/builder state resets cleanly.
  - **Given** I confirm permanent account deletion with my current password via `DELETE /api/v1/users/me`, **When** the request succeeds, **Then** my `User`, owned `Cv`, `UsageQuota`, and uploaded CV photo files are deleted and I am logged out.

---

### Epic 5 — Server-Side Puppeteer A4 PDF Export & Quotas (Sprint 5) `[PLANNED]`

#### US-501: Download Exact-Parity ATS-Friendly A4 PDF
> **As an** Authenticated User,  
> **I want to** export my resume as an A4 PDF directly from the Builder toolbar,  
> **So that** I receive a recruiter-ready, text-selectable ATS document matching my live preview.

- **Priority:** High | **Status:** Planned (Sprint 5)
- **Acceptance Criteria:**
  - **Given** I click **Export PDF** on a cloud CV I own, **When** `POST /api/v1/cvs/:id/export/pdf` runs, **Then** Puppeteer renders `@nexcv/shared` `renderCvHtml` to A4 PDF with selectable text, embedded fonts/photo, and streams the PDF download.
  - **Given** Puppeteer renders HTML, **When** page rendering runs, **Then** outbound external network requests are blocked (SSRF protection), strict timeouts apply, and Chromium pages are always closed in `try/finally`.

#### US-502: Enforce & Display Monthly PDF Export Quota
> **As a** Platform Operator & Authenticated User,  
> **I want** monthly PDF exports tracked atomically per user and shown in the UI,  
> **So that** server resources are protected from abuse and I know how many exports remain this month.

- **Priority:** High | **Status:** Planned (Sprint 5)
- **Acceptance Criteria:**
  - **Given** I export a PDF successfully, **When** the server increments `UsageQuota.pdfExportCount` atomically for the current `monthKey`, **Then** remaining quota metadata is returned and displayed in the Builder toolbar.
  - **Given** I have reached my monthly PDF export limit, **When** I attempt another export, **Then** the API returns `429 Too Many Requests` with a clear limit-reached message in the UI.

---

### Epic 6 — Gemini AI Career Assistant & AI Quotas (Sprint 6) `[PLANNED]`

#### US-601: Generate Tailored Professional Summary with Preview-Before-Apply
> **As an** Authenticated User,  
> **I want** an inline AI assistant in the Summary section that drafts a concise professional summary from my role and skills,  
> **So that** I can overcome writer's block while keeping full editorial control.

- **Priority:** High | **Status:** Planned (Sprint 6)
- **Acceptance Criteria:**
  - **Given** I trigger AI Summary generation inside `SummarySectionForm`, **When** `POST /api/v1/ai/summary` calls Google Gemini server-side (`GEMINI_API_KEY` never exposed to client), **Then** a suggested summary is displayed in a preview diff panel with **Apply** and **Discard** buttons.
  - **Given** I click **Discard**, **When** the panel closes, **Then** my existing summary text remains untouched.

#### US-602: Enhance Experience Bullet Points with Impact Metrics
> **As an** Authenticated User,  
> **I want** to polish rough job-responsibility bullets into strong, ATS-friendly achievement statements,  
> **So that** my Work Experience section stands out to recruiters.

- **Priority:** High | **Status:** Planned (Sprint 6)
- **Acceptance Criteria:**
  - **Given** I select an experience entry in `ExperienceSectionForm` and invoke AI Bullet Enhance, **When** `POST /api/v1/ai/bullets` responds, **Then** I can inspect the improved bullets side-by-side before applying them.
  - **Given** input exceeds strict Zod length limits or my monthly `aiSummaryCount`/`aiBulletsCount` quota is exhausted, **When** I submit the request, **Then** the API rejects it cleanly (`400` or `429`) with actionable UI feedback.

---

### Epic 7 — Consumer Landing Page Redesign & Responsive Polish (Sprint 7) `[PLANNED]`

#### US-701: Consumer-Ready Product Landing Page
> **As a** First-Time Visitor,  
> **I want** a clean, persuasive landing page showcasing real resume templates, interactive preview visuals, and a 3-step workflow instead of developer diagnostics,  
> **So that** I immediately trust the product and know how to start building my CV.

- **Priority:** High | **Status:** Planned (Sprint 7)
- **Acceptance Criteria:**
  - **Given** I visit `/`, **When** the page loads, **Then** developer diagnostic cards (`HealthStatusCard`, token swatches, dummy studio settings) are removed for public users and replaced with a consumer hero, template showcase, and clear CTAs.
  - **Given** I view the Header on desktop or mobile, **When** I am not in dev/admin diagnostic mode, **Then** internal latency badges (`API 22ms`) are hidden and navigation offers clear Dashboard, Builder, and Auth actions.

#### US-702: Responsive Tablet & Mobile Builder Ergonomics
> **As a** Mobile or Tablet Job Seeker,  
> **I want** smooth switching between the Editor and Live A4 Preview on smaller screens,  
> **So that** I can review and tweak my resume comfortably without broken layouts or horizontal overflow.

- **Priority:** Medium | **Status:** Planned (Sprint 7)
- **Acceptance Criteria:**
  - **Given** I open `/builder` on a mobile or tablet viewport, **When** I switch between Edit and Preview modes, **Then** controls, forms, modals, and the scaled A4 preview fit cleanly without overlapping or clipping.

---

### Epic 8 — Accessibility, E2E Quality, Security & Production Go-Live (Sprints 8–9) `[PLANNED]`

#### US-801: WCAG 2.2 AA Accessibility Conformance
> **As a** Job Seeker Using Keyboard Navigation or Assistive Technology,  
> **I want** accessible focus order, contrast ratios, ARIA labels, and modal focus traps across all screens,  
> **So that** I can build and export my resume independently without barriers.

- **Priority:** High | **Status:** Planned (Sprint 8)
- **Acceptance Criteria:**
  - **Given** I navigate Landing, Auth, Dashboard, Builder, and Admin views using only a keyboard, **When** I tab through interactive controls and dialogs, **Then** focus indicators remain visible, modals trap and restore focus properly, and automated WCAG 2.2 AA audits report zero critical violations.

#### US-802: Automated E2E Smoke Coverage & Performance Budgets
> **As an** Engineering Team,  
> **I want** Playwright E2E tests covering the end-to-end user journey plus route-level code splitting and indexed MongoDB queries,  
> **So that** regressions are caught before release and the app loads quickly.

- **Priority:** High | **Status:** Planned (Sprint 8)
- **Acceptance Criteria:**
  - **Given** the Playwright E2E suite runs, **When** it executes Guest → Register/Login → Create/Edit/Autosave → Template Switch → Photo Upload → PDF Export → AI Assist → Admin Portal, **Then** all critical paths pass deterministically.

#### US-803: Security Audit, CI/CD Pipeline & Controlled Production Release
> **As a** Product Owner / DevOps Engineer,  
> **I want** an OWASP Top 10 security review, GitHub Actions CI, Docker containerization, and strict startup env validation,  
> **So that** NexCV deploys reproducibly and securely from `dev` to `main`.

- **Priority:** High | **Status:** Planned (Sprint 9)
- **Acceptance Criteria:**
  - **Given** a pull request is opened against `dev` or `main`, **When** GitHub Actions CI runs, **Then** `typecheck`, `lint`, `test`, and `build` must all pass before merge.
  - **Given** the server starts with missing required production env variables, **When** boot validation runs, **Then** it fails fast with an explicit diagnostic message without exposing secrets.
