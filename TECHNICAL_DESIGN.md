# Technical Design — FresherRadar (MERN MVP)

> **Authoring note:** This file was first written after an audit on 2026-09-26,
> when Phase 1 was partially complete and Phases 2–6 had not started. Sections
> marked **[PLANNED — NOT YET IMPLEMENTED]** describe the intended design per
> the phase TASK.md files; they should be updated to **[IMPLEMENTED]** (with
> corrections if needed) as each phase is completed and verified.
>
> ARCHITECTURE.md defers to this file as authoritative for folder structure,
> data models, API contract, and the scoring algorithm. Keep them in sync.

---

## §1 — Stack

| Layer | Choice | Notes |
|---|---|---|
| Database | MongoDB via Mongoose | Atlas cluster in use (not local), see §7 |
| API server | Node.js + Express 5 | Single process, single `.env`-controlled port |
| Auth | JWT (access token only) | No refresh token for MVP |
| Frontend | React 19 + Vite 8 + Tailwind 4 | Pre-existing UI from friend |
| File storage | Local `/uploads` (planned) | See §7 — cloud storage not introduced |

---

## §2 — Folder Structure

### Backend (`/server`) — as-built Phase 1
```
server/
  server.js             # Express app, Mongoose connect, route mounts
  .env                  # Gitignored — real values (Atlas URI, JWT secret)
  .env.example          # Placeholder values (no real secrets)
  models/
    User.js             # IMPLEMENTED (Phase 1)
    Job.js              # IMPLEMENTED (Phase 2)
    Resume.js           # IMPLEMENTED (Phase 2)
    Application.js      # IMPLEMENTED (Phase 2)
  routes/
    auth.js             # IMPLEMENTED (Phase 1)
    jobs.js             # IMPLEMENTED (Phase 2)
    resume.js           # IMPLEMENTED (Phase 2)
    applications.js     # IMPLEMENTED (Phase 2)
  controllers/
    authController.js   # IMPLEMENTED (Phase 1)
    jobController.js    # IMPLEMENTED (Phase 2)
    resumeController.js # IMPLEMENTED (Phase 2)
    applicationController.js  # IMPLEMENTED (Phase 2)
  middleware/
    auth.js             # IMPLEMENTED (Phase 1)
  seed.js               # IMPLEMENTED (Phase 2)
  uploads/              # PLANNED (Phase 4)
```

### Frontend (`/frontend/src`) — as-built Phase 1
```
src/
  App.jsx               # Routing — partially updated (Phase 1), see §5 bug note
  pages/                # All present from original scaffold
  components/           # All present; ProtectedRoute updated (Phase 1)
  utils/
    userProfile.js      # Original file; reads userEmail from localStorage
  services/             # PLANNED (Phase 5) — does not exist yet
```

---

## §3 — Data Models

### User — IMPLEMENTED (Phase 1)
```js
{
  name:     String, required
  email:    String, required, unique
  password: String, required   // bcrypt hash — never stored plaintext
  role:     String, default: 'jobseeker'
}
```

### Job — IMPLEMENTED (Phase 2)
```js
{
  title:       String, required
  company:     String, required
  location:    String, required
  type:        String, required          // e.g. 'Full Time', 'Remote'
  description: String, required
  skills:      [String]
  salary:      String
  postedAt:    Date
  createdBy:   ObjectId (ref: User)     // optional for MVP seed data
}
```

### Resume — IMPLEMENTED (Phase 2 schema; Phase 4 population)
```js
{
  user:          ObjectId (ref: User), required
  fileUrl:       String                 // populated Phase 4
  extractedText: String                 // populated Phase 4
  skills:        [String]              // populated Phase 4
  uploadedAt:    Date
}
```

### Application — IMPLEMENTED (Phase 2)
```js
{
  user:       ObjectId (ref: User), required
  job:        ObjectId (ref: Job), required
  status:     String, enum: ['applied', 'in review', 'rejected', 'offer'],
              default: 'applied'
  matchScore: Number, default: null    // Phase 3 populates this
  appliedAt:  Date
}
```

---

## §4 — API Contract

### Auth routes — IMPLEMENTED (Phase 1)

| Method | Path | Auth | Request body | Response |
|---|---|---|---|---|
| POST | `/api/auth/register` | None | `{ name, email, password }` | `{ message }` (201) |
| POST | `/api/auth/login` | None | `{ email, password }` | `{ token, user: { name, email } }` |

**Known issue (Phase 1):** Login returns `400` on wrong credentials; Phase 1 VERIFY.md
check 4 expects `401`. (Fixed in Phase 2)

### Job routes — IMPLEMENTED (Phase 2)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/jobs` | None | Returns seeded job list |
| GET | `/api/jobs/:id` | None | Returns single job |
| POST | `/api/jobs` | None (MVP — for seeding) | Creates a job |

### Resume routes — IMPLEMENTED (Phase 2 stub; Phase 4 real upload)

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/resume` | Required | Phase 2: JSON body stub. Phase 4: multipart/form-data PDF |
| GET | `/api/resume/me` | Required | Returns authenticated user's resume |

### Application routes — IMPLEMENTED (Phase 2)

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/applications` | Required | Creates Application; Phase 3 computes matchScore inline |
| GET | `/api/applications/me` | Required | Returns all applications for authenticated user |

---

## §5 — Auth Flow — IMPLEMENTED (Phase 1)

1. **Register:** `POST /api/auth/register` → bcrypt hashes password → saves User → returns `{ message }`.
2. **Auto-login after register:** `Register.jsx` immediately calls `POST /api/auth/login` and stores the returned JWT as `authToken` in localStorage (+ `userEmail`, `userName`).
3. **Login:** `POST /api/auth/login` → verifies bcrypt hash → signs JWT with `{ userId }` payload, 1-day expiry → returns `{ token, user }`.
4. **JWT verification:** `middleware/auth.js` reads `Authorization: Bearer <token>`, calls `jwt.verify`, attaches `{ id: decoded.userId }` to `req.user`.
5. **Route protection (frontend):** `ProtectedRoute.jsx` checks for `authToken` in localStorage; redirects to `/login` if absent.

**Known bug — `HomeRedirect` in `App.jsx`:** The root `/` redirect still checks `localStorage.getItem("isLoggedIn")` (the old boolean flag) instead of `authToken`. A logged-in user navigating to `/` will be sent to `/login` incorrectly. (Fixed in Phase 2)

---

## §6 — Scoring Algorithm — IMPLEMENTED (Phase 3)

Function: `server/utils/score.js` — `computeMatchScore(resumeSkills, jobSkills)`

**Formula:** `Math.round((matched / jobSkills.length) * 100)`

- Normalizes both arrays to lowercase/trimmed before comparison.
- Counts how many of the job's required skills appear in the resume's skills array.
- Divides by total job skills and multiplies by 100 → integer 0–100.
- Returns `0` if `jobSkills.length === 0` (zero-safe).
- Returns `null` (not 0) if the user has no resume or no resume skills yet.

**Invocation:** Computed inline inside `POST /api/applications` (in `applicationController.js`), not as a separate endpoint. The `Application.matchScore` field is populated at creation time.

**Verified outputs (Phase 3 VERIFY.md):**
- Full overlap (3/3 matching skills): score = 100
- Zero overlap (0/3): score = 0
- Partial overlap (1/3): score = 33

**Dependencies added:** none. Uses only JS builtins (`Set`, `Array.filter`, `Math.round`).

---

## §7 — Infrastructure Decisions (as-actually-built)

| Decision | What's in the code | What docs said |
|---|---|---|
| Database hosting | **MongoDB Atlas** (cloud) — live `.env` uses an Atlas connection string | MEMORY.md is silent on DB hosting; `.env.example` shows local `127.0.0.1` |
| Resume file storage | Not yet implemented | MEMORY.md: local `/uploads` for MVP, no S3/Cloudinary |
| JWT secret in `.env.example` | `supersecretjwt` (looks like a real value) | Should be a placeholder like `your_jwt_secret_here` |
| `services/` folder | Not created | AGENTS.md requires it — fetch calls are currently inline in `Login.jsx` and `Register.jsx` |
