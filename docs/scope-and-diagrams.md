# NexCV (`nexcv-mern`) — Scope & Architecture Diagrams

> **Companion Plan:** [../plan.md](../plan.md)  
> **Purpose:** Visual boundaries for **In-Scope vs. Out-of-Scope**, system architecture, data model relationships, and core runtime/sync flows.

---

## 1. In-Scope vs. Out-of-Scope Boundary Diagram

```mermaid
flowchart LR
    subgraph IN["IN-SCOPE (NexCV v2 — Sprints 0 to 9)"]
        direction TB
        IN1["Guest Local Studio Mode (localStorage Drafts — Sprint 1)"]
        IN2["JWT httpOnly Cookie Auth (Register, Login, Refresh, Logout — Sprint 2)"]
        IN3["9-Section Structured CV Builder & Live A4 Preview (Sprint 1)"]
        IN4["Single Shared Zod + HTML/CSS Renderer (@nexcv/shared — Sprint 0)"]
        IN5["MongoDB CV CRUD & Resilient Per-Draft Autosave (Sprint 2)"]
        IN6["Starter Template Seeding & Admin Template Studio (Sprint 3)"]
        IN7["Validated Profile Photo Uploads (Sprint 4)"]
        IN8["Server-Side Puppeteer A4 ATS PDF Export & Quotas (Sprint 5)"]
        IN9["Gemini AI Summary & Bullet Assist + Monthly Quotas (Sprint 6)"]
        IN10["Consumer Landing Redesign, WCAG 2.2 AA, E2E & Go-Live (Sprints 7–9)"]
    end

    subgraph OUT["OUT-OF-SCOPE (Explicit Non-Goals for v2)"]
        direction TB
        OUT1["Billing, Subscriptions & Payment Gateways (Stripe/PayHere)"]
        OUT2["Real-Time Multi-User Collaborative Editing (CRDT/WebSockets)"]
        OUT3["DOCX / LaTeX / Google Docs Native Export"]
        OUT4["Job Board Scraping, Auto-Apply & Recruiter ATS Portal"]
        OUT5["Third-Party OAuth / SSO / Enterprise SAML"]
        OUT6["Native iOS / Android Mobile Apps"]
        OUT7["Hardcoded Static CV Templates in Client Bundle"]
        OUT8["Cover Letter & Portfolio Website Builder"]
    end

    IN -. "Strict v2 Product Boundary" .- OUT
```

### Scope Decision Matrix

| Area | In-Scope (v2) | Out-of-Scope (Deferred / Non-Goal) |
| :--- | :--- | :--- |
| **Authoring** | 9 structured resume sections, section ordering/visibility, design tokens, live A4 preview | Free-form drag-and-drop canvas (Canva-style), cover letters, portfolio sites |
| **Templates** | Dynamic HTML/CSS templates stored and versioned in MongoDB; Admin CRUD API | Hardcoded React/HTML templates in client code; public user template marketplace |
| **Auth & Accounts** | Email + password auth, `bcryptjs`, httpOnly access/refresh JWT cookies, `user`/`admin` roles | OAuth social logins (Google/LinkedIn/GitHub), SAML/SSO, team workspaces |
| **Persistence & Sync** | Guest `localStorage` drafts + authenticated MongoDB CRUD with debounced autosave & retry | Real-time multi-cursor collaboration, offline CRDT conflict merging |
| **Export** | Server-side Puppeteer A4 PDF with exact preview parity & selectable ATS text | DOCX, LaTeX, PNG/SVG image export, public hosted resume links |
| **AI Features** | Gemini AI summary drafting & experience bullet improvement with monthly quotas | Full job-description auto-tailoring pipelines, interview coaching, LinkedIn scraping |
| **Monetization** | Monthly `UsageQuota` tracking model (`pdfExportCount`, `aiSummaryCount`, `aiBulletsCount`) | Stripe/payment processing, invoicing, subscription tier checkout |

---

## 2. High-Level System Architecture Diagram

```mermaid
flowchart TB
    subgraph CLIENT["Client SPA (@nexcv/client — React 18 + Vite + Tailwind v4)"]
        UI["Pages: StudioHome, Login/Register, Dashboard, Split-Pane Builder"]
        TQ["TanStack Query Cache (auth, cvs, templates)"]
        ZS["Zustand Store (cvBuilderStore + Guest localStorage)"]
        SYNC["useBuilderSync + Per-Draft Sync Queue"]
        PREV["LiveA4Preview (iframe / shared HTML renderer)"]
    end

    subgraph SHARED["Shared Package (@nexcv/shared)"]
        ZOD["Zod Schemas (CV, Auth, Template, API)"]
        REND["renderCvHtml + sanitizeHtml Engine"]
    end

    subgraph SERVER["Backend API (@nexcv/server — Express + TypeScript)"]
        MW["Middleware: Helmet, CORS, RateLimit, CookieParser, Zod Validate, JWT Auth"]
        RT["Routes: /health, /auth, /cvs, /templates, /admin/templates"]
        SVC["Services: AuthService, CvService, TemplateService"]
        PDF["Sprint 5: Puppeteer PDF Export Service + Quota Guard"]
        AI["Sprint 6: Gemini AI Service + Quota Guard"]
        REPO["Repositories: User, Cv, Template, UsageQuota"]
    end

    subgraph DATA["Persistence & External Services"]
        MONGO[("MongoDB (users, cvs, templates, usagequotas)")]
        FS[("Local Uploads Storage (Sprint 4)")]
        GEMINI["Google Gemini API (Sprint 6)"]
    end

    UI --> TQ
    UI --> ZS
    UI --> SYNC
    SYNC --> ZS
    SYNC --> TQ
    PREV --> REND
    UI --> ZOD

    TQ -->|HTTPS + httpOnly Cookies| MW
    SYNC -->|PATCH / GET /cvs| MW
    MW --> RT
    RT --> SVC
    RT -.-> PDF
    RT -.-> AI
    SVC --> REPO
    SVC --> ZOD
    PDF --> REND
    AI --> GEMINI
    PDF -.-> FS
    REPO --> MONGO
```

---

## 3. Data Model Overview (MongoDB Collections)

```mermaid
erDiagram
    USER ||--o{ CV : owns
    USER ||--o{ USAGE_QUOTA : tracks
    TEMPLATE ||--o{ CV : "styled by (templateSlug)"

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string role
        Date createdAt
    }

    CV {
        ObjectId _id PK
        ObjectId userId FK
        string title
        string templateSlug
        object design
        object content
        Date updatedAt
    }

    TEMPLATE {
        ObjectId _id PK
        string slug UK
        string name
        string html
        string css
        number version
        boolean isActive
    }

    USAGE_QUOTA {
        ObjectId _id PK
        ObjectId userId FK
        string monthKey
        number aiSummaryCount
        number aiBulletsCount
        number pdfExportCount
    }
```

---

## 4. Authenticated Edit, Sync & Auth-Transition Flow (Sprint 2 Target)

```mermaid
sequenceDiagram
    actor User
    participant Builder as BuilderPage / BuilderToolbar
    participant Sync as useBuilderSync + builderSyncQueue
    participant Store as Zustand Store
    participant Query as TanStack Query ['cvs']
    participant API as Express /api/v1/cvs

    User->>Builder: Edit CV field (revision N)
    Builder->>Store: Mutate active draft (editRevision++)
    Sync->>Sync: Debounce 800ms (tag snapshot with userId)
    Sync->>Store: setSyncStatus('saving')
    Sync->>API: PATCH /api/v1/cvs/:id (serialized per draft)

    alt PATCH succeeds
        API-->>Sync: 200 OK (updated CvDocument)
        Sync->>Query: setQueriesData + invalidateQueries(['cvs'])
        Sync->>Store: setSyncStatus('saved')
    else PATCH fails (network / server error)
        API-->>Sync: Error
        Sync->>Sync: Retain snapshot in failedSaves
        Sync->>Store: setSyncStatus('error') (if active & no newer edit)
        User->>Builder: Click "Sync retry needed" button
        Builder->>Sync: retrySave()
        Sync->>API: Re-enqueue & PATCH /api/v1/cvs/:id
    end

    alt Route switch (:idA -> :idB -> :idA)
        Sync->>Sync: Flush pending :idA & waitForDraft(:idA)
        Sync->>API: GET /api/v1/cvs/:idA (after in-flight PATCH settles)
    else Logout or Account Switch
        Sync->>Sync: Clear timers, queuedSaves, failedSaves (abort stale PATCH)
        Query->>Query: removeQueries(['cvs'])
        Store->>Store: resetToLocalDrafts()
    end
```

---

## 5. Sprint Delivery Dependency Flow (Sprints 0–9)

```mermaid
flowchart LR
    S0["Sprint 0: Monorepo & Shared Engine (Done)"] --> S1["Sprint 1: UI Kit & Local Builder (Done)"]
    S1 --> S2["Sprint 2: MongoDB, Auth & Sync Hardening (Done)"]
    S2 --> S3["Sprint 3: Template Seeding & Admin Studio"]
    S3 --> S4["Sprint 4: Profile Photo Uploads"]
    S4 --> S5["Sprint 5: Puppeteer PDF Export & Quotas"]
    S5 --> S6["Sprint 6: Gemini AI Assistant & Quotas"]
    S6 --> S7["Sprint 7: Consumer Landing & UI/UX Polish"]
    S7 --> S8["Sprint 8: WCAG 2.2 AA, E2E & Perf"]
    S8 --> S9["Sprint 9: Security Audit, CI/CD & Go-Live"]
```
