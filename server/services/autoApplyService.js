const User = require('../models/User');
const Application = require('../models/Application');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const { computeFinalScore } = require('../utils/score');
const { evaluateSemanticMatch } = require('../adapters/geminiScorer');

async function executeAutoApply(userId) {
  const user = await User.findById(userId);
  if (!user || !user.autoApply || !user.autoApply.active) {
    throw new Error('Auto apply is not active.');
  }

  const { minMatchScore, maxPerDay } = user.autoApply;
  
  // Find jobs not yet applied to
  const existingApps = await Application.find({ user: userId }).select('job');
  const appliedJobIds = existingApps.map(a => a.job);
  
  const jobs = await Job.find({ _id: { $nin: appliedJobIds } });
  const resume = await Resume.findOne({ user: userId });
  
  let appliedCount = 0;
  
  for (const job of jobs) {
    if (appliedCount >= maxPerDay) break;
    
    let score = 0;
    let scoreRationale = '';
    
    if (resume) {
      const finalResult = await computeFinalScore(resume, job, evaluateSemanticMatch);
      score = finalResult.score;
      if (finalResult.rationale) {
        scoreRationale = finalResult.rationale;
      }
    }
    
    if (score >= minMatchScore) {
      await Application.create({
        user: userId,
        job: job._id,
        matchScore: score,
        scoreRationale: scoreRationale
      });
      appliedCount++;
    }
  }
  
  return { appliedCount };
}

module.exports = { executeAutoApply };
