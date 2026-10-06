const { evaluateSemanticMatch } = require('../adapters/geminiScorer');

/**
 * computeMatchScore(resumeSkills, jobSkills)
 *
 * Returns an integer 0-100 representing how many of the job's required
 * skills appear in the candidate's resume skills list.
 *
 * Formula: (overlapping skill count / total job skills) * 100
 *
 * Case-insensitive: "React" and "react" are treated as the same skill.
 * Zero-safe: if the job lists no skills, returns 0 (avoids divide-by-zero).
 */
function computeMatchScore(resumeSkills = [], jobSkills = []) {
  // Guard: nothing to compare against
  if (jobSkills.length === 0) return 0;

  // Normalize to lowercase so "React" == "react"
  const resumeSet = new Set(resumeSkills.map(s => s.toLowerCase().trim()));

  // Count how many of the job's required skills appear in the resume
  const matched = jobSkills.filter(s => resumeSet.has(s.toLowerCase().trim())).length;

  // Express as a rounded 0-100 integer
  return Math.round((matched / jobSkills.length) * 100);
}

/**
 * scoreApplication(resume, job)
 *
 * Deep interface: returns { score, rationale } without the caller knowing
 * whether keyword or semantic scoring was used.
 *
 * Strategy:
 *   1. Keyword match (fast, free). If >= 60, use it directly.
 *   2. Semantic match via Gemini (slower, may be null if API unavailable).
 *      Use the higher of keyword vs semantic; return null rationale when
 *      keyword wins.
 */
async function scoreApplication(resume, job) {
  const keywordScore = computeMatchScore(resume.skills || [], job.skills || []);

  if (keywordScore >= 60) {
    return { score: keywordScore, rationale: null };
  }

  if (resume.extractedText && job.description) {
    const semanticResult = await evaluateSemanticMatch(resume.extractedText, job.description);
    if (semanticResult) {
      const finalScore = Math.max(keywordScore, semanticResult.score);
      return {
        score: finalScore,
        rationale: finalScore === semanticResult.score ? semanticResult.rationale : null
      };
    }
  }

  return { score: keywordScore, rationale: null };
}

module.exports = { computeMatchScore, scoreApplication };
