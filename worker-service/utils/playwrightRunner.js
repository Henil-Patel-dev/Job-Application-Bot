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
const { fillForm, clickSubmitButton } = require('./ai/formFiller');
const { ROOT_SELECTOR, markApplicationRoot, dismissConsentBanner, detectCaptcha } = require('./ai/formDom');
const { encryptCookies, decryptCookies } = require('./cookieCrypto');
const { assertSafeExternalUrl, isSafeExternalUrl, isPrivateIp } = require('./urlValidator');
const { startEgressProxy } = require('./egressProxy');
const {
  isSubmissionRequest, hasConfirmationText, looksLikeConfirmationUrl, decideOutcome, findUntraceableFields,
} = require('./submissionGuard');

const SCREENSHOT_DIR = path.join(__dirname, '../../screenshots');

// Captcha indicator patterns — any of these in the page title/URL triggers a pause
const CAPTCHA_SIGNALS = ['captcha', 'recaptcha', 'hcaptcha', 'challenge', 'verify you are human'];
const CLOUDFLARE_TITLE_SIGNALS = ['just a moment', 'attention required'];
const LOGIN_SIGNALS   = ['sign in', 'log in', 'login', 'signin'];

function ensureScreenshotDir(dir = SCREENSHOT_DIR) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function dismissCookieBanner(page) {
  if (await dismissConsentBanner(page)) return;
  const selectors = ['#onetrust-accept-btn-handler', 'button:has-text("Accept All")', 'button:has-text("Accept Cookies")'];
  for (const sel of selectors) {
    try {
      const btn = page.locator(sel).first();
      if ((await btn.count()) > 0 && (await btn.isVisible())) {
        await btn.click({ timeout: 1500 });
        return;
      }
    } catch {
      // Non-fatal
    }
  }
}

async function captureFormScreenshot(page, screenshotPath) {
  try {
    await markApplicationRoot(page);
    const formLoc = page.locator(ROOT_SELECTOR).first();
    const isBody = await formLoc.evaluate((n) => n.tagName === 'BODY').catch(() => true);
    if ((await formLoc.count()) > 0 && !isBody) {
      await formLoc.scrollIntoViewIfNeeded().catch(() => {});
      await formLoc.screenshot({ path: screenshotPath });
      return;
    }
  } catch {
    // Fall back to fullPage screenshot
  }
  await page.screenshot({ path: screenshotPath, fullPage: true });
}

async function handleLinkedinEntry(page, context, encryptedCookiesStr, assertUrl = assertSafeExternalUrl) {
  let host = '';
  try { host = new URL(page.url()).hostname.toLowerCase(); } catch { return { mode: 'standard', activePage: page }; }
  if (!host.endsWith('linkedin.com')) return { mode: 'standard', activePage: page };

  if (!encryptedCookiesStr || (await isCaptchaOrLogin(page))) {
    return { blocked: 'LinkedIn session missing or expired — update your li_at cookie on the Connections page.' };
  }

  const easyApplyBtn = page.getByRole('button', { name: /easy apply/i }).first();
  if ((await easyApplyBtn.count()) > 0 && (await easyApplyBtn.isVisible().catch(() => false))) {
    await easyApplyBtn.click({ timeout: 5000 });
    await page.locator('[role="dialog"], .jobs-easy-apply-modal').first().waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
    return { mode: 'easy-apply', activePage: page };
  }

  const extApply = page.locator('.jobs-apply-button, a:has-text("Apply"), button:has-text("Apply")').first();
  if ((await extApply.count()) > 0 && (await extApply.isVisible().catch(() => false))) {
    const [newPage] = await Promise.all([
      context.waitForEvent('page', { timeout: 6000 }).catch(() => null),
      extApply.click({ timeout: 5000 }).catch(() => {}),
    ]);
    if (newPage) {
      await newPage.waitForLoadState('domcontentloaded', { timeout: 15000 }).catch(() => {});
      await assertUrl(newPage.url());
      return { mode: 'external', activePage: newPage };
    }
  }

  return { mode: 'standard', activePage: page };
}

/**
 * Detects if the current page looks like a captcha, Cloudflare challenge, or login wall.
 */
async function isCaptchaOrLogin(page) {
  const title = (await page.title()).toLowerCase();
  const url   = page.url().toLowerCase();
  return (
    CAPTCHA_SIGNALS.some(s => title.includes(s) || url.includes(s)) ||
    CLOUDFLARE_TITLE_SIGNALS.some(s => title.includes(s)) ||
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
  onCaptchaDetected = null,
  options = {}
) {
  const {
    automationMode = 'semi-auto',
    onSemiAutoPause = null,
    onSubmitAttempt = null,
    fieldOverrides = [],
    // Injectable so tests can point the runner at a local fixture server.
    assertUrl = assertSafeExternalUrl,
    isUrlAllowed = isSafeExternalUrl,
    isBlockedIp = isPrivateIp,
    screenshotDir = SCREENSHOT_DIR,
    confirmTimeoutMs = 8000,
  } = options;
  ensureScreenshotDir(screenshotDir);

  let browser = null;
  let submitAttempted = false;
  let egress = null;
  try {
    await assertUrl(jobUrl);
    const headless = process.env.PLAYWRIGHT_HEADLESS !== 'false';
    const launchOptions = { headless };
    if (process.env.PROXY_SERVER) {
      launchOptions.proxy = {
        server:   process.env.PROXY_SERVER,
        username: process.env.PROXY_USERNAME || undefined,
        password: process.env.PROXY_PASSWORD || undefined,
      };
      console.log(`[Playwright] Using proxy: ${process.env.PROXY_SERVER}`);
      console.warn('[Playwright] With an external proxy, private-network blocking is the proxy\'s job.');
    } else {
      egress = await startEgressProxy({ isBlockedIp });
      launchOptions.proxy = { server: egress.url };
    }

    browser = await chromium.launch(launchOptions);
    const context = await browser.newContext();

    // Refuse obviously unsafe navigations early. Redirects and subresources are
    // enforced by the egress proxy above, which sees every connection.
    await context.route('**/*', (route) => {
      const req = route.request();
      if (req.isNavigationRequest() && !isUrlAllowed(req.url())) {
        console.warn(`[Playwright] Blocked unsafe navigation: ${req.url()}`);
        return route.abort('blockedbyclient');
      }
      return route.continue();
    });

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
      const status = response.status();
      if (isSubmissionRequest({ url, method, status })) {
        submissionCaptured = true;
        console.log(`[Playwright] Submission intercepted: POST ${url} → ${status}`);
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

    // --- LinkedIn Easy Apply / External Redirect Handling ---
    const liEntry = await handleLinkedinEntry(page, context, encryptedCookiesStr, assertUrl);
    if (liEntry.blocked) {
      if (onCaptchaDetected) await onCaptchaDetected(null);
      return {
        success: false,
        screenshotPath: null,
        message: liEntry.blocked,
        requiresUserAction: true,
        encryptedCookies: null,
      };
    }
    const activePage = liEntry.activePage || page;

    // --- Dismiss Cookie Banners & Hybrid LLM Form Filling ---
    await dismissCookieBanner(activePage);
    const captcha = await detectCaptcha(activePage);
    if (captcha) console.log(`[Playwright] ${captcha} widget present on the page.`);
    let filledFields = [];
    let missingRequired = [];
    const remembered = [];

    if (liEntry.mode === 'easy-apply') {
      const mergedByLabel = new Map();
      for (let step = 0; step < 5; step++) {
        const stepRes = await fillForm(activePage, userProfile, resumeLocalPath, fieldOverrides);
        for (const f of stepRes.filledFields) mergedByLabel.set(f.label.toLowerCase(), f);
        remembered.push(...stepRes.remembered);
        missingRequired = stepRes.missingRequired;
        if (missingRequired.length > 0) break;

        const submitBtn = activePage.getByRole('button', { name: /submit application/i }).first();
        if ((await submitBtn.count()) > 0 && (await submitBtn.isVisible().catch(() => false))) break;

        const nextBtn = activePage.getByRole('button', { name: /^(next|review|continue to next step)/i }).first();
        if ((await nextBtn.count()) > 0 && (await nextBtn.isVisible().catch(() => false))) {
          await nextBtn.click({ timeout: 3000 }).catch(() => {});
          await activePage.waitForTimeout(600);
        } else {
          break;
        }
      }
      filledFields = Array.from(mergedByLabel.values());
    } else {
      const res = await fillForm(activePage, userProfile, resumeLocalPath, fieldOverrides);
      filledFields = res.filledFields;
      missingRequired = res.missingRequired;
      remembered.push(...res.remembered);
    }

    if (options.expectResume && !filledFields.some((f) => f.fieldType === 'file' && f.value)
        && (await activePage.locator('input[type="file"]').count()) > 0) {
      if (!missingRequired.some((m) => /resume|cv/i.test(m))) missingRequired.push('Resume/CV (could not be attached)');
    }

    // In fully-auto mode, only answers traceable to the user's own data (or explicit
    // overrides) may be submitted without a human look. LLM-chosen answers such as
    // work authorization, consent boxes or free-text essays force a review pause.
    const untraceable = automationMode === 'fully-auto'
      ? findUntraceableFields(filledFields, userProfile, [...(fieldOverrides || []), ...remembered])
      : [];

    if (automationMode === 'semi-auto' || missingRequired.length > 0 || untraceable.length > 0) {
      const screenshotFilename = `receipt_${Date.now()}_${crypto.randomUUID()}.png`;
      const screenshotPath = path.join(screenshotDir, screenshotFilename);
      await captureFormScreenshot(activePage, screenshotPath);
      const cookies = await context.cookies();
      const encryptedResult = cookies.length ? encryptCookies(cookies) : null;
      const publicScreenshot = `/screenshots/${screenshotFilename}`;

      if (onSemiAutoPause) {
        await onSemiAutoPause({
          encryptedCookies: encryptedResult,
          screenshotPath: publicScreenshot,
          filledFields,
          missingRequired,
          needsReview: untraceable,
        });
      }

      if (automationMode === 'semi-auto') {
        const pauseMs = parseInt(process.env.DEMO_PAUSE_MS || (headless ? '0' : '30000'), 10);
        if (pauseMs > 0) await activePage.waitForTimeout(pauseMs);
      }

      const msg = missingRequired.length > 0
        ? `Missing required fields: ${missingRequired.join(', ')}. Open Edit Fields to complete.`
        : untraceable.length > 0
          ? `Paused for review: answers not taken from your profile (${untraceable.map((f) => f.label).join(', ')}). Confirm or edit them, then resume.`
          : 'Form filled in semi-auto mode; paused before submit for review.';

      return {
        success: false,
        screenshotPath: publicScreenshot,
        filledFields,
        missingRequired,
        needsReview: untraceable,
        captcha,
        message: msg,
        requiresUserAction: true,
        encryptedCookies: encryptedResult,
      };
    }

    // Record intent BEFORE clicking so a crash after the click is never retried blindly.
    // Returning false means the task was cancelled (or taken over) in the meantime.
    if (onSubmitAttempt && (await onSubmitAttempt()) === false) {
      return {
        success: false,
        screenshotPath: null,
        message: 'Cancelled before submit; nothing was sent.',
        requiresUserAction: false,
        submitAttempted: false,
        encryptedCookies: null,
      };
    }
    const urlBefore = activePage.url();
    const textBefore = await activePage.locator('body').innerText({ timeout: 3000 }).catch(() => '');
    submitAttempted = true;
    const clicked = await clickSubmitButton(activePage);

    const screenshotFilename = `receipt_${Date.now()}_${crypto.randomUUID()}.png`;
    const screenshotPath = path.join(screenshotDir, screenshotFilename);
    const publicPath = `/screenshots/${screenshotFilename}`;

    if (!clicked) {
      submitAttempted = false;
      await captureFormScreenshot(activePage, screenshotPath);
      return {
        success: false,
        screenshotPath: publicPath,
        message: 'No submit button was found on the form; nothing was submitted.',
        requiresUserAction: true,
        submitAttempted: false,
        encryptedCookies: null,
      };
    }

    // Wait for the page to settle, then gather independent evidence.
    await activePage.waitForLoadState('networkidle', { timeout: confirmTimeoutMs }).catch(() => {});
    await activePage.waitForTimeout(500);
    const bodyText = await activePage.locator('body').innerText({ timeout: 3000 }).catch(() => '');
    const validationErrors = await activePage
      .locator('[aria-invalid="true"], .error:visible, [role="alert"]:visible')
      .evaluateAll((els) => els.filter((e) => e.getAttribute('aria-invalid') === 'true'
        || !/(submitted|received|thank you)/i.test(e.innerText)).length)
      .catch(() => 0);
    const verdict = decideOutcome({
      networkConfirmed: submissionCaptured,
      textConfirmed: hasConfirmationText(bodyText, textBefore),
      confirmationUrl: looksLikeConfirmationUrl(urlBefore, activePage.url()),
      validationErrors,
    });

    let shot = publicPath;
    await captureFormScreenshot(activePage, screenshotPath).catch(() => { shot = null; });
    const finalCookies    = await context.cookies().catch(() => []);
    const encryptedResult = finalCookies.length ? encryptCookies(finalCookies) : null;

    // 'unverified' is deliberately NOT a failure: the form may have gone through,
    // so it must be reviewed by a human rather than retried automatically.
    return {
      success: verdict.outcome === 'submitted',
      unverified: verdict.outcome === 'unverified',
      screenshotPath: shot,
      message: verdict.outcome === 'submitted'
        ? `Submission confirmed. ${verdict.reason}`
        : verdict.outcome === 'unverified'
          ? `Could not verify the submission. ${verdict.reason}${captcha ? ` A ${captcha} widget is on this page, which may have blocked an automated submit.` : ''} Check the screenshot and your email before retrying.`
          : `Not submitted. ${verdict.reason}`,
      requiresUserAction: verdict.outcome !== 'submitted',
      captcha,
      submitAttempted: true,
      encryptedCookies: encryptedResult,
    };
  } catch (err) {
    console.error('[Playwright] Error during apply:', err.message);
    if (submitAttempted) {
      return {
        success: false,
        unverified: true,
        submitAttempted: true,
        screenshotPath: null,
        message: `An error occurred after the submit click (${err.message}). Check your email before retrying.`,
        requiresUserAction: true,
        encryptedCookies: null,
      };
    }
    return { success: false, screenshotPath: null, message: err.message, requiresUserAction: false, encryptedCookies: null };
  } finally {
    if (browser) await browser.close();
    if (egress) await egress.close();
  }
}

module.exports = { runPlaywrightApply };
