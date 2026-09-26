# AGENTS.md — FresherRadar MVP (MERN portfolio build)

Read this in full before starting any phase task. This file applies to every
phase; phase-specific instructions live in each phase's TASK.md.

## Project summary
A job-matching MVP: job listings, AI-generated match score between a user's
resume and a job description, resume upload, and a basic dashboard —
built on the MERN stack (MongoDB, Express, React, Node) as a personal
portfolio project, due in ~1 month. This is a solo learning project, not a
production SaaS. Optimize for correctness and explainability over
sophistication.

## Existing assets — do not rebuild these
- A React (Vite + Tailwind) frontend already exists, provided by the user's
  friend, unzipped at `frontend/` (adjust path to wherever it's placed in
  this repo). It currently uses **hardcoded mock data and a fake
  localStorage-only auth flow** — no real API calls exist anywhere in it yet.
  Pages: `Login.jsx`, `Register.jsx`, `Dashboard.jsx`, `Jobs.jsx`,
  `JobDetails.jsx`, `Application.jsx`, `ApplicationDetails.jsx`,
  `Resume.jsx`, `CoverLetter.jsx`, `AutoApply.jsx`, `Profile.jsx`,
  `Preferences.jsx`, `Settings.jsx`.
  Components: `JobCard.jsx`, `Navbar.jsx`, `Sidebar.jsx`, `StatCard.jsx`,
  `ProtectedRoute.jsx`. Util: `utils/userProfile.js`.
- **Do not restructure or re-theme this frontend.** Every phase that touches
  it should wire real data into the existing components/pages, not redesign
  them. Preserve existing file names and component boundaries.
- `AutoApply.jsx` and `CoverLetter.jsx` are OUT OF SCOPE for this MVP. Leave
  them in place, unwired, unless a later phase explicitly says otherwise.

## Stack conventions
- Backend: Node.js + Express, MongoDB via Mongoose.
- Auth: JWT (access token only, no refresh-token flow needed for MVP).
- Folder structure (backend): `/models`, `/routes`, `/controllers`,
  `/middleware`, `server.js`.
- Frontend: keep the existing `components/`, `pages/`, `utils/` structure.
  Add a `services/` or `api/` folder for API-call functions — do not put
  fetch/axios calls directly inline in JSX beyond calling a service function.
- Environment variables via `.env` (never hardcode secrets, DB URIs, or
  JWT secrets in source).

## Hard rules (all phases)
The authoritative, full list of what this agent can and cannot do lives
in `RULES.md` at the repo root — read it now if you haven't. This
section is a short summary only; if it ever conflicts with `RULES.md`,
`RULES.md` wins and this section should be corrected to match:
1. Never commit secrets. 2. No route left unimplemented at phase end.
3. Scoring/business logic must stay simple and explainable. 4. Flag new
dependencies before adding them. 5. Every phase must actually pass its
VERIFY.md, with real evidence, before being marked done. 6. Phases 3 and
5 require a human checkpoint before execution.

## Other reference docs at repo root
- `RULES.md` — full agent boundary rules (see above).
- `ARCHITECTURE.md` — app flow / navigation / request lifecycle (folder
  structure and stack live in this file's own sections below, not there).
- `DESIGN.md` — actual colors, fonts, and component visual patterns
  already in the existing frontend. Do not invent new ones; check here.
- `MEMORY.md` — dated log of project decisions and why. Check it before
  re-deciding something that was already settled; add to it when a phase
  makes a real decision worth remembering.

## Phase order
1. Scaffold + Auth
2. Data model + API contract
3. Matching/scoring logic (human review checkpoint)
4. Resume upload
5. UI integration — wire existing frontend to real API (human review checkpoint)
6. Integration test / end-to-end verification
7. Advanced Features & UI Completion (Cover Letter, Preferences, Settings)

Each phase's TASK.md is self-contained but assumes prior phases are done.
Do not skip ahead.
