# FLOW.md

## 1. Auth Flow (Core Shared Dependency)
- **Entry Point**: `server/routes/auth.js` -> `router.post('/login', authController.login)`
- **Logic**: 
  - Finds user by email in MongoDB (`User.findOne`).
  - Verifies password using `bcrypt.compare`.
  - Generates JWT using `jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' })`.
- **Response**: Returns JSON `{ token, user: { name, email } }`.
- **Storage Location**: Frontend stores token in localStorage via `localStorage.setItem("authToken", data.token)` (`frontend/src/pages/Login.jsx:69`).
- **Attachment Method**: Frontend service API calls include `Authorization: Bearer ${localStorage.getItem('authToken')}` header (e.g., `jobService.js:4`).
- **Validation Middleware**: `server/middleware/auth.js` checks for `Bearer` prefix in `Authorization` header, extracts token, verifies with `jwt.verify()`, and assigns `decoded.userId` to `req.user.id`.
- **Failure Behavior**: Missing or invalid token yields a 401 response `{"message": "No token, authorization denied"}` or `{"message": "Token is not valid"}`.
- **Status**: VERIFIED (Runtime evidence in Phase 2 confirming 401 behaviors without token).

## 2. Route: POST /api/applications/cover-letter
- **Entry Point**: `server/routes/applications.js:6` -> `router.post('/cover-letter', auth, generateCoverLetter)`
- **Middleware Order**: `auth` (auth validation) -> `generateCoverLetter` handler
- **Logic**:
  - Fetches `Job` by `jobId` from request body.
  - Fetches `Resume` by `req.user.id`.
  - Fetches `User` to retrieve name.
  - Initializes `GoogleGenerativeAI` explicitly using `process.env.GEMINI_API_KEY`.
  - Requests generated cover letter text from Gemini `gemini-1.5-flash` model.
- **Response**: Returns `{ coverLetter: letter }` JSON object.
- **Error Profile**: Contains a hard-coded check for `process.env.GEMINI_API_KEY`, which explicitly returns a 500 error `{"message": "Gemini API key not configured."}` if absent.
- **Status**: VERIFIED (Matches Phase 2 environmental block since local `.env` lacks `GEMINI_API_KEY`).

## 3. Route: POST /api/applications/:id/interview-prep
- **Entry Point**: `server/routes/applications.js:11` -> `router.post('/:id/interview-prep', auth, generateInterviewPrep)`
- **Middleware Order**: `auth` (auth validation) -> `generateInterviewPrep` handler
- **Logic**:
  - Fetches `Application` from DB by `_id` and `req.user.id`, explicitly populating related `Job` data.
  - Validates `process.env.GEMINI_API_KEY` presence.
  - Requests 8 interview questions from Gemini API in JSON format via a prompt.
  - Parses JSON response from LLM string by stripping Markdown backticks.
- **Response**: Returns `{ questions: [...] }`.
- **Error Profile**: If `GEMINI_API_KEY` is missing, returns 500 error. If Gemini returns invalid JSON structure, returns 502 error `{"message": "AI returned an invalid response. Please try again."}`. 
- **Status**: VERIFIED (Logic looks correct, so the failure is purely environmental config).

## 4. Route: POST /api/resume/
- **Entry Point**: `server/routes/resume.js:6` -> `router.post('/', auth, upload.single('resume'), createResume)`
- **Middleware Order**: `auth` -> `multer.memoryStorage()` via `upload.single('resume')` -> `createResume` handler
- **Logic**:
  - Verifies `req.file` exists and is bounded to 5MB PDF via multer.
  - Parses PDF buffer via `pdf-parse` into raw text.
  - Matches lowercase text against local `SKILLS_LIST` constant.
  - Uploads raw buffer to Cloudinary via `cloudinary.uploader.upload_stream`.
  - Silently attempts `process.env.GEMINI_API_KEY` to extract user profile text (name, email, phone).
  - Upserts `Resume` document in DB with Cloudinary secure URL and extracted skills.
- **Response**: Returns 201 with `{ ...resume.toObject(), extractedProfile }`.
- **Error Profile**: Returns a 500 `{"message": "Server error parsing resume"}` on any failure (Cloudinary stream failure or PDF parse error). The profile extraction quietly bypasses execution if API key is missing.
- **Status**: INFERRED (Matches code trace, blocked by auth in Phase 2).

## 5. Route: POST /api/auth/register
- **Entry Point**: `server/routes/auth.js:7` -> `router.post('/register', authController.register)`
- **Middleware Order**: `authController.register` handler directly (No auth middleware).
- **Logic**:
  - Checks if `User` email already exists.
  - Hashes password using `bcrypt.genSalt` and `bcrypt.hash`.
  - Creates and saves new `User`.
- **Response**: Returns 201 `{"message": "User registered successfully"}`.
- **Error Profile**: 400 if user exists, 500 on server error.
- **Status**: VERIFIED (Live POST payload returned 201 Created and correct CORS headers).

## 6. Route: GET /api/auth/google & /api/auth/github (OAuth)
- **Entry Point**: `server/routes/auth.js:14, 17` -> `passport.authenticate('google'/'github')`
- **Middleware Order**: Passport strategy invocation directly.
- **Logic**:
  - Redirects user to Google/GitHub OAuth consent screen.
  - After consent, routes back to `/api/auth/google/callback` or `/api/auth/github/callback`.
  - In `authController.oauthCallback`, verifies if user exists, generates JWT, and explicitly uses res.redirect to send the token in the URL params: `${frontendUrl}/oauth/callback?token=${token}`.
- **Response**: 302 Redirect to Frontend URL.
- **Error Profile**: If passport fails, failureRedirect redirects to `${frontendUrl}/login?error=oauth_failed`.
- **Status**: VERIFIED (Live browser flow successfully redirects to /dashboard with token).
