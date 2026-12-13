const { ask } = require('./geminiAdapter');

async function evaluateSemanticMatch(resumeText, jobDescription) {
  if (!process.env.GEMINI_API_KEY) return null;

  try {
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

    const text = await ask(prompt);
    const data = JSON.parse(text);
    const rawScore = Number(data.score);
    if (!Number.isFinite(rawScore)) return null;
    return {
      score: Math.min(100, Math.max(0, Math.round(rawScore))),
      rationale: typeof data.rationale === 'string' ? data.rationale : ''
    };
  } catch (err) {
    console.error("Gemini Scoring Error:", err.message);
    return null;
  }
}

module.exports = { evaluateSemanticMatch };
