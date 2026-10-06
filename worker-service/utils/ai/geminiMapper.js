const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({});

async function mapFields(a11yTree, userProfileSchema, retries = 3) {
  const prompt = `You are an expert at mapping Job Application forms to a User Profile.
Below is the Accessibility (A11y) Tree of a form:
${typeof a11yTree === 'string' ? a11yTree : JSON.stringify(a11yTree, null, 2)}

Below is the User Profile Schema:
${JSON.stringify(userProfileSchema, null, 2)}

Generate a JSON object mapping the input field names or accessible names from the A11y Tree to the corresponding keys in the User Profile Schema.
Output ONLY valid JSON.`;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });
      let text = response.text || '{}';
      text = text.replace(/^```json/, '').replace(/```$/, '').trim();
      return JSON.parse(text);
    } catch (e) {
      console.error(`[GeminiMapper] Error on attempt ${attempt}:`, e.message);
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, 2000 * Math.pow(2, attempt - 1)));
      }
    }
  }

  console.warn('[GeminiMapper] All retries exhausted — returning empty mapping.');
  return {};
}

module.exports = { mapFields };
