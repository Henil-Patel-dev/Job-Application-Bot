const Job = require('../models/Job');
const Application = require('../models/Application');
const Resume = require('../models/Resume');
const User = require('../models/User');
const { computeMatchScore } = require('../utils/score');
const { cleanAnswers } = require('../utils/answers');
const { visibleTo, withVisibility } = require('../utils/jobVisibility');

exports.getQueue = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).lean();
    if (!user || !user.autoApply || !user.autoApply.active) {
      return res.status(400).json({ message: 'Auto apply is not active.' });
    }

    const { minMatchScore } = user.autoApply;
    
    const existingApps = await Application.find({ user: req.user.id }).select('job').lean();
    const appliedJobIds = existingApps.map(a => a.job);
    
    let jobQuery = { _id: { $nin: appliedJobIds } };
    if (user.preferences && user.preferences.jobRole) {
       // Filter by jobRole keyword if set
       const safeRole = String(user.preferences.jobRole).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
       jobQuery.title = { $regex: safeRole, $options: 'i' };
    }
    
    const [jobs, resume] = await Promise.all([
      Job.find(withVisibility(jobQuery, req.user.id)).sort({ postedAt: -1 }).limit(200).lean(),
      Resume.findOne({ user: req.user.id }).lean()
    ]);
    const userSkills = resume && resume.skills ? resume.skills : [];
    
    const queue = [];
    
    for (const job of jobs) {
      const score = computeMatchScore(userSkills, job.skills);
      if (score >= minMatchScore) {
        queue.push({
          ...job,
          matchScore: score
        });
      }
    }
    
    queue.sort((a, b) => b.matchScore - a.matchScore);
    
    res.json(queue);
  } catch (err) {
    console.error("Auto Apply Queue Error:", err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.enqueueTask = async (req, res) => {
  try {
    const { jobId } = req.body || {};
    const mongoose = require('mongoose');
    if (!jobId || !mongoose.Types.ObjectId.isValid(jobId)) {
      return res.status(400).json({ message: 'Valid jobId is required.' });
    }
    const jobExists = await Job.exists({ _id: jobId, ...visibleTo(req.user.id) });
    if (!jobExists) {
      return res.status(404).json({ message: 'Job not found.' });
    }
    const AutoApplyTask = require('../models/AutoApplyTask');

    // Idempotency: never create a second application to the same job.
    if (await Application.exists({ user: req.user.id, job: jobId })) {
      return res.status(409).json({ message: 'You have already applied to this job.' });
    }
    const existing = await AutoApplyTask.findOne({
      user: req.user.id,
      job: jobId,
      $or: [
        { status: { $in: ['Queued', 'Applying', 'User Action Required', 'Submitted'] } },
        { submitAttemptedAt: { $ne: null } }, // may already have been sent
      ],
    }).select('_id status');
    if (existing) {
      return res.status(409).json({
        message: `An auto-apply task for this job already exists (${existing.status}).`,
        taskId: existing._id,
      });
    }

    const task = await AutoApplyTask.create({
      user: req.user.id,
      job: jobId,
      status: 'Queued',
      logs: [{ message: 'Task enqueued manually.' }]
    });
    res.status(201).json(task);
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: 'An auto-apply task for this job already exists.' });
    }
    console.error("Enqueue Task Error:", err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getTasks = async (req, res) => {
  try {
    const AutoApplyTask = require('../models/AutoApplyTask');
    const tasks = await AutoApplyTask.find({ user: req.user.id })
      .populate('job', 'title company location sourceUrl source')
      .sort({ createdAt: -1 });
    res.json(tasks);
  } catch (err) {
    console.error("Get Tasks Error:", err);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Re-queue a paused task. A task that already clicked submit may have gone through,
 * so it is only re-queued when the user explicitly confirms (confirmResubmit: true).
 */
exports.resumeTask = async (req, res) => {
  try {
    const AutoApplyTask = require('../models/AutoApplyTask');
    const { fieldOverrides, modeOverride, confirmResubmit, remember } = req.body || {};

    const current = await AutoApplyTask.findOne({
      _id: req.params.id,
      user: req.user.id,
      status: 'User Action Required',
    }).select('submitAttemptedAt');
    if (!current) {
      return res.status(404).json({ message: 'Task not found or not in User Action Required state.' });
    }
    if (current.submitAttemptedAt && confirmResubmit !== true) {
      return res.status(409).json({
        message: 'This application may already have been submitted. Check the screenshot and your email, then confirm to retry.',
        requiresConfirmation: true,
      });
    }

    const update = {
      status: 'Queued',
      isCancelled: false,
      deferredUntil: null,
      $push: {
        logs: {
          message: Array.isArray(fieldOverrides) && fieldOverrides.length
            ? 'Re-queued with edited form fields.'
            : 'Re-queued by user.',
        },
      },
    };
    if (current.submitAttemptedAt) update.submitAttemptedAt = null; // user confirmed a retry
    if (Array.isArray(fieldOverrides)) {
      update.fieldOverrides = fieldOverrides
        .filter((f) => f && typeof f.label === 'string' && f.label.trim())
        .map((f) => ({ label: f.label.trim(), value: String(f.value ?? '') }));
    }
    if (modeOverride === 'semi-auto' || modeOverride === 'fully-auto') {
      update.modeOverride = modeOverride;
    }
    const task = await AutoApplyTask.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id, status: 'User Action Required' },
      update,
      { new: true }
    );
    if (!task) return res.status(404).json({ message: 'Task not found or not in User Action Required state.' });

    // "Remember these answers": keep them for the same questions on later applications.
    if (Array.isArray(remember) && remember.length) {
      const user = await User.findById(req.user.id);
      const added = remember.map((f) => ({ question: f?.label, answer: f?.value }));
      user.autoApply.answers = cleanAnswers([...(user.autoApply.answers || []), ...added]);
      await user.save();
    }
    res.json({ ok: true, task });
  } catch (err) {
    console.error('Resume Task Error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
