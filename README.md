# FresherRadar MVP (AutoApply Job Tracker)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-success?style=for-the-badge)](https://fresherradar.vercel.app)

An AI-powered job application tracker and matching system. This project allows job seekers to upload their resume, automatically extract skills, see AI-matched job recommendations, and track their application pipeline through a clean dashboard.

This is a MERN stack (MongoDB, Express, React, Node.js) portfolio project built as an MVP.

---

## 🚀 Features Implemented

* **User Authentication:** JWT-based login and registration.
* **Resume Upload & Parsing:** PDF uploads processed in-memory (to support cloud server deployments) with `pdf-parse`.
* **AI Job Matching:** Automatically calculates a `matchScore` for every job based on the overlap between your resume skills and the job's required skills.
* **Job Board & Applying:** Browse tailored jobs and apply with a single click.
* **Application Tracking Kanban:** A dashboard view showing your applications grouped by status (Applied, In Review, Offer, Rejected).
* **Live Stats Dashboard:** Real-time metrics on jobs matched, total applications, and your average AI Match Score.
* **Profile Management:** Update your details and view the skills extracted from your resume.

---

## 🚀 Advanced Features (Phase 7 Completed)

The following features were initially excluded from the core MVP but have now been fully implemented and integrated:

* **Cover Letter Generation:** AI-driven generation of tailored cover letters using Gemini, mapped directly to specific job descriptions and user profiles.
* **AutoApply (Simulated):** A simulated batch application flow. (Note: Real browser automation to submit to platforms like LinkedIn/Naukri remains intentionally excluded due to ToS violation risks).
* **Settings & Preferences:** Full management of user profiles, job search preferences, and notification settings synced with the database.
* **OAuth Integrations:** Social login (Google and GitHub) via Passport.js.

---

## 🧠 Scoring Logic (How it works)

The AI match score uses a simple, transparent overlap formula instead of black-box machine learning.
This ensures it is explainable, fast, and reliable.

**Formula:**
`Match Score = (Matched Skills / Total Job Required Skills) * 100`

If a job requires `['React', 'Node.js', 'MongoDB']` and your resume contains `['React', 'Node.js']`, your match score is **66%**.

---

## 💻 Setup & Installation

### 1. Clone the repository
```bash
git clone <repository_url>
cd Project
```

### 2. Environment Variables
Both the `frontend` and `server` require `.env` files. You can copy the provided `.env.example` templates.

**Server (`server/.env`):**
```env
MONGO_URI=mongodb://127.0.0.1:27017/fresherradar
JWT_SECRET=your_jwt_secret_here
PORT=5001
FRONTEND_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

**Frontend (`frontend/.env`):**
```env
VITE_API_URL=http://localhost:5001/api
```

### 3. Install Dependencies
Install packages for both environments:
```bash
# Server
cd server
npm install

# Frontend
cd ../frontend
npm install
```

### 4. Seed the Database
Populate the database with sample jobs:
```bash
cd server
node seed.js
```

### 5. Run the Application
Start both the backend and frontend development servers.

**Terminal 1 (Backend):**
```bash
cd server
npm run dev
```

**Terminal 2 (Frontend):**
```bash
cd frontend
npm run dev
```

The app will be available at `http://localhost:5173`.

---

## ☁️ Server Deployment Notes

This project is structured for easy deployment to cloud platforms (e.g., Render, Heroku, Vercel).
* **Storage:** File uploads (resumes) use `multer`'s `memoryStorage` and upload streams to **Cloudinary**. This prevents data loss on ephemeral server environments where local disk storage resets on restart.
* **Database:** Connect your production `MONGO_URI` in the server environment variables.
* **CORS:** The server allows requests from `process.env.FRONTEND_URL`. Ensure you set this to your deployed frontend domain.
# job-Radar
# job-Radar
