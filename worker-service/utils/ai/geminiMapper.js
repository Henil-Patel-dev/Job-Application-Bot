const https = require('https');
const crypto = require('crypto');

const GEMINI_ENDPOINT = 'generativelanguage.googleapis.com';
const GEMINI_PATH = '/v1beta/models/gemini-flash-latest:generateContent';

/**
 * Maps the extracted A11y Tree to the User's Profile schema using Gemini.
 * Uses raw HTTPS (not the SDK) because the AQ. key format requires X-goog-api-key
 * with an exact capital-X header that the @google/genai SDK lowercases internally.
 * @param {string|Object} a11yTree - The accessibility tree snapshot (YAML or object).
 * @param {Object} userProfileSchema - The expected structure of the user's profile.
 * @returns {Promise<Object>} The mapped values.
 */
async function mapFields(a11yTree, userProfileSchema, retries = 3) {
  const prompt = `You are an expert at mapping Job Application forms to a User Profile.
Below is the Accessibility (A11y) Tree of a form:
${typeof a11yTree === 'string' ? a11yTree : JSON.stringify(a11yTree, null, 2)}

Below is the User Profile Schema:
${JSON.stringify(userProfileSchema, null, 2)}

Generate a JSON object mapping the input field names or accessible names from the A11y Tree to the corresponding keys in the User Profile Schema.
Output ONLY valid JSON.`;

  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }]
  });

  for (let attempt = 1; attempt <= retries; attempt++) {
    const result = await new Promise((resolve) => {
      const req = https.request({
        hostname: GEMINI_ENDPOINT,
        path: GEMINI_PATH,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-goog-api-key': process.env.GEMINI_API_KEY
        }
      }, res => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          if (res.statusCode === 503) {
            console.warn(`[GeminiMapper] Model overloaded (503), attempt ${attempt}/${retries}.`);
            return resolve({ retry: true });
          }
          try {
            const parsed = JSON.parse(data);
            if (parsed.error) {
              console.error('[GeminiMapper] API error:', JSON.stringify(parsed.error));
              return resolve({ error: true });
            }
            let text = parsed.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
            text = text.replace(/^```json/, '').replace(/```$/, '').trim();
            resolve({ ok: true, mapping: JSON.parse(text) });
          } catch (e) {
            console.error('[GeminiMapper] Parse error:', e.message);
            resolve({ error: true });
          }
        });
      });
      req.on('error', err => {
        console.error('[GeminiMapper] Request error:', err.message);
        resolve({ error: true });
      });
      req.write(body);
      req.end();
    });

    if (result.ok) return result.mapping;
    if (result.error) return {};
    // retry: wait with exponential backoff (2s, 4s, 8s)
    if (attempt < retries) await new Promise(r => setTimeout(r, 2000 * Math.pow(2, attempt - 1)));
  }

  console.warn('[GeminiMapper] All retries exhausted — returning empty mapping.');
  return {};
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
