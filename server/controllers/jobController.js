const mongoose = require('mongoose');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const { computeMatchScore } = require('../utils/score');
const { assertSafeExternalUrl } = require('../utils/urlValidator');
const { visibleTo, withVisibility } = require('../utils/jobVisibility');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.getJobs = async (req, res) => {
  try {
    const query = escapeRegex((req.query.q || '').trim().toLowerCase());
    const location = escapeRegex((req.query.location || '').trim());
    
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
      filter.location = location.toLowerCase() === 'india'
        ? { $regex: 'india|bengaluru|bangalore|hyderabad|pune|mumbai|gurugram|gurgaon|noida|chennai', $options: 'i' }
        : { $regex: location, $options: 'i' };
    }
    
    // Query directly from the unified Job collection (populated by cron)
    const allJobs = await Job.find(withVisibility(filter, req.user.id)).sort({ postedAt: -1 }).limit(200).lean();
    
    // Deduplicate by title-company-location in case legacy rows lack jobHash
    const uniqueJobsMap = new Map();
    
    for (const job of allJobs) {
      const key = `${job.title}-${job.company}-${job.location || ''}`.toLowerCase();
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
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid job ID' });
    }
    const job = await Job.findOne({ _id: req.params.id, ...visibleTo(req.user.id) });
    if (!job) return res.status(404).json({ message: 'Job not found' });

    const resume = await Resume.findOne({ user: req.user.id });
    
    let matchScore = null;
    let scoreRationale = '';
    
    if (resume) {
      const { scoreApplication } = require('../utils/score');
      const finalResult = await scoreApplication(resume, job);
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
    const { title, company, location, type, description, skills, salary, sourceUrl } = req.body || {};
    let cleanSourceUrl = sourceUrl;
    if (sourceUrl) {
      try {
        cleanSourceUrl = await assertSafeExternalUrl(sourceUrl);
      } catch (urlErr) {
        return res.status(400).json({ message: urlErr.message });
      }
    }
    const job = new Job({
      title,
      company,
      location,
      type,
      description,
      skills: Array.isArray(skills) ? skills : [],
      salary,
      sourceUrl: cleanSourceUrl,
      createdBy: req.user.id,
    });
    await job.save();
    res.status(201).json(job);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: 'Server error' });
  }
};
