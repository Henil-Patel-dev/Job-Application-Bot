const { GoogleGenAI } = require('@google/genai');

async function evaluateSemanticMatch(resumeText, jobDescription) {
  if (!process.env.GEMINI_API_KEY) return null;

  try {
    const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    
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

    const result = await genai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    let text = result.text.trim();
    if (text.startsWith('```json')) {
       text = text.substring(7);
    }
    if (text.startsWith('```')) {
       text = text.substring(3);
    }
    if (text.endsWith('```')) {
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

module.exports = { evaluateSemanticMatch };
