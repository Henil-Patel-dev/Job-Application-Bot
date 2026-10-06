const { GoogleGenAI } = require('@google/genai');
const crypto = require('crypto');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || 'dummy_key' });

/**
 * Maps the extracted A11y Tree to the User's Profile schema using Gemini.
 * @param {Object} a11yTree - The accessibility tree snapshot.
 * @param {Object} userProfileSchema - The expected structure of the user's profile.
 * @returns {Promise<Object>} The mapped values.
 */
async function mapFields(a11yTree, userProfileSchema) {
  const prompt = `
    You are an expert at mapping Job Application forms to a User Profile.
    Below is the Accessibility (A11y) Tree of a form:
    ${JSON.stringify(a11yTree, null, 2)}

    Below is the User Profile Schema:
    ${JSON.stringify(userProfileSchema, null, 2)}

    Please generate a JSON object mapping the input field names or accessible names from the A11y Tree to the corresponding keys in the User Profile Schema.
    Output ONLY valid JSON.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    let text = response.text;
    if (text.startsWith('```json')) {
      text = text.replace(/^```json/, '').replace(/```$/, '').trim();
    }
    return JSON.parse(text);
  } catch (error) {
    console.error('[GeminiMapper] Error mapping fields:', error.message);
    return {};
  }
}

/**
 * Computes an MD5 hash of the A11y tree to be used as a cache key.
 * @param {string|Object} a11yTree - The tree to hash (YAML string or object).
 * @returns {string} The hash.
 */
function hashA11yTree(a11yTree) {
  const content = typeof a11yTree === 'string' ? a11yTree : JSON.stringify(a11yTree);
  return crypto.createHash('md5').update(content).digest('hex');
}

module.exports = {
  mapFields,
  hashA11yTree
};
