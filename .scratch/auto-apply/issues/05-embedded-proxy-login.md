# 05: Embedded Proxy Login & Secure Sessions

**What to build:** 
When the worker hits a Captcha or login screen, it pauses and updates its state to `User Action Required`. The frontend opens an embedded proxy view of the browser, letting the user manually solve the Captcha. Once solved, the worker encrypts and saves the session cookies and resumes.

**Blocked by:** 04: Hybrid LLM Form Filling & A11y Parsing

**Status:** ready-for-agent

- [ ] Worker script detects Captcha/login and updates DB state to `User Action Required`.
- [ ] Integrate a cloud-browser streaming solution (e.g., Playwright remote debugging / WebSocket stream) exposed to the frontend.
- [ ] Frontend displays the interactive browser stream when state is `User Action Required`.
- [ ] User solves the Captcha, clicks "Resume", and the worker captures the active session context.
- [ ] Implement AES-256 encryption to safely store the resulting cookies in the database.
