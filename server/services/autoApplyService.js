const User = require('../models/User');
const Application = require('../models/Application');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const AutoApplyTask = require('../models/AutoApplyTask');
const { scoreApplication } = require('../utils/score');
const { visibleTo } = require('../utils/jobVisibility');
const { notifyUser } = require('../utils/sseManager');


async function executeAutoApply(userId) {
  const user = await User.findById(userId).lean();
  if (!user || !user.autoApply || !user.autoApply.active) {
    throw new Error('Auto apply is not active.');
  }

  const { minMatchScore, maxPerDay } = user.autoApply;
  
  // Find jobs not yet applied to or already in an active AutoApplyTask
  const [existingApps, activeTasks] = await Promise.all([
    Application.find({ user: userId }).select('job').lean(),
    AutoApplyTask.find({
      user: userId,
      $or: [
        { status: { $in: ['Queued', 'Applying', 'User Action Required', 'Submitted'] } },
        { submitAttemptedAt: { $ne: null } },
      ],
    }).select('job').lean(),
  ]);
  const excludedJobIds = [
    ...existingApps.map(a => a.job),
    ...activeTasks.map(t => t.job),
  ];
  
  const [jobs, resume] = await Promise.all([
    Job.find({ _id: { $nin: excludedJobIds }, ...visibleTo(userId) }).sort({ postedAt: -1 }).limit(100).lean(),
    Resume.findOne({ user: userId }).lean()
  ]);
  
  let appliedCount = 0;
  const BATCH_SIZE = 5;

  for (let i = 0; i < jobs.length && appliedCount < maxPerDay; i += BATCH_SIZE) {
    const batch = jobs.slice(i, i + BATCH_SIZE);
    const scored = await Promise.allSettled(
      batch.map(async (job) => {
        const res = resume ? await scoreApplication(resume, job) : { score: 0 };
        return { job, score: res.score || 0 };
      })
    );

    for (const outcome of scored) {
      if (appliedCount >= maxPerDay) break;
      if (outcome.status !== 'fulfilled') continue;
      const { job, score } = outcome.value;
      if (score >= minMatchScore) {
        let task;
        try {
          task = await AutoApplyTask.create({
            user: userId,
            job: job._id,
            status: 'Queued',
            logs: [{ message: 'Task enqueued by auto-apply scheduler.' }]
          });
        } catch (err) {
          if (err?.code === 11000) continue; // another run queued it first
          throw err;
        }
        notifyUser(userId, {
          type: 'task_created',
          taskId: String(task._id),
          status: 'Queued',
          log: 'Task enqueued by auto-apply scheduler.'
        });
        appliedCount++;
      }
    }
  }
  
  return { appliedCount };
}

module.exports = { executeAutoApply };
