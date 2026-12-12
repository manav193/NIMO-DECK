# NIMO-DECK — Microsoft Store Listing & MSIX Distribution Specification

This document provides the complete specification, metadata, privacy policy, and step-by-step procedures for distributing **NIMO-DECK** through the Microsoft Store as a **completely free** personal development operating system.

---

## 1. Product Policy & Free Distribution Model

NIMO-DECK is distributed under an unwavering **Free & Open Access** model:

- **Base Price:** **$0.00 (Free)** across all international markets and regions.
- **In-App Purchases:** **None.** Every feature is unlocked and fully functional from the first launch.
- **Subscriptions:** **None.** No mandatory recurring fees, licenses, or paywalls.
- **Local-First Freedom:** The application functions fully offline without account creation or cloud dependencies.

---

## 2. Store Listing Metadata

### Product Identification
- **App Name:** `NIMO-DECK`
- **Short Name:** `NIMODECK`
- **Primary Category:** `Developer Tools`
- **Subcategory:** `Utilities` / `Development & IT`
- **Content Rating:** `Everyone / PEGI 3` (no violent, adult, or objectionable content)

### Short Description (Max 255 characters)
> NIMO-DECK is a free, local-first Personal Development Operating System unifying workspace repositories, automatic Git synchronization, Google Drive backup, tamper-evident audit logs, and AI intelligence into one developer command center.

### Full Feature Description
> **NIMO-DECK: The Personal Development Operating System for Software Engineers**
>
> Transform how you manage, sync, audit, and understand your codebases. NIMO-DECK unites every stage of your local development workflow into a unified, privacy-respecting desktop application.
>
> **Core Subsystems:**
>
> • **Workspace Onboarding & Multi-Repository Discovery:** Automatically scan local directories (including OneDrive, GitHub trees, and custom roots) to detect Git repositories, remotes, branches, and untracked changes.
>
> • **Intelligent Sync & Secret Quarantine:** Real-time file observation with pre-commit secret detection (Shannon entropy analysis and regex heuristic scanning) preventing accidental credential leaks before commits are created.
>
> • **DECK VAULT (Tamper-Evident History & Safe Recovery):** Append-only cryptographic audit chain linked with SHA-256 hashes. Capture content-addressed differential snapshots of your projects and restore files with single-click safety checkpoints.
>
> • **Multi-Device & Cloud Resilience:** Seamless bidirectional integration with GitHub APIs and Google Drive revision mirroring. Protect documentation, artifacts, and codebase states in multi-device environments.
>
> • **Provider-Agnostic Codebase Intelligence:** Multi-provider AI interface supporting Google Gemini, Claude, OpenAI, OpenRouter, and local Ollama models with secure credential storage and token tracking.
>
> • **Modern Dark Command Center:** High-performance desktop UI built with React and Electron, featuring real-time activity timelines, visual changelog generators, and repository explorers.
>
> **Security & Privacy by Design:**
> • 100% Local-first data architecture.
> • All databases and project indexes reside exclusively on your machine (`%USERPROFILE%\.nimo-deck\`).
> • Zero third-party telemetry, behavioral tracking, or analytics.
> • Complete data sovereignty — uninstalling or upgrading preserves your local data.

### Search Keywords
`developer tools`, `git`, `github`, `workspace`, `monorepo`, `audit`, `disaster recovery`, `drive backup`, `sqlite`, `code intelligence`, `vault`, `developer dashboard`

---

## 3. Official Privacy Policy

```markdown
# Privacy Policy for NIMO-DECK

Effective Date: November 2026

1. Overview
NIMO-DECK ("the Application") is a local-first desktop application designed with strict privacy and data sovereignty principles. We believe your source code, development history, and configuration belong solely to you.

2. Data Collection and Transmission
- Zero Telemetry: NIMO-DECK does not collect, track, or transmit usage statistics, analytics, crash dumps, or user telemetry to any external servers.
- Local Storage: All application databases, project snapshots, configuration settings, and audit logs are stored locally on your device in your user directory (%USERPROFILE%\.nimo-deck\).
- Source Code Privacy: Your source code, Git commits, and file contents never leave your device unless you explicitly configure remote synchronization with services you own (such as your personal GitHub account or Google Drive).

3. Third-Party Integrations
- GitHub & Google Drive: Integrations with third-party APIs are strictly user-directed. Credentials (OAuth tokens and Personal Access Tokens) are encrypted using Windows Credential Manager or local machine-bound master key encryption and are communicated only directly to the respective service provider's official API endpoints.
- AI Providers: If you configure AI provider API keys (OpenAI, Anthropic, Gemini, OpenRouter), queries are transmitted directly to the chosen provider API using your credentials. No intermediary relay servers are used.

4. Data Retention and Deletion
You retain complete control over your data. To permanently delete all data stored by NIMO-DECK, simply remove the local data directory at %USERPROFILE%\.nimo-deck\.

5. Contact
For questions regarding this privacy policy or open-source audits:
GitHub: https://github.com/manav193/NIMO-DECK
```

---

## 4. Visual Assets & Screenshot Specifications

Microsoft Store packages require standard visual assets conforming to Windows App packaging specifications. All assets are located in [`apps/desktop/msix/Assets`](file:///c:/Users/manav/OneDrive/NIMO-DECK/apps/desktop/msix/Assets):

| Asset | Size | Purpose | Location |
| :--- | :--- | :--- | :--- |
| **StoreLogo.png** | 50x50 (scale-100) / 100x100 | Displayed in Store search results and product pages | `Assets/StoreLogo.png` |
| **AppList.png** | 44x44 (scale-100) / 88x88 | Start Menu application list icon | `Assets/AppList.png` |
| **MedTile.png** | 150x150 (scale-100) / 300x300 | Medium Start tile | `Assets/MedTile.png` |
| **WideTile.png** | 310x150 (scale-100) / 620x300 | Wide Start tile | `Assets/WideTile.png` |

### Recommended Store Listing Screenshots (1920x1080)
1. **Overview Dashboard:** Dark command center with activity metrics, sync status, and system health.
2. **Workspace Projects View:** Local repository discovery and multi-device Git mapping.
3. **Vault & Timeline:** Content-addressed differential snapshots and SHA-256 audit log verifier.
4. **Pre-Commit Secret Scanner:** Live quarantine and high-entropy token detection.
5. **Codebase Intelligence:** Architectural inquiry and multi-provider AI engine.

---

## 5. MSIX Packaging Architecture

NIMO-DECK uses Microsoft's official Windows App Development CLI (`@microsoft/winappcli`) to compile the Electron distribution into a modern Desktop Bridge MSIX container.

### Architecture Invariants:
1. **Architecture:** Native `x64` (`ProcessorArchitecture="x64"`).
2. **Minimal Capabilities:** Restricted to `<rescap:Capability Name="runFullTrust" />` for Electron Win32 process execution without extraneous privilege requests.
3. **Data Preservation:** User state is maintained in `%USERPROFILE%\.nimo-deck\`, ensuring complete data continuity across updates and clean uninstallation.
4. **SQLite Native Binary:** Precompiled N-API binary (`better-sqlite3.node`) is preserved and verified within `resources/app.asar.unpacked/`.

---

## 6. Packaging & Verification Commands

### Build Store Submission Package (Unsigned)
Produces `apps/desktop/release/NIMO-DECK-0.1.0.0-store.msix` ready for Microsoft Partner Center certification:
```powershell
npm run package:msix
```
*Direct PowerShell alternative:*
```powershell
powershell -ExecutionPolicy Bypass -File scripts/package-msix.ps1 -Target Store
```

### Build Local Development Package (DevCert Signed)
Produces `apps/desktop/release/NIMO-DECK-0.1.0.0-dev.msix` signed with local development certificate:
```powershell
npm run package:msix:dev
```
*Direct PowerShell alternative:*
```powershell
powershell -ExecutionPolicy Bypass -File scripts/package-msix.ps1 -Target LocalDev
```

### Audit & Verify Packages
Validates OPC container structure, manifest schemas, SQLite binaries, and signature policies:
```powershell
npm run verify:msix
```
*Direct PowerShell alternative:*
```powershell
powershell -ExecutionPolicy Bypass -File scripts/verify-msix.ps1
```

---

## 7. Microsoft Partner Center Submission Guide

Follow these steps to submit NIMO-DECK to the Microsoft Store without purchasing a commercial code-signing certificate:

### Step 1: Partner Center Registration
1. Visit the [Microsoft Partner Center](https://partner.microsoft.com/dashboard).
2. Register as a Windows App Developer (individual or organizational account).
3. Navigate to **Windows & Xbox** > **Overview** > **Create a new app**.

### Step 2: Reserve App Name
1. Reserve the application name: `NIMO-DECK` (or custom brand name).
2. Copy your assigned **Package/Identity/Name** and **Package/Identity/Publisher** (Publisher ID) from **Product identity**.

### Step 3: Package Build with Assigned Identity
If Partner Center assigns custom identity values, package using your credentials:
```powershell
$env:STORE_PACKAGE_NAME = "YourReservedPackageName"
$env:STORE_PUBLISHER_ID = "CN=YOUR-PARTNER-CENTER-PUBLISHER-ID"
$env:STORE_PUBLISHER_DISPLAY_NAME = "Your Name or Organization"

npm run package:msix
```

### Step 4: Submission & Certification
1. Create a **New Submission** in Partner Center.
2. **Pricing & Availability:** Set Base Price to **Free** ($0.00).
3. **Properties:** Select Category (`Developer Tools`).
4. **Age Ratings:** Complete the IARC questionnaire (standard developer utility).
5. **Packages:** Upload `apps/desktop/release/NIMO-DECK-0.1.0.0-store.msix`.
6. **Store Listings:** Paste the English (US) description, features list, and privacy policy URL from this document.
7. Click **Submit to the Store**.

---

## 8. Smart App Control & Trust Model

| Distribution Method | Signing Mechanism | Cost | Smart App Control Compatibility |
| :--- | :--- | :--- | :--- |
| **Traditional NSIS / Portable** | Commercial Authenticode (OV / EV) | \$300–\$500 / year | Compatible once certificate gains cloud reputation |
| **Microsoft Store MSIX** | **Microsoft Root CA (Store-Signed)** | **\$0.00 (Free)** | **100% Compatible out-of-the-box on all Windows installations** |
| **Local Dev MSIX** | Development Test Certificate (`devcert.pfx`) | \$0.00 | Blocked by SAC unless certificate is in Trusted Root store |

By publishing through the Microsoft Store:
- Microsoft acts as the certifying signing authority.
- Windows Smart App Control natively trusts binaries bearing the Microsoft Store digital signature.
- Users receive automatic background delta updates via the Windows Store service with zero friction.
