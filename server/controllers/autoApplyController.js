const Job = require('../models/Job');
const Application = require('../models/Application');
const Resume = require('../models/Resume');
const User = require('../models/User');
const { computeMatchScore } = require('../utils/score');

exports.getQueue = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user || !user.autoApply || !user.autoApply.active) {
      return res.status(400).json({ message: 'Auto apply is not active.' });
    }

    const { minMatchScore } = user.autoApply;
    
    const existingApps = await Application.find({ user: req.user.id }).select('job');
    const appliedJobIds = existingApps.map(a => a.job);
    
    let jobQuery = { _id: { $nin: appliedJobIds } };
    if (user.preferences && user.preferences.jobRole) {
       // Filter by jobRole keyword if set
       jobQuery.title = { $regex: user.preferences.jobRole, $options: 'i' };
    }
    
    const jobs = await Job.find(jobQuery);
    const resume = await Resume.findOne({ user: req.user.id });
    const userSkills = resume && resume.skills ? resume.skills : [];
    
    const queue = [];
    
    for (const job of jobs) {
      const score = computeMatchScore(userSkills, job.skills);
      if (score >= minMatchScore) {
        queue.push({
          ...job.toObject(),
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
    const { jobId } = req.body;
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
      .populate('job', 'title company location')
      .sort({ createdAt: -1 });
    res.json(tasks);
  } catch (err) {
    console.error("Get Tasks Error:", err);
    res.status(500).json({ message: 'Server error' });
  }
};
