# 3. Hybrid Backend Auto Apply Architecture

Date: 2026-10-06

## Status

Accepted (Supersedes previous Browser Extension design)

## Context

We need a "real" Auto Apply feature that can reliably submit applications 24/7 without user intervention. Initially, we considered a Browser Extension to solve the authentication and CAPTCHA hurdles of closed platforms like LinkedIn. However, requiring a browser extension adds massive onboarding friction and prevents true background cron execution (it only runs when the user's laptop is open). 

Furthermore, relying purely on HTML DOM parsing is brittle due to obfuscated React classes and Shadow DOMs.

## Decision

We will implement a **Hybrid Backend Auto Apply** architecture consisting of three pillars:

1. **The Fast Path (ATS API Adapters):**
   - For open applicant tracking systems (e.g., Greenhouse, Lever, Ashby), we will build direct API adapters. We will bypass the browser entirely and POST JSON payloads directly to their submission endpoints. This is 10x faster and highly reliable.
   
2. **The Fallback Path (Semantic AI Automation):**
   - For closed platforms without APIs (e.g., LinkedIn Easy Apply), we will spin up a backend Playwright worker.
   - Instead of parsing raw HTML DOM, the worker will extract the **Accessibility Tree (A11y)**. The A11y tree is semantic, clean, and ignores CSS obfuscation. This tree is sent to the Gemini LLM to map the user's profile to the required fields.

3. **Embedded Proxy Login for Auth:**
   - To bypass 2FA and captchas on closed platforms without needing an extension, we will use an **Embedded Proxy Login**. 
   - When connecting an account, the frontend will open a modal that streams the UI of a remote, backend headless browser. The user logs in natively. Once successful, the backend captures the authenticated session cookies and stores them securely, allowing the Playwright worker to run autonomously 24/7.

4. **Infrastructure (Worker Service):**
   - Playwright is too heavy to run inside the main API `server`. Instead of creating a third isolated microservice for MVP, we will merge this responsibility into the existing `scraper-service` and rename it to **`worker-service`**. This service will handle both background scraping and background auto-applying.

5. **Form Layout Caching:**
   - To reduce the LLM token cost to near-zero, we will not send the A11y tree to Gemini for every application. Instead, we hash the form layout. The first time the system sees a layout, it asks the LLM for a *generic mapping rule* (e.g. `{"#input-first-name": "User.firstName"}`) and stores it in the **Form Layout Cache**. Future applications to the same layout use the cached rules locally.

## Consequences

- **Positive:** True 24/7 background execution is achieved.
- **Positive:** Zero onboarding friction (no extension to install).
- **Positive:** The A11y tree drastically reduces LLM token usage and improves field mapping accuracy.
- **Positive:** Form Layout Caching makes repeated job board formats practically free to automate.
- **Positive:** Re-using the scraper infrastructure as a unified `worker-service` minimizes deployment overhead.
- **Negative:** Embedded Proxy Login requires complex infrastructure (WebSockets/VNC streaming) or integrating a third-party managed browser service (like Browserbase or MultiOn).
