/** Tells the API server about task changes so it can push them to the browser (SSE). */
const API_BASE = () => process.env.MAIN_API_URL || 'http://localhost:5001/api';
const WORKER_SECRET = () => process.env.WORKER_SECRET || '';

async function notifyAPI(userId, taskId, status, log, extra = {}) {
  try {
    const res = await fetch(`${API_BASE()}/auto-apply/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-worker-secret': WORKER_SECRET() },
      body: JSON.stringify({ userId: String(userId), taskId: String(taskId), status, log, ...extra }),
    });
    if (!res.ok) console.warn(`[Worker] SSE notify returned ${res.status}`);
  } catch (err) {
    // Non-fatal: SSE notification failure should not abort the task
    console.warn('[Worker] SSE notify failed:', err.message);
  }
}

module.exports = { notifyAPI, API_BASE, WORKER_SECRET };
