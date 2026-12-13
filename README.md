<div align="center">

# AUTOAPPLY JOB

**Autonomous job application tracker and ATS automation service.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black?style=for-the-badge)](https://autoapplyjob.vercel.app)
[![API](https://img.shields.io/badge/API-Render-black?style=for-the-badge)](https://autoapplyjob-api.onrender.com/api/health)

![Auto-Apply Demo](https://placehold.co/800x400/111111/FFFFFF/png?text=Auto-Apply+Playwright+Bot+In+Action) 
*(Placeholder for final demo GIF)*

</div>

AutoApply Job is a MERN-stack portfolio project built to automate the tedious parts of the job search. It provides an ATS-style applicant dashboard with a twist: a background worker process that physically drives a Chromium browser to submit applications on your behalf.

No fluff. No manual data entry.

## Core Capabilities

### 1. Real ATS Automation via Playwright
While the Express server handles the REST API, a completely decoupled Node.js worker service polls the database for queued applications. It spins up a headless browser, navigates to the ATS portal, and fills complex application forms dynamically using Gemini for semantic field mapping.

### 2. Two-Tier Match Scoring
Every job is scored against your uploaded resume in real time.
- **Tier 1 (Zero Cost):** Fast, exact-match keyword extraction.
- **Tier 2 (Semantic Fallback):** If the keyword score drops below 60, it streams 2,000 characters of the resume and the job description to `gemini-2.5-flash` to evaluate the true semantic overlap.

### 3. In-Memory Resume Parsing
Upload a PDF, and it is instantly parsed via `pdf-parse` in memory. Skills and text are extracted, scored, and the raw file is streamed directly to Cloudinary without ever touching the local disk.

*(Standard features include: Kanban application tracker, Gemini-powered cover letter generation, Interview Q&A prep, and OAuth via Passport.js).*

## Architecture

AutoApply Job runs on a three-tier architecture sharing a single MongoDB cluster.

```mermaid
graph TD
    Client[React SPA] -->|JWT| API(Express Server: port 5001)
    API -->|Write| DB[(MongoDB Atlas)]
    Worker[Worker Service] -->|Poll| DB
    Worker -->|Playwright| Web[ATS Web Portals]
    API -.->|Upload stream| Cloudinary[Cloudinary]
    API -.->|Prompt| Gemini[Google Gemini]
```

## Quick Start

Get the entire stack running locally in under 60 seconds.

**Prerequisites:** Node 18+, MongoDB, Cloudinary credentials, and a Gemini API key.

```bash
# Clone and install dependencies across all three services
git clone <repo_url> Project && cd Project
npm install --prefix frontend && npm install --prefix server && npm install --prefix worker-service

# Configure environment (fill in the missing keys in .env files)
cp server/.env.example server/.env
cp frontend/.env.example frontend/.env
cp worker-service/.env.example worker-service/.env

# Seed database & boot the stack concurrently
(cd server && node seed.js && npm run dev) & \
(cd frontend && npm run dev) & \
(cd worker-service && npm start)
```

## Documentation

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — System boundaries, request flows, and data architecture.
- [`TECHNICAL_DESIGN.md`](TECHNICAL_DESIGN.md) — Data models and scoring algorithm deep-dives.
- [`FLOW.md`](FLOW.md) — API route schemas and sequence diagrams.
- [`DEPLOYMENT.md`](DEPLOYMENT.md) — Production deployment guide (Render + Vercel).
