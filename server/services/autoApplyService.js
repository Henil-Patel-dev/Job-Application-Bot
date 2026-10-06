const User = require('../models/User');
const Application = require('../models/Application');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const { scoreApplication } = require('../utils/score');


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
      const finalResult = await scoreApplication(resume, job);
      score = finalResult.score;
      if (finalResult.rationale) {
        scoreRationale = finalResult.rationale;
      }
    }
    
    if (score >= minMatchScore) {
      const AutoApplyTask = require('../models/AutoApplyTask');
      await AutoApplyTask.create({
        user: userId,
        job: job._id,
        status: 'Queued',
        logs: [{ message: 'Task enqueued by auto-apply scheduler.' }]
      });
      appliedCount++;
    }
  }
  
  return { appliedCount };
}

module.exports = { executeAutoApply };
