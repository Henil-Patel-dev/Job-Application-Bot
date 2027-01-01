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

## Submission Safety Model

Auto-apply sends real applications to real employers, so the worker is conservative by design:

- **Never claims success without evidence.** A run is `Submitted` only if a confirmation message appears, or a successful submission request is followed by a move to a confirmation-like URL. If the form may have gone through but cannot be confirmed, the task becomes `User Action Required` (not `Failed`), so it is never retried blindly.
- **No blind retries after submit.** The worker records `submitAttemptedAt` *before* clicking submit. The stale-task sweeper sends such tasks to a human instead of re-queuing them, and the API asks for explicit confirmation before re-queuing one.
- **No duplicate applications.** Enqueueing is rejected (409) if you already applied to the job or a live task exists; the worker re-checks before launching a browser.
- **Fully-auto only submits your own data.** Answers that are not traceable to your profile or your explicit edits (for example work-authorization or consent questions chosen by the LLM) pause the task for review.
- **Daily cap.** Fully-auto submissions per UTC day are limited to the lower of your `Max per day` setting and the operator's `MAX_AUTO_SUBMITS_PER_DAY` ceiling; an invalid value blocks submissions.
- **Safer clicking and navigation.** Submit is clicked only inside the application form (never a page-level "Apply now" link), and redirects to non-HTTPS or private addresses are blocked.

## Tests

```bash
(cd server && npm test)
(cd worker-service && npx playwright install chromium && npm test)   # browser tests use a local fake employer site
```

## Documentation

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — System boundaries, request flows, and data architecture.
- [`TECHNICAL_DESIGN.md`](TECHNICAL_DESIGN.md) — Data models and scoring algorithm deep-dives.
- [`FLOW.md`](FLOW.md) — API route schemas and sequence diagrams.
- [`DEPLOYMENT.md`](DEPLOYMENT.md) — Production deployment guide (AWS EC2 + Nginx + PM2).
