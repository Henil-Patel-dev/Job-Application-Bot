const atsRegistry = require('./ats/index');
require('../models/Job'); // Ensure Job schema is registered for population
const User = require('../models/User');

const API_BASE = process.env.MAIN_API_URL || 'http://localhost:5001/api';
const WORKER_SECRET = process.env.WORKER_SECRET || '';

async function notifyAPI(userId, taskId, status, log) {
  try {
    await fetch(`${API_BASE}/auto-apply/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-worker-secret': WORKER_SECRET,
      },
      body: JSON.stringify({ userId: String(userId), taskId: String(taskId), status, log }),
    });
  } catch (err) {
    // Non-fatal: SSE notification failure should not abort the task
    console.warn('[Worker] SSE notify failed:', err.message);
  }
}

async function processOne(task) {
  if (!task.job || !task.user) {
    console.error(`[Worker] Invalid task ${task._id} missing job or user.`);
    return;
  }

  const userId = task.user._id || task.user;
  console.log(`[Worker] Processing task ${task._id} for Job ${task.job._id}`);

  // Transition: Queued → Applying
  task.status = 'Applying';
  task.logs.push({ message: 'Task picked up by worker.' });
  await task.save();
  await notifyAPI(userId, task._id, 'Applying', 'Task picked up by worker.');

  // Stub Playwright action
  console.log('[Worker] Simulating Playwright filling form...');
  await new Promise(r => setTimeout(r, 2000));

  // Transition: Applying → Submitted
  task.status = 'Submitted';
  task.logs.push({ message: 'Successfully applied to job.' });
  await task.save();
  await notifyAPI(userId, task._id, 'Submitted', 'Successfully applied to job.');
  console.log('[Worker] Task marked as Submitted.');
}

async function processPendingApplications() {
  console.log('[Worker] Polling for Queued AutoApplyTasks...');

  try {
    const AutoApplyTask = require('../models/AutoApplyTask');
    const queuedTasks = await AutoApplyTask
      .find({ status: 'Queued', isCancelled: false })
      .populate('job')
      .populate('user')
      .limit(10);

    if (queuedTasks.length === 0) {
      console.log('[Worker] No Queued tasks found.');
      return;
    }

    for (const task of queuedTasks) {
      await processOne(task);
    }
  } catch (err) {
    console.error('[Worker] Error processing tasks:', err.message);
  }
}

module.exports = {
  processPendingApplications,
  _processOne: processOne,
};
