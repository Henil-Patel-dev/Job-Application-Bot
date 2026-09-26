# Deployment Guide

This guide explains how to deploy the FresherRadar application to production using Render (for the backend) and Vercel (for the frontend). Both platforms offer free tiers suitable for this MVP.

## 1. One-time Setup
Create free accounts on the following platforms if you haven't already:
- **Render**: [https://render.com/](https://render.com/) (Backend)
- **Vercel**: [https://vercel.com/](https://vercel.com/) (Frontend)

Make sure you have your GitHub account linked to both platforms for easy deployment.

## 2. Backend Deployment (Render)
1. In the Render Dashboard, click **New +** and select **Blueprint**.
2. Connect your GitHub repository containing the FresherRadar project.
3. Render will automatically detect the `server/render.yaml` configuration and set up a Web Service named `fresherradar-api`.
4. Render will prompt you to provide values for the required environment variables. Look up your local `.env` and fill in the values for:
   - `MONGO_URI`
   - `JWT_SECRET`
   - `FRONTEND_URL` (Set this to your expected Vercel URL, or update it later)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `GEMINI_API_KEY`
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
   - `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`
5. Click **Apply** or **Deploy** to start the build.
6. Once deployed, note the service URL (e.g., `https://fresherradar-api.onrender.com`).

**Note on Render Free Tier**: The free instance will spin down after 15 minutes of inactivity. The first request after the service is asleep will take longer (up to 30-60 seconds) to respond as it spins back up.

## 3. Frontend Deployment (Vercel)
1. Go to your Vercel Dashboard, click **Add New...** and select **Project**.
2. Import the FresherRadar repository from your GitHub account.
3. Vercel will ask you to configure the project. Make sure you set the **Root Directory** to `frontend`.
4. In the **Environment Variables** section, add:
   - Name: `VITE_API_URL`
   - Value: The live URL of your Render backend (e.g., `https://fresherradar-api.onrender.com`)
5. Click **Deploy**. Vercel will build and deploy the React frontend.
6. Once deployed, note the frontend URL (e.g., `https://fresherradar.vercel.app`).
7. **Important**: Go back to your Render dashboard, navigate to the `fresherradar-api` environment variables, and ensure `FRONTEND_URL` exactly matches your new Vercel URL.

## 4. Update OAuth Callback URLs
Since the app is now live, you must update the Google and GitHub OAuth configurations to allow redirects back to the live domain.

### Google Console:
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Navigate to **APIs & Services** > **Credentials**.
3. Edit your existing OAuth 2.0 Client ID.
4. Under **Authorized redirect URIs**, add:
   - `https://<your-render-url>/api/auth/google/callback`
5. Save your changes. Keep the localhost URI so local development still works.

### GitHub Developer Settings:
1. Go to [GitHub Developer Settings](https://github.com/settings/developers).
2. Edit your OAuth App.
3. Under **Authorization callback URL**, add:
   - `https://<your-render-url>/api/auth/github/callback`
4. Update the **Homepage URL** to your Vercel URL.
5. Save your changes.

## 5. Re-deploying Updates
- **Backend (Render)**: Automatically deploys when you push changes to your `main` branch.
- **Frontend (Vercel)**: Automatically deploys when you push changes to your `main` branch.

Both platforms offer webhooks and continuous integration out of the box, meaning your live app stays up to date with your repo.
