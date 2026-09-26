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

const { GoogleGenerativeAI } = require('@google/generative-ai');

async function computeSemanticScore(resumeText, jobDescription) {
  if (!process.env.GEMINI_API_KEY) return null;

  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `You are a technical job-matching assistant.
Given the resume text and job description below, rate how well the candidate
matches the job on a scale of 0 to 100.

Return ONLY a raw JSON object with exactly two keys:
{
  "score": <integer 0-100>,
  "rationale": "<one sentence explaining the score>"
}

Do not include markdown, code fences, or any other text outside the JSON.

Resume (first 2000 chars):
${resumeText.substring(0, 2000)}

Job Description (first 1500 chars):
${jobDescription.substring(0, 1500)}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const result = await model.generateContent(prompt, {
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);

    let text = result.response.text().trim();
    if (text.startsWith('\`\`\`json')) {
       text = text.substring(7);
    }
    if (text.startsWith('\`\`\`')) {
       text = text.substring(3);
    }
    if (text.endsWith('\`\`\`')) {
       text = text.substring(0, text.length - 3);
    }

    const data = JSON.parse(text);
    return {
      score: parseInt(data.score, 10),
      rationale: data.rationale
    };
  } catch (err) {
    console.error("Gemini Scoring Error:", err.message);
    return null;
  }
}

async function computeFinalScore(resume, job) {
  const keywordScore = computeMatchScore(resume.skills || [], job.skills || []);
  
  if (keywordScore >= 60) {
    return { score: keywordScore, rationale: null };
  }

  if (resume.extractedText && job.description) {
    const semanticResult = await computeSemanticScore(resume.extractedText, job.description);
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

module.exports = { computeMatchScore, computeFinalScore };
