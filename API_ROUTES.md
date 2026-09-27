# API_ROUTES.md

| File | Route | Method | Status | Note |
|---|---|---|---|---|
| `jobs.js` | `/api/jobs/` | GET | AUTH-BLOCKED | Requires `req.user.id` from auth middleware. |
| `jobs.js` | `/api/jobs/:id` | GET | AUTH-BLOCKED | Requires auth middleware. Could fail if Job ID doesn't exist. |
| `jobs.js` | `/api/jobs/` | POST | AUTH-BLOCKED | Requires auth middleware. |
| `applications.js` | `/api/applications/` | POST | AUTH-BLOCKED | Requires auth middleware. |
| `applications.js` | `/api/applications/cover-letter` | POST | AUTH-BLOCKED | Uses `GEMINI_API_KEY` for AI generation. |
| `applications.js` | `/api/applications/auto-apply` | POST | AUTH-BLOCKED | Requires auth middleware. |
| `applications.js` | `/api/applications/me` | GET | AUTH-BLOCKED | Requires auth middleware. |
| `applications.js` | `/api/applications/:id` | GET | AUTH-BLOCKED | Requires auth middleware. |
| `applications.js` | `/api/applications/:id/outcome` | PATCH | AUTH-BLOCKED | Requires auth middleware. |
| `applications.js` | `/api/applications/:id/interview-prep` | POST | AUTH-BLOCKED | Uses `GEMINI_API_KEY` for AI generation. |
| `autoApply.js` | `/api/auto-apply/queue` | POST | AUTH-BLOCKED | Requires auth middleware. |
| `auth.js` | `/api/auth/register` | POST | UNTESTED | Auth not blocked. |
| `auth.js` | `/api/auth/login` | POST | UNTESTED | Auth not blocked. |
| `auth.js` | `/api/auth/me` | GET | AUTH-BLOCKED | Requires auth middleware. |
| `auth.js` | `/api/auth/me` | PATCH | AUTH-BLOCKED | Requires auth middleware. |
| `auth.js` | `/api/auth/google` | GET | UNTESTED | Passport Google strategy. |
| `auth.js` | `/api/auth/google/callback` | GET | UNTESTED | Passport Google callback. |
| `auth.js` | `/api/auth/github` | GET | UNTESTED | Passport GitHub strategy. |
| `auth.js` | `/api/auth/github/callback` | GET | UNTESTED | Passport GitHub callback. |
| `resume.js` | `/api/resume/` | POST | AUTH-BLOCKED | Relies on Cloudinary configs. Gracefully degrades if `GEMINI_API_KEY` is missing. |
| `resume.js` | `/api/resume/me` | GET | AUTH-BLOCKED | Requires auth middleware. |
| `server.js` | `/api/protected` | GET | AUTH-BLOCKED | Standard auth check. |
| `server.js` | `/api/health` | GET | WORKING | Returns 200 on local and live. |

## Recent Findings
No old documentation existed for `API_ROUTES.md` to reconcile against.
