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

const SCREENSHOT_DIR = path.join(__dirname, '../../screenshots');

function ensureScreenshotDir() {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }
}

/**
 * Submits a job application via Playwright with network interception.
 * Returns: { success: boolean, screenshotPath: string|null, message: string }
 */
async function runPlaywrightApply(jobUrl, userProfile = {}) {
  ensureScreenshotDir();

  let browser = null;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    // --- Network Interception ---
    // Capture any XHR/fetch to submit/apply endpoints as proof of submission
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

    // Stub: real form filling happens in Ticket 04.
    // For now, wait briefly to simulate user interaction.
    await page.waitForTimeout(1500);

    // Capture screenshot receipt
    const screenshotFilename = `receipt_${Date.now()}.png`;
    const screenshotPath = path.join(SCREENSHOT_DIR, screenshotFilename);
    await page.screenshot({ path: screenshotPath, fullPage: false });

    return {
      success: submissionCaptured,
      screenshotPath: `/screenshots/${screenshotFilename}`,
      message: submissionCaptured
        ? 'Submission confirmed via network interception.'
        : 'Reached application page — no submission POST detected (form was not auto-submitted).',
    };
  } catch (err) {
    console.error('[Playwright] Error during apply:', err.message);
    return { success: false, screenshotPath: null, message: err.message };
  } finally {
    if (browser) await browser.close();
  }
}

module.exports = { runPlaywrightApply };
