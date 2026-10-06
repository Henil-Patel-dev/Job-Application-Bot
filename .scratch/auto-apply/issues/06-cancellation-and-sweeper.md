# 06: Safe Cancellation & Sweeper Cron

**What to build:** 
A user can click "Cancel" on a running application in the frontend. The worker gracefully exits by checking a Database Checkpoint. Simultaneously, a background cron job automatically resets any task stuck in `Applying` for more than 30 minutes back to `Queued`.

**Blocked by:** 02: Real-Time Dashboard Updates (SSE)

**Status:** ready-for-agent

- [ ] Add "Cancel" button to frontend UI that hits a `PATCH /cancel` API endpoint.
- [ ] API sets `isCancelled = true` on the `AutoApplyTask`.
- [ ] Playwright script checks this DB flag before executing major actions (clicking Next, uploading, submitting) and cleanly aborts if true.
- [ ] Create a `Stale Job Sweeper` cron function running every 15 minutes that finds `Applying` tasks older than 30 minutes and reverts them to `Queued`.
