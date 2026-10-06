/**
 * playwrightRunner.js
 *
 * Executes a real Playwright session against a job application URL.
 * For Ticket 03, this implements:
 *   1. Navigation to the application form
 *   2. Network interception — waits for a POST to a /submit or /apply endpoint
 *   3. Screenshot Receipt of the final success page
 *
 * Form filling (Ticket 04) is stubbed here as a no-op for now.
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { fillForm } = require('./ai/formFiller');

const SCREENSHOT_DIR = path.join(__dirname, '../../screenshots');

function ensureScreenshotDir() {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }
}

/**
 * Submits a job application via Playwright with network interception.
 * @param {string} jobUrl
 * @param {Object} userProfile - user profile fields for form filling
 * @param {string|null} resumeLocalPath - absolute path to resume PDF
 * Returns: { success: boolean, screenshotPath: string|null, message: string }
 */
async function runPlaywrightApply(jobUrl, userProfile = {}, resumeLocalPath = null) {
  ensureScreenshotDir();

  let browser = null;
  try {
    const launchOptions = { headless: true };
    if (process.env.PROXY_SERVER) {
      launchOptions.proxy = {
        server:   process.env.PROXY_SERVER,
        username: process.env.PROXY_USERNAME || undefined,
        password: process.env.PROXY_PASSWORD || undefined,
      };
      console.log(`[Playwright] Using proxy: ${process.env.PROXY_SERVER}`);
    }
    browser = await chromium.launch(launchOptions);
    const context = await browser.newContext();
    const page = await context.newPage();

    // --- Network Interception ---
    let submissionCaptured = false;
    page.on('response', async (response) => {
      const url = response.url();
      const method = response.request().method();
      if (
        method === 'POST' &&
        (url.includes('/submit') || url.includes('/apply') || url.includes('/applications'))
      ) {
        const status = response.status();
        if (status >= 200 && status < 300) {
          submissionCaptured = true;
          console.log(`[Playwright] Submission intercepted: POST ${url} → ${status}`);
        }
      }
    });

    await page.goto(jobUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // --- Hybrid LLM Form Filling ---
    await fillForm(page, userProfile, resumeLocalPath);

    // Wait briefly for any async submission triggered by form filling
    await page.waitForTimeout(2000);

    // Capture screenshot receipt
    const screenshotFilename = `receipt_${Date.now()}.png`;
    const screenshotPath = path.join(SCREENSHOT_DIR, screenshotFilename);
    await page.screenshot({ path: screenshotPath, fullPage: false });

    return {
      success: submissionCaptured,
      screenshotPath: `/screenshots/${screenshotFilename}`,
      message: submissionCaptured
        ? 'Submission confirmed via network interception.'
        : 'Reached application page — form filled but no submission POST detected.',
    };
  } catch (err) {
    console.error('[Playwright] Error during apply:', err.message);
    return { success: false, screenshotPath: null, message: err.message };
  } finally {
    if (browser) await browser.close();
  }
}

module.exports = { runPlaywrightApply };
