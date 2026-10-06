/**
 * staleTaskSweeper.js
 *
 * Cron-style function: resets tasks stuck in 'Applying' for > 30 minutes
 * back to 'Queued' so they will be retried on the next poll cycle.
 */
const STALE_THRESHOLD_MS = 30 * 60 * 1000; // 30 minutes

async function sweepStaleTasks() {
  const AutoApplyTask = require('../models/AutoApplyTask');
  const cutoff = new Date(Date.now() - STALE_THRESHOLD_MS);

  const result = await AutoApplyTask.updateMany(
    { status: 'Applying', updatedAt: { $lt: cutoff } },
    { $set: { status: 'Queued' }, $push: { logs: { message: 'Reset by stale task sweeper.' } } }
  );

  if (result.modifiedCount > 0) {
    console.log(`[Sweeper] Reset ${result.modifiedCount} stale task(s) back to Queued.`);
  }
}

module.exports = { sweepStaleTasks };
