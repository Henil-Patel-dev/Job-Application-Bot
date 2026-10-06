# 04: Hybrid LLM Form Filling & A11y Parsing

**What to build:** 
The worker can apply to unseen job boards. It extracts the Accessibility (A11y) tree of the page, passes it to the Gemini Flash model to map the user's resume data to the form inputs, and falls back to Gemini Pro if Flash fails. It successfully locates and uploads a PDF resume.

**Blocked by:** 03: Network Interception & Screenshot Receipts

**Status:** ready-for-agent

- [ ] Implement utility to extract semantic A11y tree from the Playwright page context.
- [ ] Create Gemini Flash prompt to map user resume JSON to A11y input nodes.
- [ ] Implement fallback logic to retry with Gemini Pro if the generated mapping fails or throws errors in Playwright.
- [ ] Dynamically locate the `<input type="file">` for the resume and use `page.setInputFiles()`.
- [ ] Validate end-to-end against a complex unstructured form.
