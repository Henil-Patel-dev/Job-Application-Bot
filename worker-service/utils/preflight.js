/**
 * preflight.js
 *
 * Decides, BEFORE a browser is launched, whether a task may run. Models are
 * injected so this is unit-testable without MongoDB.
 *
 * Returns one of:
 *   { action: 'run' }
 *   { action: 'skip-duplicate', message }  -> an application for this user+job already exists
 *   { action: 'defer', message }           -> leave the task Queued (e.g. daily cap reached)
 */
const { startOfUtcDay, isDailyCapReached } = require('./submissionGuard');

async function preflight({ userId, jobId, automationMode, Application, dailyCap, now = new Date() }) {
  const existing = await Application.exists({ user: userId, job: jobId });
  if (existing) {
    return { action: 'skip-duplicate', message: 'Skipped: an application for this job is already recorded.' };
  }

  if (automationMode === 'fully-auto') {
    const countToday = await Application.countDocuments({
      user: userId,
      source: 'autoapply',
      appliedAt: { $gte: startOfUtcDay(now) },
    });
    if (isDailyCapReached(countToday, dailyCap)) {
      return {
        action: 'defer',
        message: `Daily auto-submit cap (${dailyCap}) reached; the task stays queued until the next UTC day.`,
      };
    }
  }

  return { action: 'run' };
}

module.exports = { preflight };
