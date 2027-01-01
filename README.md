# NIMO-DECK: Personal Development Operating System

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Architecture: Modular Monorepo](https://img.shields.io/badge/Architecture-Modular%20Monorepo-orange.svg)](#monorepo-structure)
[![TypeScript: 5.x](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg)](https://www.typescriptlang.org/)
[![React: 19](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)
[![Electron](https://img.shields.io/badge/Electron-Desktop-47848F.svg)](https://www.electronjs.org/)

**NIMO-DECK** is an enterprise-grade Personal Development Operating System designed to unify multi-repository software development, local filesystem monitoring, autonomous Git orchestration, Google Drive disaster recovery, and multi-model AI project intelligence into a single developer desktop and web control plane.

> [!IMPORTANT]
> **Desktop-First Application (Full Runtime Requires Local Workstation):**
> NIMO-DECK's core operating system capabilities—Chokidar local filesystem monitoring, local Git CLI automation, embedded SQLite (`better-sqlite3`), local Content-Addressed Vault snapshots (`~/.nimo-deck/`), Windows Credential Manager integration, and NSIS `.exe` packaging—are **desktop-only** and run natively inside the Electron Desktop App (`apps/desktop`, Windows 10/11 primary target).
>
> **Web / Vercel Deployment Scope (`apps/web`):** Serverless/static hosts such as Vercel **cannot** execute local Git processes, filesystem watchers, or embedded SQLite. Deploying this repository to Vercel builds and serves the **React 19 Web Command Center UI** (`apps/web/dist/client` via [`vercel.json`](vercel.json)) in **Interactive Demo/Preview Mode** (`MockDashboardTransport`) by default, or connects to a self-hosted `DeckWebServer` via `?api=<url>&token=<token>`.

---

## 1. Executive Summary & Vision

Software engineers frequently juggle dozens of active repositories, scattered documentation, divergent local branches, unsynced scratch files, and manual backup routines. Traditional tools either focus solely on remote repository management (GitHub/GitLab) or cloud backups (Google Drive/Dropbox), leaving a chaotic gap on the local workstation.

**NIMO-DECK solves this by acting as the unified operating system for your developer environment:**
- **Zero-Friction Git Automation:** Observes file mutations in real time, intelligently groups changes, creates conventional commits with AI-generated or heuristic context, and safely synchronizes with remotes without risking uncommitted work or secret leakage.
- **Two-Tier Disaster Recovery:** Treats GitHub as the canonical source for version-controlled code while maintaining structured, versioned snapshots and documentation mirrors on Google Drive with strict loop prevention.
- **Continuous AI Intelligence:** Passively analyzes repository topologies, commit streams, architectural patterns, technical debt, and missing documentation across all your projects—synthesizing actionable, fact-grounded development roadmaps.
- **Unified Command Center:** Provides an Electron + React 19 desktop cockpit and web dashboard featuring a dark-mode developer-first user experience.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph LocalWorkstation["Local Workstation / Windows Environment"]
        FS[Project Directories & Filesystem]
        
        subgraph DeckSync["DECK SYNC Daemon"]
            Watcher[Chokidar File Watcher]
            Batcher[Debounce & Change Grouper]
            Safety[Secret & Pattern Filter]
            GitEngine[Git CLI Execution Wrapper]
        end

        subgraph DeckCore["DECK CORE Engine"]
            Orchestrator[Service Orchestrator & State Machine]
            IPC[IPC & Event Bus Gateway]
            LocalDB[(Embedded SQLite DB)]
        end

        subgraph DeckDashboard["DECK DASHBOARD"]
            ElectronHost[Electron Main / Preload]
            Renderer[React 19 / Tailwind CSS UI]
        end

        subgraph DeckVault["DECK VAULT"]
            AuditLogs[Cryptographic Audit Trail]
            Snapshots[Local Delta Snapshots]
        end
    end

    subgraph ExternalServices["External Cloud & AI Providers"]
        GitHubAPI[GitHub REST & GraphQL API / Webhooks]
        GDriveAPI[Google Drive v3 API / OAuth 2.0]
        OpenRouterAPI[OpenRouter / Multi-LLM Gateway]
        PostgresDB[(Optional Remote PostgreSQL)]
    end

    FS -->|File Events| Watcher
    Watcher --> Batcher
    Batcher --> Safety
    Safety --> GitEngine
    GitEngine -->|Status & Diff| Orchestrator
    
    Orchestrator <--> LocalDB
    Orchestrator <--> AuditLogs
    Orchestrator <--> Snapshots
    
    Orchestrator <-->|IPC / WebSockets| ElectronHost
    ElectronHost <--> Renderer

    Orchestrator -->|Push / Pull / PRs| GitHubAPI
    Orchestrator -->|Snapshots & Mirrors| GDriveAPI
    Orchestrator -->|Prompts & Code Analysis| OpenRouterAPI
    LocalDB -.->|Sync Metadata| PostgresDB
```

---

## 3. Core Modules

| Module | Identifier | Primary Responsibilities |
| :--- | :--- | :--- |
| **DECK CORE** | `@nimo-deck/core` | Application lifecycle, configuration management, state machines, event bus, IPC contracts, and plugin/adapter registries. |
| **DECK SYNC** | `@nimo-deck/sync` | High-efficiency Windows file system watcher (Chokidar), change grouping, secret scanning, debounced commits, safe pull/merge rebase logic, and repo health monitoring. |
| **DECK GITHUB** | `@nimo-deck/github` | GitHub REST/GraphQL integration, repository auto-discovery, branch/tag synchronization, issue/PR management, and webhook ingress. |
| **DECK DRIVE** | `@nimo-deck/drive` | Google Drive v3 OAuth 2.0 integration, non-conflicting snapshot generation, SHA-256 fingerprinting, documentation mirroring, and disaster restore engine. |
| **DECK INTELLIGENCE** | `@nimo-deck/intelligence` | Multi-provider AI interface (OpenRouter, Gemini, OpenAI, Claude, Ollama), AST parsing, repository summarization, technical debt audits, and roadmap generators. |
| **DECK VAULT** | `@nimo-deck/vault` | Immutable append-only audit trail, local snapshot storage, changelog extraction, and safe rollback orchestration. |
| **DECK DASHBOARD** | `@nimo-deck/dashboard` | React 19 + Electron cross-platform UI, high-performance virtualized file tree, diff viewer, activity timeline, and system configuration. |
| **DECK SHARED** | `@nimo-deck/shared` | Universal TypeScript schemas (Zod), shared interfaces, cryptographic helpers, and IPC channel constants. |

---

## 4. Key Guarantees & Safety Principles

1. **Non-Destructive Git Workflows:**
   - **Never overwrite uncommitted changes:** Stash or abort on conflict.
   - **Never force-push automatically:** Force-push requires manual override with typed confirmation.
   - **Never commit secrets:** Integrated entropy scanner and regex detector block `.env`, credentials, SSH keys, certificates, and build artifacts before staging.
2. **Deterministic Cloud Separation:**
   - GitHub is the sole source of version-controlled truth.
   - Google Drive is used exclusively for compressed snapshots, release artifacts, and documentation mirrors.
   - Loop-prevention via embedded cryptographic manifest signatures (`deck-sync-manifest.json`).
3. **Fact-Grounded AI Advisory:**
   - AI outputs are clearly demarcated as `VERIFIED_FACT` or `HYPOTHESIS`.
   - The AI engine is read-only and **never silently modifies source code**.
4. **Security by Default:**
   - Credentials stored in Windows Credential Manager / OS Keychain via `keytar`.
   - Zero credential leakage to the frontend renderer.
   - Sandboxed filesystem boundaries preventing path traversal outside declared project roots.

---

## 5. Monorepo Structure

```
NIMO-DECK/
├── apps/
│   ├── desktop/                 # Primary Electron desktop app, preload bridge, IPC gateway & Windows installer
│   ├── web/                     # Browser React 19 command center (Vite client) & local JSON-RPC server
│   └── cloud-backend/           # Self-hosted control plane & multi-device federation server
├── docs/                        # Formal architecture & system specifications
├── packages/
│   ├── core/                    # Core orchestration, SQLite Drizzle ORM & lifecycle service
│   ├── sync/                    # File watcher & Git synchronization daemon
│   ├── github/                  # GitHub API adapter & webhook processor
│   ├── drive/                   # Google Drive OAuth & snapshot backup engine
│   ├── intelligence/            # Multi-provider LLM analysis engine
│   ├── vault/                   # History vault, audit logs & recovery manager
│   ├── dashboard/               # Shared React 19 UI, design system & transport contracts
│   └── shared/                  # Common TypeScript types, Zod schemas & utils
├── scripts/                     # Windows Authenticode signing & Smart App Control verification scripts
├── tests/                       # End-to-end acceptance, security & signing pipeline test suites
├── package.json                 # Monorepo root configuration (npm workspaces)
├── tsconfig.base.json           # Base TypeScript configuration
├── vercel.json                  # Vercel static web preview build configuration (apps/web/dist/client)
├── vitest.config.ts             # Vitest monorepo test configuration
├── .gitignore                   # Enterprise ignore rules (blocks .env, keys, certs, sqlite)
└── README.md                    # Project overview, setup, usage, and deployment status
```

---

## 6. Comprehensive Technical Documentation

Explore the detailed architecture specifications in the `docs/` directory:

- 🚀 [**Production & Hardening (docs/PRODUCTION.md)**](docs/PRODUCTION.md): Production lifecycle, Windows packaging, logger, and classification audit.
- 🌐 [**Multi-Device Federation (docs/MULTI-DEVICE.md)**](docs/MULTI-DEVICE.md): Device registration, cryptographic signatures, and network security boundaries.
- 📦 [**Deployment Guide (docs/DEPLOYMENT.md)**](docs/DEPLOYMENT.md): Building Windows installers (.exe), Vercel static web preview, self-hosted web server, and cloud deployment.
- 💻 [**Installation Guide (docs/INSTALLATION.md)**](docs/INSTALLATION.md): Step-by-step setup, directory layout, and upgrade procedures.
- ✅ [**Acceptance & Security Tests (docs/ACCEPTANCE-TESTS.md)**](docs/ACCEPTANCE-TESTS.md): 14-step end-to-end lifecycle verification and security test results.
- 🎛️ [**Dashboard System (docs/DASHBOARD.md)**](docs/DASHBOARD.md): React 19 command center, design system tokens, 11 views, and 9 workspace tabs.
- 🖥️ [**Desktop Architecture (docs/DESKTOP.md)**](docs/DESKTOP.md): Electron main process, context-isolated preload, and IPC gateway.
- 🌐 [**Web Application (docs/WEB-APPLICATION.md)**](docs/WEB-APPLICATION.md): Browser dashboard, authenticated JSON-RPC transport, and standalone preview mode.
- 🔐 [**Vault & Recovery (docs/VAULT.md)**](docs/VAULT.md): Content-addressed storage (CAS), cryptographic SHA-256 audit chaining, and disaster recovery.
- 📐 [**System Architecture (docs/ARCHITECTURE.md)**](docs/ARCHITECTURE.md): Deep-dive into C4 diagrams, inter-process communication, and modular adapter patterns.
- 🔄 [**Sync Engine Specification (docs/SYNC-ENGINE.md)**](docs/SYNC-ENGINE.md): Chokidar grouping algorithms, commit debouncing, conflict resolution, and health diagnostics.
- 🗄️ [**Database & State Management (docs/DATABASE.md)**](docs/DATABASE.md): SQLite edge database and PostgreSQL hybrid schema definitions with Drizzle ORM.
- 🛡️ [**Security & Threat Model (docs/SECURITY.md)**](docs/SECURITY.md): STRIDE threat analysis, keytar secret isolation, and pre-commit scanning.
- 🧠 [**AI Intelligence Engine (docs/AI-INTELLIGENCE.md)**](docs/AI-INTELLIGENCE.md): Multi-LLM provider integration, AST parsing, confidence scoring, and fact-vs-hypothesis rules.
- 🗺️ [**Engineering Implementation Roadmap (docs/ROADMAP.md)**](docs/ROADMAP.md): Step-by-step phased roadmap from monorepo scaffolding to production release.

---

## 7. Prerequisites & Setup

### Prerequisites
- **Node.js**: v20.0.0 or higher (recommended: v22 LTS)
- **npm**: v10.0.0 or higher
- **Git**: v2.40+ installed on system `PATH`
- **OS**:
  - **Windows 10/11 (x64)**: Primary target for Electron packaging (`.exe` NSIS installer / portable binary) and PowerShell Authenticode signing (`scripts/sign-binaries.ps1`, `scripts/verify-signatures.ps1`).
  - **macOS / Linux**: Supported for monorepo development, building, linting, web preview, and running all non-Windows tests.

### Local Setup & Verification
```bash
# 1. Clone the repository
git clone https://github.com/manav193/NIMO-DECK.git
cd NIMO-DECK

# 2. Install monorepo dependencies
npm ci

# 3. Build all workspaces (packages, desktop bundles, web server + web Vite client, cloud backend)
npm run build

# 4. Run typecheck, lint, and test suites
npm run typecheck
npm run lint
npm test
```

> [!NOTE]
> On Linux/macOS, `tests/code-signing-pipeline.test.ts` includes one Windows PowerShell check (`scripts/verify-signatures.ps1`) that requires Windows PowerShell. All other test suites run cross-platform.

### Environment Variables (Never Commit Secrets)
Do **not** commit `.env`, API tokens, OAuth secrets, or code-signing certificates (`.pfx`, `.p12`, `.key`, `.pem`)—these are blocked by `.gitignore` and `@nimo-deck/sync`. Configure them locally or in your host's secret manager:

| Target | Variables | Purpose |
| :--- | :--- | :--- |
| **Web Server (`apps/web`)** | `PORT` (default `3000`), `DECK_AUTH_TOKEN` | HTTP listening port and Bearer token for `/api/deck/rpc` |
| **Cloud Control Plane (`apps/cloud-backend`)** | `CLOUD_PORT` (default `4000`), `DECK_MASTER_PASSWORD`, `DECK_JWT_SECRET`, `DATABASE_URL` | Federation server port, admin pairing secret, JWT signing key, optional PostgreSQL URL |
| **Windows Signing (`apps/desktop`)** | `CSC_LINK`, `CSC_KEY_PASSWORD` (or `CSC_THUMBPRINT` / `CSC_NAME`), `TIMESTAMP_SERVER_URL` | Commercial CA Authenticode certificate injection for Smart App Control compliance |

---

## 8. Usage

### A. Desktop Application (Primary Mode)
Run the full local Personal Development OS with Electron, Chokidar file watching, Git automation, local SQLite (`~/.nimo-deck/nimo-deck.sqlite`), and local Vault (`~/.nimo-deck/vault`):

```bash
# Build main process, preload bridge, and Vite renderer
npm run build:desktop

# Launch Electron desktop app
npm start --workspace=@nimo-deck/desktop
```

To build Windows release installers (`.exe` NSIS setup + portable executable in `apps/desktop/release/`):
```bash
npm run build
npm run package:win

# Optional: Sign and verify PE binaries on Windows with a commercial CA certificate
npm run sign:binaries
npm run verify:signatures
```

### B. Web Command Center (`apps/web`)
#### 1. Local Vite Dev Server / Static Preview
```bash
# Interactive development server (defaults to MockDashboardTransport demo mode)
npm run dev:web

# Or build and preview the production static bundle (apps/web/dist/client)
npm run build:web
npm run preview --workspace=@nimo-deck/web
```

#### 2. Self-Hosted Web UI + Local JSON-RPC Backend
`DeckWebServer` serves `/health`, authenticated `POST /api/deck/rpc`, and the bundled React 19 UI (when `apps/web/dist/client` has been built):
```bash
npm run build --workspace=@nimo-deck/web
PORT=3000 DECK_AUTH_TOKEN=your-secret-token npm start --workspace=@nimo-deck/web
```
Then open:
- **Live Backend Mode:** `http://localhost:3000/?mock=false&token=your-secret-token` (or connect from any static deployment via `?api=http://localhost:3000&token=your-secret-token`)
- **Interactive Demo Mode:** `http://localhost:3000/?mock=true` (also the default on static hosts with no backend configured)

### C. Cloud Control Plane (`apps/cloud-backend`)
```bash
npm run build --workspace=@nimo-deck/cloud-backend
CLOUD_PORT=4000 DECK_MASTER_PASSWORD=your-passphrase DECK_JWT_SECRET=your-32-byte-hex npm start --workspace=@nimo-deck/cloud-backend
```

### Key Command Center Shortcuts & Navigation
- **`Ctrl+K` / `Cmd+K`**: Open the global Command Palette for fuzzy navigation and actions.
- **11 Primary Views**: Overview, Projects, Repository Explorer, Activity Timeline, GitHub Sync, Google Drive, AI Intelligence, Roadmaps, Project History, Vault & Recovery, and Settings.
- **9 Project Workspace Tabs**: Overview, Repository, Activity, Intelligence, Roadmap, Documentation, History, Snapshots, and Settings.

---

## 9. Deployment & Desktop Status

| Target | Workspace | Deployment Model | Status & Scope |
| :--- | :--- | :--- | :--- |
| **Desktop App (Primary)** | `apps/desktop` (`@nimo-deck/desktop`) | Electron desktop app / Windows NSIS & Portable `.exe` | **Desktop-only full runtime.** Required for Chokidar local file watching, local Git CLI automation, embedded SQLite (`better-sqlite3`), local CAS Vault, and OS keychain/credential storage. |
| **Web Command Center (Static UI)** | `apps/web` (`@nimo-deck/web`) | Vercel static SPA via [`vercel.json`](vercel.json) (`npm run build:web` → `apps/web/dist/client`) | **Web preview & remote UI.** Runs in Interactive Preview Mode (`MockDashboardTransport`) by default on static hosts; connect a live self-hosted backend using `?api=<url>&token=<token>`. |
| **Self-Hosted Web Backend** | `apps/web` (`DeckWebServer`) | Local workstation or Node.js host | Serves `/health`, `POST /api/deck/rpc`, and built static UI backed by local SQLite. Not suitable for stateless serverless functions. |
| **Cloud Control Plane** | `apps/cloud-backend` (`@nimo-deck/cloud-backend`) | Docker / VPS / Container host | Multi-device federation, JWT session rotation, and device pairing (`docs/DEPLOYMENT.md`). |

### Vercel Deployment Notes
- Root [`vercel.json`](vercel.json) configures Vercel to run `npm run build:web` and publish `apps/web/dist/client` with SPA rewrites, resolving the `STATIC_BUILD_NO_OUT_DIR` (`No Output Directory named "public"`) build failure on monorepo root deployments.
- Full local workstation features (filesystem watching, Git automation, SQLite, Vault, Windows code signing) are **not applicable** to Vercel serverless/static hosting and remain exclusively in the Electron Desktop App (`apps/desktop`).

---

## 10. License

Copyright © 2026 Manav Patel (`manav193`). Distributed under the MIT License.
