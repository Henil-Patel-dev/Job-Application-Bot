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

  // A task that already clicked submit may have gone through. Re-queueing it would
  // create a duplicate application, so hand it to a human instead.
  const needsHuman = await AutoApplyTask.updateMany(
    { status: 'Applying', updatedAt: { $lt: cutoff }, submitAttemptedAt: { $ne: null } },
    {
      $set: { status: 'User Action Required' },
      $push: { logs: { message: 'Worker stopped after the submit click. Check whether the application went through before retrying.' } },
    }
  );

  // The worker only picks up non-cancelled tasks, so re-queueing these would strand them.
  await AutoApplyTask.updateMany(
    { status: 'Applying', updatedAt: { $lt: cutoff }, submitAttemptedAt: null, isCancelled: true },
    { $set: { status: 'Failed' }, $push: { logs: { message: 'Cancelled by user.' } } }
  );

  const result = await AutoApplyTask.updateMany(
    { status: 'Applying', updatedAt: { $lt: cutoff }, submitAttemptedAt: null, isCancelled: { $ne: true } },
    { $set: { status: 'Queued' }, $push: { logs: { message: 'Reset by stale task sweeper.' } } }
  );

  if (result.modifiedCount > 0) {
    console.log(`[Sweeper] Reset ${result.modifiedCount} stale task(s) back to Queued.`);
  }
  if (needsHuman.modifiedCount > 0) {
    console.log(`[Sweeper] Flagged ${needsHuman.modifiedCount} task(s) for review (submit may have happened).`);
  }
}

module.exports = { sweepStaleTasks };
