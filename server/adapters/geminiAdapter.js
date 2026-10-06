const { GoogleGenAI } = require('@google/genai');


function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not set.');
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

/**
 * Sends a prompt to Gemini and returns the raw text response.
 * Strips markdown code fences if present.
 * @param {string} prompt
 * @returns {Promise<string>}
 */
async function ask(prompt) {
  const ai = getClient();
  const result = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });
  let text = (result.text || '').trim();
  if (text.startsWith('```json')) text = text.slice(7);
  if (text.startsWith('```')) text = text.slice(3);
  if (text.endsWith('```')) text = text.slice(0, -3);
  return text.trim();
}

module.exports = { ask };
