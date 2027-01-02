const { evaluateSemanticMatch } = require('../adapters/geminiScorer');
const { evaluateStrictFit } = require('./eligibilityFilter');

function normalizeList(arr = []) {
  return [...new Set((Array.isArray(arr) ? arr : []).map((s) => String(s || '').trim()).filter(Boolean))];
}

/**
 * Compute explainable skill match + hard eligibility penalty.
 * Returns null score when candidate has no resume skills (cold start) or job lists no skills.
 */
function computeMatchDetails(resumeSkills = [], jobSkills = [], jobMeta = null) {
  const cleanResume = normalizeList(resumeSkills);
  const cleanJob = normalizeList(jobSkills);

  const fit = jobMeta ? evaluateStrictFit(jobMeta) : { eligible: true, reasons: [] };

  if (cleanResume.length === 0) {
    return {
      score: null,
      state: 'cold_start',
      matchedSkills: [],
      missingSkills: cleanJob.slice(0, 6),
      strictEligible: fit.eligible,
      fitReasons: fit.reasons,
    };
  }
  if (cleanJob.length === 0) {
    return {
      score: null,
      state: 'unscored',
      matchedSkills: [],
      missingSkills: [],
      strictEligible: fit.eligible,
      fitReasons: fit.reasons,
    };
  }

  const resumeSet = new Set(cleanResume.map((s) => s.toLowerCase()));
  const matchedSkills = cleanJob.filter((s) => resumeSet.has(s.toLowerCase()));
  const missingSkills = cleanJob.filter((s) => !resumeSet.has(s.toLowerCase()));

  // Weighted base: skill coverage (85%) + small bonus for having multiple hits (15%), capped at 95 without semantic check.
  const coverage = matchedSkills.length / cleanJob.length;
  const hitBonus = Math.min(15, matchedSkills.length * 3);
  let score = Math.round(Math.min(95, coverage * 80 + hitBonus));

  // Hard eligibility cap: ineligible senior / foreign / off-target roles never masquerade as 100% fits.
  if (!fit.eligible) {
    score = Math.min(score, 25);
  }

  return {
    score,
    state: fit.eligible ? 'scored' : 'blocked',
    matchedSkills,
    missingSkills,
    strictEligible: fit.eligible,
    fitReasons: fit.reasons,
  };
}

function computeMatchScore(resumeSkills = [], jobSkills = [], jobMeta = null) {
  return computeMatchDetails(resumeSkills, jobSkills, jobMeta).score;
}

async function scoreApplication(resume, job) {
  const details = computeMatchDetails(resume?.skills || [], job?.skills || [], job);
  const keywordScore = details.score ?? 0;
  const keywordRationale = details.state === 'cold_start'
    ? 'Upload a resume with skills for accurate scoring.'
    : details.matchedSkills.length > 0
      ? `Matched ${details.matchedSkills.length}/${(job.skills || []).length} skills: ${details.matchedSkills.slice(0, 5).join(', ')}.${details.fitReasons.length ? ` Blocker: ${details.fitReasons.join('; ')}.` : ''}`
      : details.fitReasons.length
        ? `Blocker: ${details.fitReasons.join('; ')}.`
        : null;

  if (!details.strictEligible) {
    return { score: details.score ?? 0, rationale: keywordRationale };
  }

  if (keywordScore >= 60 && details.score !== null) {
    return { score: keywordScore, rationale: keywordRationale };
  }

  if (resume?.extractedText && job?.description) {
    const semanticResult = await evaluateSemanticMatch(resume.extractedText, job.description);
    if (semanticResult) {
      const finalScore = Math.max(keywordScore, semanticResult.score);
      return {
        score: finalScore,
        rationale: finalScore === semanticResult.score ? semanticResult.rationale : keywordRationale,
      };
    }
  }

  return { score: details.score, rationale: keywordRationale };
}

module.exports = { computeMatchScore, computeMatchDetails, scoreApplication, computeFinalScore: scoreApplication };
