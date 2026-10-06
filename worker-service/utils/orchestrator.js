const atsRegistry = require('./ats/index');
require('../models/Job');
const User = require('../models/User');
const Resume = require('../models/Resume');
const { runPlaywrightApply } = require('./playwrightRunner');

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

  // --- Database Checkpoint: check for cancellation before starting browser ---
  const AutoApplyTask = require('../models/AutoApplyTask');
  const freshTask = await AutoApplyTask.findById(task._id);
  if (!freshTask || freshTask.isCancelled) {
    console.log(`[Worker] Task ${task._id} was cancelled. Aborting.`);
    task.status = 'Failed';
    task.logs.push({ message: 'Cancelled by user before Playwright launch.' });
    await task.save();
    return;
  }

  // Playwright execution with real network interception
  const jobUrl = task.job.sourceUrl || '';
  console.log(`[Worker] Launching Playwright for: ${jobUrl || 'no URL, using stub'}`);

  // Build user profile for form filling
  const resume = await Resume.findOne({ user: userId });
  const userProfile = {
    name:     task.user.name  || '',
    email:    task.user.email || '',
    phone:    task.user.phone || '',
    skills:   resume?.skills  || [],
    summary:  resume?.summary || '',
    // resume text used for LLM context, not for file upload
    extractedText: resume?.extractedText || '',
  };
  // Resume file path — stored by the resume upload route under /uploads/resumes/
  const resumeLocalPath = resume?.fileUrl
    ? require('path').join(__dirname, '../../server', resume.fileUrl.replace(/^\//, ''))
    : null;

  let result = { success: false, screenshotPath: null, message: 'No URL provided for job.' };
  if (jobUrl) {
    result = await runPlaywrightApply(
      jobUrl,
      userProfile,
      resumeLocalPath,
      task.encryptedCookies || null,
      // onCaptchaDetected: update status and store partial cookies
      async (encCookies) => {
        task.status = 'User Action Required';
        if (encCookies) task.encryptedCookies = encCookies;
        task.logs.push({ message: 'Captcha/login wall detected. Waiting for user.' });
        await task.save();
        await notifyAPI(userId, task._id, 'User Action Required', 'Captcha/login wall detected.');
      }
    );
  }

  // If runner returned User Action Required, we already saved that state above
  if (result.requiresUserAction) return;

  if (result.encryptedCookies) task.encryptedCookies = result.encryptedCookies;

  const finalStatus = result.success ? 'Submitted' : 'Failed';
  task.status = finalStatus;
  if (result.screenshotPath) task.screenshotUrl = result.screenshotPath;
  task.logs.push({ message: result.message });
  await task.save();
  await notifyAPI(userId, task._id, finalStatus, result.message);
  console.log(`[Worker] Task ${task._id} finished: ${finalStatus}.`);
}

async function processPendingApplications() {
  console.log('[Worker] Polling for Queued AutoApplyTasks...');

  try {
    const MAX_CONCURRENT = parseInt(process.env.MAX_CONCURRENT_USERS || '5', 10);
    const AutoApplyTask = require('../models/AutoApplyTask');
    const queuedTasks = await AutoApplyTask
      .find({ status: 'Queued', isCancelled: false })
      .populate('job')
      .populate('user')
      .limit(MAX_CONCURRENT * 2); // fetch more than max to allow round-robin

    if (queuedTasks.length === 0) {
      console.log('[Worker] No Queued tasks found.');
      return;
    }

    // Round-robin: interleave tasks from different users before capping concurrency
    const byUser = new Map();
    for (const t of queuedTasks) {
      const uid = String(t.user?._id || t.user);
      if (!byUser.has(uid)) byUser.set(uid, []);
      byUser.get(uid).push(t);
    }
    const interleaved = [];
    const userQueues = [...byUser.values()];
    let added = true;
    while (added && interleaved.length < MAX_CONCURRENT) {
      added = false;
      for (const queue of userQueues) {
        if (queue.length > 0 && interleaved.length < MAX_CONCURRENT) {
          interleaved.push(queue.shift());
          added = true;
        }
      }
    }

    console.log(`[Worker] Processing ${interleaved.length} tasks concurrently (max=${MAX_CONCURRENT}).`);
    await Promise.all(interleaved.map(task => processOne(task)));
  } catch (err) {
    console.error('[Worker] Error processing tasks:', err.message);
  }
}

module.exports = {
  processPendingApplications,
  _processOne: processOne,
};
