require('../models/Job');
require('../models/User');
const Application = require('../models/Application');
const Resume = require('../models/Resume');
const { runPlaywrightApply } = require('./playwrightRunner');
const { preflight } = require('./preflight');
const { startOfUtcDay } = require('./submissionGuard');

const DAILY_CAP = process.env.MAX_AUTO_SUBMITS_PER_DAY || '20';

const API_BASE = process.env.MAIN_API_URL || 'http://localhost:5001/api';
const WORKER_SECRET = process.env.WORKER_SECRET || '';

async function notifyAPI(userId, taskId, status, log, extra = {}) {
  try {
    const res = await fetch(`${API_BASE}/auto-apply/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-worker-secret': WORKER_SECRET,
      },
      body: JSON.stringify({ userId: String(userId), taskId: String(taskId), status, log, ...extra }),
    });
    if (!res.ok) {
      console.warn(`[Worker] SSE notify returned ${res.status}`);
    }
  } catch (err) {
    // Non-fatal: SSE notification failure should not abort the task
    console.warn('[Worker] SSE notify failed:', err.message);
  }
}

async function processOne(task) {
  const AutoApplyTask = require('../models/AutoApplyTask');
  if (!task.job || !task.user) {
    console.error(`[Worker] Invalid task ${task._id} missing job or user.`);
    await AutoApplyTask.findByIdAndUpdate(task._id, {
      $set: { status: 'Failed' },
      $push: { logs: { message: 'The job or account for this task no longer exists.' } },
    });
    return;
  }

  const userId = task.user._id || task.user;
  // Never send one user's details to a job another user typed in.
  if (task.job.createdBy && String(task.job.createdBy) !== String(userId)) {
    await AutoApplyTask.findByIdAndUpdate(task._id, {
      $set: { status: 'Failed' },
      $push: { logs: { message: 'This job posting is private to another account.' } },
    });
    return;
  }

  // Cheap checks first: never launch a browser for a duplicate or over-cap task.
  const pre = await preflight({
    userId,
    jobId: task.job._id,
    automationMode: task.modeOverride || task.user?.autoApply?.mode || 'semi-auto',
    Application,
    AutoApplyTask,
    // The user's own UI limit, bounded by the operator's hard ceiling. Either being
    // invalid makes the cap NaN, which preflight treats as "reached" (fail closed).
    dailyCap: Math.min(Number(task.user?.autoApply?.maxPerDay ?? 20), Number(DAILY_CAP)),
  });
  if (pre.action === 'defer') {
    console.log(`[Worker] Task ${task._id} deferred: ${pre.message}`);
    // Take it out of the fetch window until the cap resets, so it cannot block others.
    await AutoApplyTask.findOneAndUpdate(
      { _id: task._id, status: 'Queued' },
      { $set: { deferredUntil: new Date(startOfUtcDay().getTime() + 24 * 60 * 60 * 1000) } }
    );
    return;
  }
  if (pre.action === 'skip-duplicate') {
    await AutoApplyTask.findOneAndUpdate(
      { _id: task._id, status: 'Queued' },
      { $set: { status: 'Failed' }, $push: { logs: { message: pre.message } } }
    );
    await notifyAPI(userId, task._id, 'Failed', pre.message);
    return;
  }

  // Atomically claim task so overlapping cron ticks cannot double-process
  const claimed = await AutoApplyTask.findOneAndUpdate(
    { _id: task._id, status: 'Queued', isCancelled: false },
    { $set: { status: 'Applying' }, $push: { logs: { message: 'Task picked up by worker.' } } },
    { new: true }
  );
  if (!claimed) {
    return;
  }

  console.log(`[Worker] Processing task ${task._id} for Job ${task.job._id}`);
  await notifyAPI(userId, task._id, 'Applying', 'Task picked up by worker.');

  const path = require('path');
  const os = require('os');
  const fs = require('fs/promises');
  let tempResumePath = null;
  let submitAttempted = false;
  let recordedSubmitted = false;

  try {
    const freshTask = await AutoApplyTask.findById(task._id).select('isCancelled').lean();
    if (!freshTask || freshTask.isCancelled) {
      await AutoApplyTask.findByIdAndUpdate(task._id, {
        $set: { status: 'Failed' },
        $push: { logs: { message: 'Cancelled by user before Playwright launch.' } }
      });
      return;
    }

    const jobUrl = task.job.sourceUrl || '';
    console.log(`[Worker] Launching Playwright for: ${jobUrl || 'no URL, using stub'}`);

    const resume = await Resume.findOne({ user: userId }).lean();
    const userProfile = {
      name:     task.user.name  || '',
      email:    task.user.email || '',
      phone:    task.user.phone || '',
      location: task.user.location || '',
      skills:   resume?.skills  || [],
      summary:  resume?.summary || '',
      answers:  task.user.autoApply?.answers || [],
    };

    let resumeLocalPath = null;
    if (resume?.fileUrl) {
      if (/^https?:\/\//i.test(resume.fileUrl)) {
        try {
          const isCloudinary = resume.fileUrl.includes('res.cloudinary.com');
          const resp = isCloudinary
            ? await fetch(`${API_BASE}/resume/internal/${userId}/file`, { headers: { 'x-worker-secret': WORKER_SECRET } })
            : await fetch(resume.fileUrl);
          if (!resp.ok) console.warn(`[Worker] Resume download returned ${resp.status}`);
          if (resp.ok) {
            tempResumePath = path.join(os.tmpdir(), `resume_${task._id}.pdf`);
            await fs.writeFile(tempResumePath, Buffer.from(await resp.arrayBuffer()));
            resumeLocalPath = tempResumePath;
          }
        } catch (err) {
          console.warn('[Worker] Failed to download remote resume:', err.message);
        }
      } else {
        resumeLocalPath = path.join(__dirname, '../../server', resume.fileUrl.replace(/^\//, ''));
      }
    }

    let callbackFired = false;
    let result = { success: false, screenshotPath: null, message: 'No URL provided for job.' };
    if (jobUrl) {
      const initialCookies = claimed.encryptedCookies || task.user?.connections?.linkedin?.encryptedCookies || null;
      const automationMode = claimed.modeOverride || task.user?.autoApply?.mode || 'semi-auto';
      result = await runPlaywrightApply(
        jobUrl,
        userProfile,
        resumeLocalPath,
        initialCookies,
        async (encCookies) => {
          callbackFired = true;
          const update = {
            $set: { status: 'User Action Required', ...(encCookies ? { encryptedCookies: encCookies } : {}) },
            $push: { logs: { message: 'Captcha/login wall detected. Waiting for user.' } }
          };
          await AutoApplyTask.findByIdAndUpdate(task._id, update);
          await notifyAPI(userId, task._id, 'User Action Required', 'Captcha/login wall detected.');
        },
        {
          automationMode,
          expectResume: Boolean(resume?.fileUrl),
          fieldOverrides: claimed.fieldOverrides || [],
          // Persist intent BEFORE the submit click so a crash afterwards is never auto-retried.
          onSubmitAttempt: async () => {
            // Conditional: a cancel (or anything else moving the task) wins over the click.
            const ok = await AutoApplyTask.findOneAndUpdate(
              { _id: task._id, status: 'Applying', isCancelled: false },
              {
                $set: { submitAttemptedAt: new Date() },
                $push: { logs: { message: 'Submitting; awaiting confirmation.' } },
              }
            );
            submitAttempted = Boolean(ok);
            return submitAttempted;
          },
          onSemiAutoPause: async ({ encryptedCookies, screenshotPath, filledFields, missingRequired, needsReview }) => {
            callbackFired = true;
            const msg = missingRequired?.length
              ? `Missing required fields: ${missingRequired.join(', ')}. Open Edit Fields to complete.`
              : needsReview?.length
                ? `Paused for review: answers not taken from your profile (${needsReview.map((f) => f.label).join(', ')}).`
                : 'Form filled in semi-auto mode; paused before submit for review.';
            await AutoApplyTask.findByIdAndUpdate(task._id, {
              $set: {
                status: 'User Action Required',
                ...(encryptedCookies ? { encryptedCookies } : {}),
                ...(screenshotPath ? { screenshotUrl: screenshotPath } : {}),
                ...(Array.isArray(filledFields) ? { filledFields } : {}),
              },
              $push: { logs: { message: msg } },
            });
            await notifyAPI(userId, task._id, 'User Action Required', msg, {
              screenshotUrl: screenshotPath,
              filledFields,
            });
          },
        }
      );
    }

    if (result.requiresUserAction && callbackFired) return; // status already written by a callback

    if (result.requiresUserAction) {
      // Unverified submit / no submit button / not submitted: a human must look. NOT 'Failed'
      // (the form may have gone through) and NOT left as 'Applying' (the sweeper would retry it).
      await AutoApplyTask.findByIdAndUpdate(task._id, {
        $set: {
          status: 'User Action Required',
          ...(result.encryptedCookies ? { encryptedCookies: result.encryptedCookies } : {}),
          ...(result.screenshotPath ? { screenshotUrl: result.screenshotPath } : {}),
        },
        $push: { logs: { message: result.message } },
      });
      await notifyAPI(userId, task._id, 'User Action Required', result.message, {
        ...(result.screenshotPath ? { screenshotUrl: result.screenshotPath } : {}),
      });
      return;
    }

    const latest = await AutoApplyTask.findById(task._id).select('isCancelled').lean();
    // A confirmed submission is a fact: a late cancel cannot unsend it.
    const cancelledMidRun = Boolean(latest?.isCancelled) && !result.success;
    const finalStatus = cancelledMidRun ? 'Failed' : (result.success ? 'Submitted' : 'Failed');
    const finalMsg = cancelledMidRun ? 'Cancelled by user during execution.' : result.message;

    recordedSubmitted = finalStatus === 'Submitted';
    await AutoApplyTask.findByIdAndUpdate(task._id, {
      $set: {
        status: finalStatus,
        ...(result.encryptedCookies ? { encryptedCookies: result.encryptedCookies } : {}),
        ...(result.screenshotPath ? { screenshotUrl: result.screenshotPath } : {}),
      },
      $push: { logs: { message: finalMsg } }
    });

    if (finalStatus === 'Submitted') {
      await Application.findOneAndUpdate(
        { user: userId, job: task.job._id },
        {
          $setOnInsert: {
            user: userId,
            job: task.job._id,
            status: 'applied',
            source: 'autoapply',
            appliedAt: new Date(),
          }
        },
        { upsert: true }
      );
    }

    await notifyAPI(userId, task._id, finalStatus, finalMsg, {
      ...(result.screenshotPath ? { screenshotUrl: result.screenshotPath } : {}),
    });
    console.log(`[Worker] Task ${task._id} finished: ${finalStatus}.`);
  } catch (err) {
    console.error(`[Worker] Task ${task._id} error:`, err.message);
    // After a submit click the application may exist: never downgrade to 'Failed'.
    const status = recordedSubmitted ? 'Submitted' : submitAttempted ? 'User Action Required' : 'Failed';
    const message = submitAttempted && !recordedSubmitted
      ? `Worker error after submit (${err.message}). Check your email before retrying.`
      : `Worker error: ${err.message}`;
    await AutoApplyTask.findByIdAndUpdate(task._id, {
      $set: { status },
      $push: { logs: { message } }
    }).catch(() => {});
    await notifyAPI(userId, task._id, status, message);
  } finally {
    if (tempResumePath) await fs.unlink(tempResumePath).catch(() => {});
  }
}

/**
 * Picks up to `max` tasks, taking one per user in turn (oldest first within a user).
 */
function selectBatch(tasks, max) {
  const byUser = new Map();
  for (const t of tasks) {
    const uid = String(t.user?._id || t.user);
    if (!byUser.has(uid)) byUser.set(uid, []);
    byUser.get(uid).push(t);
  }
  const queues = [...byUser.values()];
  const picked = [];
  for (let round = 0; picked.length < max && queues.some((q) => q.length > round); round += 1) {
    for (const q of queues) {
      if (q[round] && picked.length < max) picked.push(q[round]);
    }
  }
  return picked;
}

let polling = false;

async function processPendingApplications() {
  // A slow batch must not overlap the next cron tick: the daily cap relies on it.
  if (polling) return;
  polling = true;
  console.log('[Worker] Polling for Queued AutoApplyTasks...');

  try {
    const MAX_CONCURRENT = parseInt(process.env.MAX_CONCURRENT_USERS || '5', 10);
    const AutoApplyTask = require('../models/AutoApplyTask');
    const queuedTasks = await AutoApplyTask
      .find({
        status: 'Queued',
        isCancelled: false,
        $or: [{ deferredUntil: null }, { deferredUntil: { $lte: new Date() } }],
      })
      .sort({ createdAt: 1 })
      .populate('job')
      .populate('user')
      .limit(500); // wide window so that fairness can see more than one user

    if (queuedTasks.length === 0) {
      console.log('[Worker] No Queued tasks found.');
      return;
    }

    const batch = selectBatch(queuedTasks, MAX_CONCURRENT);
    // Different users run concurrently; one user's tasks run one at a time, so each
    // cap check sees the submissions made before it.
    const perUser = new Map();
    for (const t of batch) {
      const uid = String(t.user?._id || t.user);
      perUser.set(uid, [...(perUser.get(uid) || []), t]);
    }
    console.log(`[Worker] Processing ${batch.length} tasks for ${perUser.size} user(s).`);
    await Promise.allSettled([...perUser.values()].map(async (tasks) => {
      for (const t of tasks) {
        await processOne(t).catch((err) => console.error(`[Worker] Task ${t._id} error:`, err.message));
      }
    }));
  } catch (err) {
    console.error('[Worker] Error processing tasks:', err.message);
  } finally {
    polling = false;
  }
}

module.exports = {
  processPendingApplications,
  selectBatch,
  _processOne: processOne,
};
