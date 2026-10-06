# 01: Scaffold Worker & Queue State

**What to build:** 
When a user clicks "Auto Apply" on a job in the frontend, an `AutoApplyTask` document is created in MongoDB. A standalone background Worker Service detects the queued task, runs a dummy Playwright script that immediately finishes, and updates the task state to `Submitted`. The frontend reflects this state upon page reload.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Create `AutoApplyTask` Mongoose schema in backend.
- [ ] Implement backend API route to enqueue a new task.
- [ ] Scaffold `Worker Service` Node.js process (can run locally alongside API).
- [ ] Worker polls or listens for new `Queued` tasks, runs a stubbed action, and marks them `Submitted`.
- [ ] Frontend API service and UI updated to trigger the application and fetch the result on reload.
