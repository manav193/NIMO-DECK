# NIMO-DECK — Production Deployment Guide

## 1. Overview

NIMO-DECK is a **desktop-first** Personal Development Operating System. Full local workstation capabilities (Chokidar filesystem watching, local Git CLI automation, embedded SQLite via `better-sqlite3`, local Content-Addressed Vault, and Windows Authenticode signing) run natively in the Electron desktop app (`apps/desktop`) and cannot run in serverless/static web hosting.

This document specifies deployment workflows for all three targets of NIMO-DECK:
1. **Windows Desktop Application (`apps/desktop`)** — Primary production runtime
2. **Web Command Center (`apps/web`)** — Static React 19 UI (Vercel preview / remote UI) + optional self-hosted Node.js JSON-RPC server
3. **Cloud Federation Control Plane (`apps/cloud-backend`)** — Containerized/self-hosted multi-device federation server

---

## 2. Windows Desktop Deployment (Primary Target)

### Build Prerequisites
- Node.js >= 20.x, npm >= 10.x
- Windows 10/11 x64

### Build Windows Installer
```bash
# 1. Compile monorepo workspaces
npm run build

# 2. Package desktop installer & portable executable
npm run package:win
```

The resulting binaries will be created in `apps/desktop/release/`:
- `NIMO-DECK-Setup-0.1.0.exe` (NSIS Installer)
- `NIMO-DECK-Portable-0.1.0.exe` (Portable Single Executable)

---

## 3. Cloud Federation Control Plane Deployment (`apps/cloud-backend`)

The cloud control plane orchestrates multi-device authentication, rate limiting, and project metadata sync.

### Environment Variables
| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `CLOUD_PORT` | HTTP port for incoming connections | `4000` |
| `DECK_MASTER_PASSWORD` | Administrative password for pairing & dashboard access | Secure passphrase |
| `DECK_JWT_SECRET` | 32-byte hexadecimal string for signing JWT tokens | Random hex |
| `DATABASE_URL` | PostgreSQL connection string for cloud federation persistence | `postgres://user:pass@host:5432/deck` |

### Docker Deployment
```dockerfile
FROM node:22-alpine AS builder
WORKDIR /app
COPY . .
RUN npm ci
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app /app
EXPOSE 4000
CMD ["node", "apps/cloud-backend/dist/server.js"]
```

---

## 4. Web Dashboard Deployment (`apps/web`)

### A. Static Web Preview on Vercel (Configured via `vercel.json`)
Root `vercel.json` builds the React 19 Web Command Center as a static SPA:
- **Build Command:** `npm run build:web` (`npm run build:client --workspace=@nimo-deck/web` via Vite)
- **Output Directory:** `apps/web/dist/client`
- **Runtime Behavior:** Defaults to **Interactive Preview Mode** (`MockDashboardTransport`) so the UI is immediately usable without a local SQLite/Git daemon. To connect the hosted UI to a self-hosted `DeckWebServer`, pass `?api=<server-url>&token=<DECK_AUTH_TOKEN>`.

> [!NOTE]
> Local filesystem watching, local Git orchestration, embedded SQLite, and Vault snapshot creation are **desktop-only** and are not executed by Vercel.

### B. Self-Hosted Web Server (`DeckWebServer`)
### Environment Variables
| Variable | Description |
| :--- | :--- |
| `PORT` | Web server listening port (default: `3000`) |
| `DECK_AUTH_TOKEN` | Bearer token for authenticating `/api/deck/rpc` requests |

### Build & Launch Web Server
```bash
npm run build --workspace=@nimo-deck/web
PORT=3000 DECK_AUTH_TOKEN=secret-bearer-token npm start --workspace=@nimo-deck/web
```
Access the live dashboard at `http://localhost:3000/?mock=false&token=secret-bearer-token` or open `http://localhost:3000/?mock=true` for demonstration mode.
