# 02: Real-Time Dashboard Updates (SSE)

**What to build:** 
As the background worker moves a task from `Queued` -> `Applying` -> `Submitted`, the frontend React dashboard updates instantly. The user does not need to refresh the page to see the status change.

**Blocked by:** 01: Scaffold Worker & Queue State

**Status:** ready-for-agent

- [ ] Implement Server-Sent Events (SSE) endpoint on the Main API.
- [ ] Worker Service triggers an event (via DB change stream or simple webhook) when a task state changes.
- [ ] Main API pushes the updated state to the specific user's SSE connection.
- [ ] Frontend React components subscribe to the SSE stream and optimistically update the UI state.
