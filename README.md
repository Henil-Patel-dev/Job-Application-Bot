<div align="center">

# AUTOAPPLY JOB

**Autonomous job matching, ATS form automation, and application tracking.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-EC2%20Production-4F46E5?style=for-the-badge)](https://auto-apply-job.duckdns.org)
[![API Health](https://img.shields.io/badge/API-Health%20Check-10B981?style=for-the-badge)](https://auto-apply-job.duckdns.org/api/health)

![AutoApply Job Demo](assets/demo.gif)

</div>

AutoApply Job is a MERN-stack platform that ingests live, direct-company job openings, scores resume fit transparently, and drives a decoupled Playwright + Gemini worker to fill and track ATS applications.

## Core Capabilities

### 1. Direct ATS & Managed Live Job Ingestion
- **Direct ATS Public APIs:** Ingests open roles straight from Greenhouse (`job-boards.greenhouse.io`) and Lever (`jobs.lever.co/.../apply`) without middleman links.
- **Active Jobs DB (`RAPIDAPI_KEY`):** Hourly-refreshed ATS feed with India-first city matching (`Bengaluru`, `Hyderabad`, `Pune`, `Mumbai`, `Gurugram`, `Noida`, `Chennai`).
- **SSRF & URL Guard:** `urlValidator.js` enforces `https:` and blocks private/loopback/DNS-rebinding IPs at both API and Playwright boundaries.

### 2. Semi-Auto & Fully-Auto Playwright Execution
- **Deterministic + Gemini A11y Form Filler:** Maps inputs, `<select>` dropdowns, React-Select `combobox`es, and `radio` groups with a deterministic fallback when LLM quota is exhausted.
- **Mandatory Field Guard & Edit Fields Drawer:** Inspects the live `<form>` DOM for all required fields, pauses at `User Action Required` if any are missing, captures a form-focused screenshot (`View Filled Form ↗`), and lets you edit/override fields before submitting.
- **LinkedIn `li_at` Integration:** AES-256-GCM encrypted session cookies (`cookieCrypto.js`) unlock authenticated `Easy Apply` multi-step modals and external ATS redirects.
- **Zero-Refresh Updates:** Express SSE (`/api/auto-apply/stream`) + conditional polling keep task status, logs, and screenshots live.

### 3. Two-Tier Match Scoring & In-Memory Resume Parsing
- **Tier 1 (Zero Cost):** Normalized keyword overlap (`computeMatchScore()`).
- **Tier 2 (Semantic Fallback):** Evaluates semantic fit via Gemini when keyword score `< 60`.
- **Stateless Uploads:** PDFs are parsed in RAM (`multer.memoryStorage()` + `pdf-parse`) and streamed directly to Cloudinary.

## Architecture

```mermaid
graph TD
    Client[React 19 SPA] -->|httpOnly JWT + SSE| API(Express API :5001)
    API -->|Read/Write| DB[(MongoDB Atlas)]
    Worker[Playwright Worker :4000] -->|Poll & Update| DB
    Worker -->|Notify| API
    Worker -->|Direct ATS / Easy Apply| Web[Greenhouse / Lever / LinkedIn]
    Worker -->|Ingest| Feeds[Active Jobs DB / ATS APIs]
    API -.->|Stream| Cloudinary[Cloudinary]
    API -.->|Score| Gemini[Google Gemini]
    Worker -.->|A11y Map| Gemini
```

## Quick Start

**Prerequisites:** Node 18+, MongoDB, Cloudinary credentials, Gemini API key (optional: `RAPIDAPI_KEY` for Active Jobs DB).

```bash
git clone https://github.com/Henil-Patel-dev/Job-Application-Bot.git && cd Job-Application-Bot
npm install --prefix frontend && npm install --prefix server && npm install --prefix worker-service

cp server/.env.example server/.env
cp frontend/.env.example frontend/.env
cp worker-service/.env.example worker-service/.env

# Boot API, frontend, and worker
(cd server && npm run dev) & \
(cd frontend && npm run dev) & \
(cd worker-service && npm start)
```

## Documentation

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — System boundaries, request flows, and data architecture.
- [`TECHNICAL_DESIGN.md`](TECHNICAL_DESIGN.md) — Data models and scoring algorithm deep-dives.
- [`FLOW.md`](FLOW.md) — API route schemas and sequence diagrams.
- [`DEPLOYMENT.md`](DEPLOYMENT.md) — Production deployment guide (AWS EC2 + Nginx + PM2).
