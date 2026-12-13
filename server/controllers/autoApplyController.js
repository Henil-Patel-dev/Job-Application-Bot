const Job = require('../models/Job');
const Application = require('../models/Application');
const Resume = require('../models/Resume');
const User = require('../models/User');
const { computeMatchScore } = require('../utils/score');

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
      Job.find(jobQuery).sort({ postedAt: -1 }).limit(200).lean(),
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
    const jobExists = await Job.exists({ _id: jobId });
    if (!jobExists) {
      return res.status(404).json({ message: 'Job not found.' });
    }
    const AutoApplyTask = require('../models/AutoApplyTask');
    const task = await AutoApplyTask.create({
      user: req.user.id,
      job: jobId,
      status: 'Queued',
      logs: [{ message: 'Task enqueued manually.' }]
    });
    res.status(201).json(task);
  } catch (err) {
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
