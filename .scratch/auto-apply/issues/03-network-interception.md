# 03: Network Interception & Screenshot Receipts

**What to build:** 
The Playwright worker navigates to a real test job application URL, fills it with static dummy data, and verifies submission success by intercepting the network `POST` request rather than looking at the DOM. It captures a screenshot of the confirmation page and sends the screenshot URL to the frontend dashboard.

**Blocked by:** 01: Scaffold Worker & Queue State

**Status:** ready-for-agent

- [ ] Playwright script navigates to a dummy/test application form.
- [ ] Implement `page.waitForResponse()` to intercept and verify the `200 OK` on the submission endpoint.
- [ ] Take a full-page screenshot upon successful interception.
- [ ] Save screenshot (locally or to mock S3) and store URL in `AutoApplyTask`.
- [ ] Update frontend UI to display the "Screenshot Receipt" when status is `Submitted`.
