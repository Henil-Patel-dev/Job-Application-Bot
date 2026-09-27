# Memory — Project Decisions & Evolution

A running log of decisions made and why, so later-you (or an agent
picking this up mid-build) doesn't have to reconstruct reasoning from
scratch or accidentally re-litigate something already settled. Add a new
dated entry whenever a real decision gets made — not every small
implementation detail, but anything that would confuse someone reading
the code without this context.

## Decision log

### Project framing
- **Converted FresherRadar from a Python/FastAPI college AI/ML team
  project into a separate, solo MERN-stack personal portfolio project.**
  The original college project (4-person team, 6-week build) and this
  MERN version are related in concept but are different codebases with
  different constraints — don't conflate their docs or assume one's
  decisions apply to the other.
- **This is not graded coursework.** It's a self-directed 1-month
  portfolio deadline. This matters for the "can I reuse existing code"
  question — normal open-source attribution norms apply, not academic
  originality rules.

### Scope decisions
- **MVP cut**: job listings + resume-to-job match scoring + resume
  upload + basic dashboard + application tracking. Full reasoning and
  the in/out-of-scope table live in `SCOPE.md` — this entry just marks
  *that* the decision was made and roughly when.
- **AutoApply (real automated job-portal submission) is excluded**,
  not just for this cycle but pending a separate risk discussion should
  it ever be reconsidered. Reasoning: real ToS violations and account-ban
  risk on platforms like LinkedIn/Naukri, confirmed via research into
  comparable open-source tools (LinkedIn cease-and-desist history,
  hiQ v. LinkedIn, a 2026 YC startup banned partly over scraping ToS
  violations). This is a considered exclusion, not an oversight — don't
  re-add it without revisiting that reasoning.
- **Cover-letter generation excluded this cycle** — not risky, just
  deprioritized against the 1-month timeline.
- **Rejected reusing/forking existing open-source "auto-apply" repos**
  (e.g. AIHawk/LinkedIn automation bots, Naukri automation tools) as a
  code base for this project. Reasons: wrong stack (Python/Selenium vs.
  MERN), wrong problem shape (browser automation vs. matching/ranking),
  and in at least one case (a Naukri automation tool distributed as a
  compiled `.exe` requesting login credentials) a genuine security risk.
  These remain useful only as *reading material* for open-source
  contribution practice, not as code to merge in.

### Technical decisions
- **Scoring algorithm: simple, explainable overlap-based scoring**
  (skill-array intersection or similar), explicitly rejecting
  embeddings/transformer models or external ML APIs for the MVP.
  Reasoning: must be defensible in an interview without hand-waving, and
  a 1-month timeline doesn't support debugging an ML pipeline on top of
  everything else. See `TECHNICAL_DESIGN.md` §6 for the actual formula.
- **Phase 3 implemented (2026-09-26):** `computeMatchScore` in
  `server/utils/score.js`. Formula: matched skills ÷ total job skills × 100,
  case-insensitive, zero-safe. Wired inline into `POST /api/applications`.
  No new npm packages. Human-reviewed and approved before execution.
- **Resume storage: Cloud storage approved for production**, overriding the initial local-disk-only MVP constraint. The user explicitly requested preparing for a live server deployment (2026-09-26), where ephemeral local disk storage (like `/uploads`) would lead to data loss. Cloudinary, AWS S3, or Firebase Storage are now permitted for file uploads.
- **Reused the friend's existing React/Vite/Tailwind UI** rather than
  building a new frontend from scratch. Reasoning: same stack already,
  known author (lower risk than a stranger's repo), and the existing
  page breakdown already maps closely to the MVP's needs. Constraint:
  wire real data into it, don't redesign it (see `DESIGN.md` for the
  visual system being preserved).
- **Build sequenced by risk, not by ease**: auth → data model → scoring
  → resume upload → UI wiring → integration test, front-loading the
  hardest/most-uncertain work in week 1 rather than saving it for later
  under more time pressure.
- **Phases 3 (scoring) and 5 (UI integration) require a human review
  checkpoint** when execution is delegated to an agentic tool
  (Antigravity) — these are the phases where an agent's plausible-
  looking but wrong choice is most likely and most costly. Phases 1, 2,
  4, 6 can run autonomously.

> **Phase 4 implemented (2026-09-26): PDF-only resume upload.**
> Using `multer` with `memoryStorage` instead of local disk to prevent data loss on server deployments, and to avoid Cloudinary file corruption issues with binary PDFs.
> Text extracted using `pdf-parse` (pure JS, no native deps) from the memory buffer before manual upload stream to Cloudinary.
> Skills extracted by simple keyword matching against a new shared `SKILLS_LIST` constant, avoiding heavy NLP/AI external APIs for MVP.
> DOC/DOCX explicitly rejected for MVP simplicity.

- **Phase 5 implemented (2026-09-26): UI Integration.** All frontend pages (`Jobs`, `JobDetails`, `Dashboard`, `Profile`, `Application`, `ApplicationDetails`) are fully wired to the backend API via service classes. Replaced hardcoded `localStorage` mock data. Auth-guarded private routes. Injected `matchScore` dynamically into job results instead of storing static scores in the database. UI structure and original aesthetic preserved exactly.

## Template for new entries
When a new decision gets made, add it under the relevant heading above
(or a new heading if it doesn't fit an existing one), in this shape:

> **[Short decision statement].** Reasoning: [why]. [Any constraint or
> condition under which this should be revisited.]

Keep entries to what was decided and why — not the discussion that led
there, and not implementation detail that belongs in
`TECHNICAL_DESIGN.md` or a phase's `TASK.md` instead.

- **Phase 6 implemented (2026-09-26): Integration test / end-to-end verification.** The application MVP is completely verified and functional.
- **Phase 7 implemented (2026-09-26): Advanced Features & UI Completion.** Extended the MVP to include previously mocked features (Cover Letter generation, Preferences, Settings) and simulated AutoApply logic. Wired up `CoverLetter.jsx` and `AutoApply.jsx` to real backend API endpoints.
- **Phase 9 debugging (2026-09-27): Fixed Live Deployment CORS and OAuth Bugs.**
  - **Issue**: Registration failed silently with "Error connecting to server" and OAuth logins redirected to the home page (`/login`) instead of `/dashboard`. Both were traced to the live Render backend's `FRONTEND_URL` environment variable being incorrectly set to a `/login` suffixed URL. This caused CORS mismatches on POST requests and malformed OAuth redirect URLs that the React Router didn't recognize.
  - **Resolution**: Updated `FRONTEND_URL` on Render to exactly match the live Vercel base URL (`https://jobradar-lac-psi.vercel.app`). Both flows were verified working live.
