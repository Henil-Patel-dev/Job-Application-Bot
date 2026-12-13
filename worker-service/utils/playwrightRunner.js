/**
 * playwrightRunner.js
 *
 * Executes a real Playwright session against a job application URL.
 * Features:
 *   1. Navigation to the application form
 *   2. Captcha/login detection → pause → User Action Required state
 *   3. Resume with encrypted session cookies once user solves captcha
 *   4. Network interception on /submit|/apply for submission verification
 *   5. Screenshot Receipt of the final success page
 *   6. Hybrid LLM form filling via formFiller.js
 *   7. Residential proxy support via PROXY_SERVER env var
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { fillForm } = require('./ai/formFiller');
const { encryptCookies, decryptCookies } = require('./cookieCrypto');

const SCREENSHOT_DIR = path.join(__dirname, '../../screenshots');

// Captcha indicator patterns — any of these in the page title/URL triggers a pause
const CAPTCHA_SIGNALS = ['captcha', 'recaptcha', 'hcaptcha', 'challenge', 'verify you are human'];
const LOGIN_SIGNALS   = ['sign in', 'log in', 'login', 'signin'];

function ensureScreenshotDir() {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }
}

/**
 * Detects if the current page looks like a captcha or login wall.
 */
async function isCaptchaOrLogin(page) {
  const title = (await page.title()).toLowerCase();
  const url   = page.url().toLowerCase();
  return (
    CAPTCHA_SIGNALS.some(s => title.includes(s) || url.includes(s)) ||
    LOGIN_SIGNALS.some(s => title.includes(s))
  );
}

/**
 * Submits a job application via Playwright with network interception.
 * @param {string}      jobUrl
 * @param {Object}      userProfile    - user profile fields for form filling
 * @param {string|null} resumeLocalPath - absolute path to resume PDF
 * @param {string|null} encryptedCookiesStr - previously saved AES-encrypted cookies
 * @param {Function}    onCaptchaDetected - async callback(taskId, cookieEncryptor) called when pausing
 * Returns: { success, screenshotPath, message, encryptedCookies }
 */
async function runPlaywrightApply(
  jobUrl,
  userProfile = {},
  resumeLocalPath = null,
  encryptedCookiesStr = null,
  onCaptchaDetected = null
) {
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

    // Restore saved session cookies if available
    if (encryptedCookiesStr) {
      try {
        const cookies = decryptCookies(encryptedCookiesStr);
        await context.addCookies(cookies);
        console.log('[Playwright] Restored encrypted session cookies.');
      } catch (err) {
        console.warn('[Playwright] Failed to restore cookies:', err.message);
      }
    }

    const page = await context.newPage();

    // --- Network Interception ---
    let submissionCaptured = false;
    page.on('response', async (response) => {
      const url    = response.url();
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

    // --- Captcha / Login Detection ---
    if (await isCaptchaOrLogin(page)) {
      console.log('[Playwright] Captcha/login wall detected — pausing for user action.');
      if (onCaptchaDetected) {
        // Capture current cookies so the caller can persist the partial session
        const cookies       = await context.cookies();
        const encCookies    = cookies.length ? encryptCookies(cookies) : null;
        await onCaptchaDetected(encCookies);
      }
      return {
        success: false,
        screenshotPath: null,
        message: 'Captcha or login wall detected. Waiting for user to complete.',
        requiresUserAction: true,
        encryptedCookies: null,
      };
    }

    // --- Hybrid LLM Form Filling ---
    await fillForm(page, userProfile, resumeLocalPath);

    // Wait briefly for async submission triggered by form filling
    await page.waitForTimeout(2000);

    // Capture screenshot receipt
    const screenshotFilename = `receipt_${Date.now()}_${crypto.randomUUID()}.png`;
    const screenshotPath = path.join(SCREENSHOT_DIR, screenshotFilename);
    await page.screenshot({ path: screenshotPath, fullPage: false });

    // Encrypt final session cookies for potential reuse
    const finalCookies    = await context.cookies();
    const encryptedResult = finalCookies.length ? encryptCookies(finalCookies) : null;

    return {
      success: submissionCaptured,
      screenshotPath: `/screenshots/${screenshotFilename}`,
      message: submissionCaptured
        ? 'Submission confirmed via network interception.'
        : 'Reached application page — form filled but no submission POST detected.',
      requiresUserAction: false,
      encryptedCookies: encryptedResult,
    };
  } catch (err) {
    console.error('[Playwright] Error during apply:', err.message);
    return { success: false, screenshotPath: null, message: err.message, requiresUserAction: false, encryptedCookies: null };
  } finally {
    if (browser) await browser.close();
  }
}

module.exports = { runPlaywrightApply };
