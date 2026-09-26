# Architecture — FresherRadar (MERN MVP)

Scope note: folder structure, stack, and data models already live in
`TECHNICAL_DESIGN.md` — not repeated here. This document covers what that
one doesn't: how a user actually moves through the app, and how the
pieces fit together end to end. If the two ever seem to disagree on a
folder path or stack choice, `TECHNICAL_DESIGN.md` is authoritative.

## System overview (one diagram, in words)
```
Browser (React SPA, /frontend)
   |  JWT in localStorage, attached to every request
   v
Express API (/server, port from .env)
   |  Mongoose
   v
MongoDB
```
No server-side rendering, no separate API gateway, no queue — a single
Express process serves the whole API for this MVP.

## Page-by-page app flow
```
/login, /register  (public)
    |
    v (JWT issued, stored in localStorage)
/dashboard  (protected — default landing page after login)
    |
    +--> /jobs  (protected)
    |       |
    |       v
    |    /jobs/:id  (JobDetails — protected)
    |       |
    |       v (user clicks Apply)
    |    Application created --> reflected on /dashboard + /applications
    |
    +--> /applications  (protected — list of user's applications)
    |       |
    |       v
    |    /applications/:id  (ApplicationDetails — protected)
    |
    +--> /resume  (protected — upload/view resume)
    |
    +--> /profile  (protected)
    |
    +-- /cover-letter, /auto-apply, /preferences, /settings
            (exist in the codebase, NOT wired to real data this cycle —
             see SCOPE.md for why)
```
Every protected route above is gated by `ProtectedRoute.jsx`, which
checks for a valid JWT — not just its presence, but that it hasn't
expired or failed verification (see `TECHNICAL_DESIGN.md` §5 for the
actual auth flow).

## Request lifecycle (a single "apply to a job" action, end to end)
1. User clicks "Apply" on `JobDetails.jsx`.
2. Frontend calls a `services/` function (e.g. `createApplication(jobId)`)
   which attaches the JWT and POSTs to `/api/applications`.
3. Express middleware (`middleware/auth.js`) verifies the JWT, attaches
   `req.user`.
4. Controller creates the `Application` document, invokes the scoring
   function (`TECHNICAL_DESIGN.md` §6) to compute `matchScore`, saves it.
5. Response returns the created Application (including its score) to the
   frontend, which updates the UI without requiring a manual refresh.
6. Dashboard's next load (or a shared state update, if implemented)
   reflects the new application count/average score.

This is the flow every phase 1-6 builds toward — useful to re-check
against when a phase's implementation seems to be drifting from the plan.

## Where this document can go stale
Like `TECHNICAL_DESIGN.md` §6, the page-by-page flow above describes the
*intended* navigation, written before the UI is wired (Phase 5). If
Phase 5 changes the actual routes or flow, update this file in the same
phase — don't let it silently become fiction.
