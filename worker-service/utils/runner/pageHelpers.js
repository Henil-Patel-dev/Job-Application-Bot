/**
 * Page-level helpers for the Playwright runner: screenshots, cookie banners,
 * captcha/login detection and the LinkedIn entry flow.
 */
const fs = require('fs');
const path = require('path');
const { ROOT_SELECTOR, markApplicationRoot, dismissConsentBanner } = require('../ai/formDom');
const { assertSafeExternalUrl } = require('../urlValidator');

const SCREENSHOT_DIR = path.join(__dirname, '../../../screenshots');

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

module.exports = {
  SCREENSHOT_DIR, ensureScreenshotDir, dismissCookieBanner, captureFormScreenshot,
  handleLinkedinEntry, isCaptchaOrLogin,
};
