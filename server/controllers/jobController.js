const Job = require('../models/Job');
const Resume = require('../models/Resume');
const { computeMatchScore } = require('../utils/score');


exports.getJobs = async (req, res) => {
  try {
    const query = (req.query.q || '').trim().toLowerCase();
    const location = (req.query.location || '').trim();
    
    // Build a MongoDB query filter
    const filter = {};
    if (query) {
      filter.$or = [
        { title: { $regex: query, $options: 'i' } },
        { company: { $regex: query, $options: 'i' } },
        { skills: { $regex: query, $options: 'i' } }
      ];
    }
    if (location) {
      filter.location = { $regex: location, $options: 'i' };
    }
    
    // Query directly from the unified Job collection (populated by cron)
    let allJobs = await Job.find(filter).sort({ postedAt: -1 }).lean();
    
    // (Optional) still deduplicate just in case
    let liveJobs = [];
    const uniqueJobsMap = new Map();
    
    for (const job of allJobs) {
      const key = `${job.title}-${job.company}`.toLowerCase();
      if (!uniqueJobsMap.has(key)) {
        uniqueJobsMap.set(key, job);
      }
    }
    
    const uniqueJobs = Array.from(uniqueJobsMap.values());
    const resume = await Resume.findOne({ user: req.user.id });
    const resumeSkills = resume ? resume.skills : [];

    const jobsWithScores = uniqueJobs.map(job => {
      const jobObj = job._id ? (job.toObject ? job.toObject() : job) : job;
      return {
        ...jobObj,
        matchScore: computeMatchScore(resumeSkills, jobObj.skills),
      };
    });

    res.json(jobsWithScores);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getJobById = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: 'Job not found' });

    const resume = await Resume.findOne({ user: req.user.id });
    
    let matchScore = null;
    let scoreRationale = '';
    
    if (resume) {
      const { computeFinalScore } = require('../utils/score');
      const { evaluateSemanticMatch } = require('../adapters/geminiScorer');
      const finalResult = await computeFinalScore(resume, job, evaluateSemanticMatch);
      matchScore = finalResult.score;
      if (finalResult.rationale) {
        scoreRationale = finalResult.rationale;
      }
    } else {
      const { computeMatchScore } = require('../utils/score');
      matchScore = computeMatchScore([], job.skills);
    }

    res.json({ ...job.toObject(), matchScore, scoreRationale });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.createJob = async (req, res) => {
  try {
    const job = new Job(req.body);
    await job.save();
    res.status(201).json(job);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: 'Server error' });
  }
};
