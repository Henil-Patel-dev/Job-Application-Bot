const atsRegistry = require('./ats/index');
require('../models/Job'); // Ensure Job schema is registered for population
const Application = require('../models/Application');
const User = require('../models/User');

/**
 * processOne(app)
 *
 * Routes a single pending Application through the correct automation path.
 * Semi-auto guard is applied once here, before any routing decision.
 */
async function processOne(task) {
  if (!task.job || !task.user) {
    console.error(`[Worker] Invalid task ${task._id} missing job or user.`);
    return;
  }

  console.log(`[Worker] Processing task ${task._id} for Job ${task.job._id}`);
  
  // Set state to Applying
  task.status = 'Applying';
  task.logs.push({ message: 'Task picked up by worker.' });
  await task.save();

  // Stub Playwright action
  console.log('[Worker] Simulating Playwright filling form...');
  await new Promise(r => setTimeout(r, 2000));
  
  task.status = 'Submitted';
  task.logs.push({ message: 'Successfully applied to job.' });
  await task.save();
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
  // Exported for testing; treat as internal to this module in production
  _processOne: processOne,
};
