const Job = require('../models/Job');
const Resume = require('../models/Resume');
const JobCache = require('../models/JobCache');
const scraper = require('../utils/scraper');
const { computeMatchScore } = require('../utils/score');

exports.getJobs = async (req, res) => {
  try {
    const query = (req.query.q || '').trim().toLowerCase();
    const location = (req.query.location || '').trim();
    
    let seededJobs = await Job.find().sort({ postedAt: -1 }).lean();
    let liveJobs = [];
    
    if (query) {
      const source = 'freehire';
      let cached = await JobCache.findOne({ query, source });
      
      if (!cached || new Date() > cached.expiresAt) {
        try {
          const freshJobs = await scraper.scrape(source, query, location);
          const expiresAt = new Date();
          expiresAt.setHours(expiresAt.getHours() + 8);
          
          cached = await JobCache.findOneAndUpdate(
            { query, source },
            { 
              query, 
              location, 
              source, 
              jobs: freshJobs, 
              fetchedAt: new Date(),
              expiresAt
            },
            { upsert: true, new: true }
          );
        } catch (scrapeErr) {
          console.error('Scraping error:', scrapeErr);
        }
      }
      
      if (cached && cached.jobs) {
        liveJobs = cached.jobs;
      }
    }
    
    const allJobs = [...liveJobs, ...seededJobs];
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
      const finalResult = await computeFinalScore(resume, job);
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
