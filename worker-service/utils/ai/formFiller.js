/**
 * formFiller.js
 *
 * Uses the A11y tree + Gemini Flash (fallback: Pro) to:
 *   1. Extract all visible form inputs from the current Playwright page
 *   2. Map user profile data to those inputs via LLM
 *   3. Fill all fields and locate + upload the resume file
 *
 * Called from playwrightRunner.js before the submission step.
 */

const { GoogleGenAI } = require('@google/genai');
const path = require('path');
const fs = require('fs');

const ai = new GoogleGenAI({});

const FLASH_MODEL = 'gemini-3-flash-preview';
const PRO_MODEL   = 'gemini-2.5-pro';

/**
 * Extracts a compact A11y snapshot from the current page.
 * Returns a YAML-like string of the body's ARIA tree.
 */
async function extractPageA11y(page) {
  try {
    return await page.locator('body').ariaSnapshot();
  } catch (err) {
    console.warn('[FormFiller] A11y snapshot failed:', err.message);
    return '';
  }
}

/**
 * Calls Gemini to produce a field→value mapping from the A11y tree.
 * Tries Flash first; falls back to Pro on parse failure.
 * Returns: { fieldLabel: value, ... }
 */
async function buildFieldMapping(a11ySnapshot, userProfile) {
  const prompt = `You are filling out a job application form on behalf of a user.

Accessibility tree of the form:
${a11ySnapshot}

User profile (use only what is relevant):
${JSON.stringify(userProfile, null, 2)}

Output a JSON object where:
- Each key is the ARIA label or placeholder text of a form field you found in the tree
- Each value is the exact text to fill in from the user profile

Only include fields you can fill. Skip file upload fields. Output ONLY valid JSON.`;

  for (const model of [FLASH_MODEL, PRO_MODEL]) {
    try {
      const response = await ai.models.generateContent({ model, contents: prompt });
      let text = (response.text || '{}').replace(/^```json\s*/m, '').replace(/```\s*$/m, '').trim();
      const parsed = JSON.parse(text);
      console.log(`[FormFiller] Field mapping built with ${model}: ${Object.keys(parsed).length} fields.`);
      return parsed;
    } catch (err) {
      console.warn(`[FormFiller] ${model} failed:`, err.message);
    }
  }
  return {};
}

/**
 * Fills form fields on the page using the mapping.
 * Falls back gracefully if a field label doesn't match any locator.
 */
async function fillFormFields(page, fieldMapping) {
  for (const [label, value] of Object.entries(fieldMapping)) {
    if (!value) continue;
    try {
      // Try to find input by label, placeholder, or aria-label
      const locator = page.getByLabel(label, { exact: false });
      const count = await locator.count();
      if (count > 0) {
        await locator.first().fill(String(value), { timeout: 3000 });
      }
    } catch (_) {
      // Non-fatal: if we can't fill a field, continue with others
    }
  }
}

/**
 * Locates a file input using A11y and uploads the resume.
 * resumePath must be an absolute path to the local PDF.
 */
async function uploadResumeFile(page, resumePath) {
  if (!resumePath || !fs.existsSync(resumePath)) {
    console.warn('[FormFiller] Resume file not found, skipping upload.');
    return;
  }
  try {
    const fileInput = page.locator('input[type="file"]').first();
    const count = await fileInput.count();
    if (count === 0) {
      console.log('[FormFiller] No file input found on page.');
      return;
    }
    await fileInput.setInputFiles(resumePath);
    console.log('[FormFiller] Resume uploaded successfully.');
  } catch (err) {
    console.warn('[FormFiller] Resume upload failed:', err.message);
  }
}

/**
 * Main entry point: fills all fields and uploads resume.
 * @param {import('playwright').Page} page
 * @param {Object} userProfile  - user profile data from the DB
 * @param {string|null} resumeLocalPath - absolute path to the user's resume PDF on disk
 */
async function fillForm(page, userProfile, resumeLocalPath = null) {
  const a11ySnapshot = await extractPageA11y(page);
  if (!a11ySnapshot) {
    console.warn('[FormFiller] Empty A11y snapshot — skipping LLM fill.');
    return;
  }

  const fieldMapping = await buildFieldMapping(a11ySnapshot, userProfile);
  await fillFormFields(page, fieldMapping);
  await uploadResumeFile(page, resumeLocalPath);
}

module.exports = { fillForm };
