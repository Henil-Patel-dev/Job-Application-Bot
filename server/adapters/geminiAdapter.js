const { GoogleGenAI } = require('@google/genai');


function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not set.');
  }
  return new GoogleGenAI({});
}

const MODELS = ['gemini-3-flash-preview', 'gemini-3.5-flash-lite'];

/**
 * Sends a prompt to Gemini and returns the raw text response.
 * Falls back across MODELS on transient/availability errors and strips markdown fences.
 * @param {string} prompt
 * @returns {Promise<string>}
 */
async function ask(prompt) {
  const ai = getClient();
  let lastErr;
  for (const model of MODELS) {
    try {
      const result = await ai.models.generateContent({ model, contents: prompt });
      let text = (result.text || '').trim();
      if (text.startsWith('```json')) text = text.slice(7);
      if (text.startsWith('```')) text = text.slice(3);
      if (text.endsWith('```')) text = text.slice(0, -3);
      return text.trim();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

module.exports = { ask };
