const mongoose = require('mongoose');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const User = require('../models/User');
const { computeMatchDetails, computeMatchScore } = require('../utils/score');
const { assertSafeExternalUrl } = require('../utils/urlValidator');
const { evaluateStrictFit } = require('../utils/eligibilityFilter');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cleanJobTitle = (title) => String(title || '').replace(/^\s*(?:job\s*title\s*[:\-]?\s*)+/i, '').replace(/\s+/g, ' ').trim();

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
    const allJobs = await Job.find(filter).sort({ postedAt: -1 }).limit(200).lean();
    
    // Deduplicate by normalized cleaned title-company-location
    const uniqueJobsMap = new Map();
    
    for (const job of allJobs) {
      const cleaned = cleanJobTitle(job.title);
      const key = `${cleaned}-${job.company}-${job.location || ''}`.toLowerCase();
      if (!uniqueJobsMap.has(key)) {
        uniqueJobsMap.set(key, { ...job, title: cleaned });
      }
    }
    
    const uniqueJobs = Array.from(uniqueJobsMap.values());
    const [resume, user] = await Promise.all([
      Resume.findOne({ user: req.user.id }).lean(),
      User.findById(req.user.id).select('savedJobs hiddenJobs blockedCompanies followedCompanies').lean(),
    ]);
    const resumeSkills = resume ? resume.skills : [];
    const savedSet = new Set((user?.savedJobs || []).map(String));
    const hiddenSet = new Set((user?.hiddenJobs || []).map(String));
    const blockedSet = new Set((user?.blockedCompanies || []).map((c) => String(c).toLowerCase()));
    const followedSet = new Set((user?.followedCompanies || []).map((c) => String(c).toLowerCase()));

    const strictFit = String(req.query.strict || '') === 'true';
    const savedOnly = String(req.query.saved || '') === 'true';
    const includeHidden = String(req.query.includeHidden || '') === 'true';
    const jobsWithScores = uniqueJobs
      .filter((job) => {
        const idStr = String(job._id);
        const compKey = String(job.company || '').toLowerCase();
        if (!includeHidden && hiddenSet.has(idStr)) return false;
        if (savedOnly && !savedSet.has(idStr)) return false;
        if (strictFit && blockedSet.has(compKey)) return false;
        return true;
      })
      .map(job => {
        const jobObj = job._id ? (job.toObject ? job.toObject() : job) : job;
        const details = computeMatchDetails(resumeSkills, jobObj.skills, jobObj);
        const compKey = String(jobObj.company || '').toLowerCase();
        return {
          ...jobObj,
          matchScore: details.score,
          matchState: details.state,
          matchedSkills: details.matchedSkills.slice(0, 5),
          missingSkills: details.missingSkills.slice(0, 5),
          strictEligible: details.strictEligible && !blockedSet.has(compKey),
          fitReasons: blockedSet.has(compKey) ? ['Blocked company', ...details.fitReasons] : details.fitReasons,
          isSaved: savedSet.has(String(jobObj._id)),
          isFollowedCompany: followedSet.has(compKey),
        };
      })
      .filter(job => (!strictFit || job.strictEligible));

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
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: 'Job not found' });

    const resume = await Resume.findOne({ user: req.user.id });
    
    const details = computeMatchDetails(resume?.skills || [], job.skills, job);
    let matchScore = details.score;
    let scoreRationale = '';
    
    if (resume) {
      const { scoreApplication } = require('../utils/score');
      const finalResult = await scoreApplication(resume, job);
      matchScore = finalResult.score;
      if (finalResult.rationale) {
        scoreRationale = finalResult.rationale;
      }
    }

    res.json({
      ...job.toObject(),
      title: cleanJobTitle(job.title),
      matchScore,
      matchState: details.state,
      matchedSkills: details.matchedSkills,
      missingSkills: details.missingSkills,
      strictEligible: details.strictEligible,
      fitReasons: details.fitReasons,
      scoreRationale,
    });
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
