/**
 * apply_once.js — Standalone, PII-tokenized, NO-SUBMIT Playwright form preparer.
 *
 * Reuses formFiller.js helpers without Express, MongoDB, node-cron, or cookieCrypto.
 * Guarantees:
 *   1. Raw PII is replaced with {{TOKEN}} placeholders before any LLM call and hydrated strictly locally.
 *   2. NEVER clicks final Submit (always pauses with cropped screenshot + structured JSON report).
 *   3. Optional persistent Chromium profile (~/.appj-browser) for local LinkedIn Easy Apply sign-in.
 *
 * Usage:
 *   node apply_once.js --mock [--input payload.json]
 *   node apply_once.js --input payload.json [--linkedin-profile ~/.appj-browser]
 *   node apply_once.js --login-linkedin [--linkedin-profile ~/.appj-browser]
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const {
  extractPageA11y,
  buildFieldMapping,
  fillFormFields,
  extractMandatoryFields,
  uploadResumeFile,
} = require('./utils/ai/formFiller');

const CAPTCHA_SIGNALS = ['captcha', 'recaptcha', 'hcaptcha', 'challenge', 'verify you are human', 'just a moment', 'attention required'];
const LOGIN_SIGNALS = ['sign in', 'log in', 'login', 'signin'];

const MOCK_HTML = `<!doctype html>
<html><body>
<h1>Mock Application Form</h1>
<form id="app-form">
  <label for="fn">First Name</label><input id="fn" name="first_name" required><br>
  <label for="ln">Last Name</label><input id="ln" name="last_name" required><br>
  <label for="em">Email</label><input id="em" name="email" type="email" required><br>
  <label for="ph">Phone</label><input id="ph" name="phone"><br>
  <label for="gh">GitHub URL</label><input id="gh" name="github_url"><br>
  <label for="auth">Authorized to work in Germany?</label><input id="auth" name="work_auth_de" required><br>
  <button type="submit">Submit Application</button>
</form>
</body></html>`;

function argVal(name, fallback = '') {
  const idx = process.argv.indexOf(name);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

function buildTokenVault(profile = {}) {
  const fullName = String(profile.full_name || profile.name || '').trim();
  const parts = fullName.split(/\s+/).filter(Boolean);
  const firstName = parts[0] || '';
  const lastName = parts.slice(1).join(' ');
  const values = {
    '{{FULL_NAME}}': fullName,
    '{{FIRST_NAME}}': firstName,
    '{{LAST_NAME}}': lastName,
    '{{EMAIL}}': String(profile.email || ''),
    '{{PHONE}}': String(profile.phone || ''),
    '{{CITY}}': String(profile.city || profile.location || ''),
    '{{GITHUB_URL}}': String(profile.github_url || ''),
    '{{LINKEDIN_URL}}': String(profile.linkedin_url || ''),
  };
  const tokenizedProfile = {
    name: fullName ? '{{FULL_NAME}}' : '',
    email: values['{{EMAIL}}'] ? '{{EMAIL}}' : '',
    phone: values['{{PHONE}}'] ? '{{PHONE}}' : '',
    location: values['{{CITY}}'] ? '{{CITY}}' : '',
    skills: Array.isArray(profile.skills) ? profile.skills.slice(0, 15) : String(profile.skills || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 15),
    summary: String(profile.summary || ''),
  };
  const deterministic = {};
  if (firstName) deterministic['First Name'] = '{{FIRST_NAME}}';
  if (lastName) deterministic['Last Name'] = '{{LAST_NAME}}';
  if (fullName) deterministic['Full Name'] = '{{FULL_NAME}}';
  if (values['{{EMAIL}}']) deterministic['Email'] = '{{EMAIL}}';
  if (values['{{PHONE}}']) deterministic['Phone'] = '{{PHONE}}';
  if (values['{{CITY}}']) deterministic['Location'] = '{{CITY}}';
  if (values['{{GITHUB_URL}}']) deterministic['GitHub URL'] = '{{GITHUB_URL}}';
  if (values['{{LINKEDIN_URL}}']) deterministic['LinkedIn URL'] = '{{LINKEDIN_URL}}';
  return { values, tokenizedProfile, deterministic };
}

function hydrateValue(str, values) {
  let out = String(str ?? '');
  for (const [token, real] of Object.entries(values)) {
    if (out.includes(token)) out = out.split(token).join(real);
  }
  return out;
}

function emitEvent(step, detail = '') {
  console.log(JSON.stringify({ type: 'step', step, detail, ts: new Date().toISOString() }));
}

async function isBlockedWall(page) {
  const title = (await page.title().catch(() => '')).toLowerCase();
  const url = page.url().toLowerCase();
  if (CAPTCHA_SIGNALS.some((s) => title.includes(s) || url.includes(s))) return 'captcha_or_cloudflare';
  if (LOGIN_SIGNALS.some((s) => title.includes(s) || url.includes(s))) return 'login_wall';
  return null;
}

async function dismissCookies(page) {
  for (const sel of ['#onetrust-accept-btn-handler', 'button:has-text("Accept All")', 'button:has-text("Accept Cookies")']) {
    try {
      const btn = page.locator(sel).first();
      if ((await btn.count()) > 0 && (await btn.isVisible())) {
        await btn.click({ timeout: 1500 });
        return;
      }
    } catch {}
  }
}

async function captureFormShot(page, shotPath) {
  fs.mkdirSync(path.dirname(shotPath), { recursive: true });
  try {
    const loc = page.locator('.jobs-easy-apply-modal, [role="dialog"] form, #application_form, #app form, form:has(input[type="file"]), form').first();
    if ((await loc.count()) > 0 && (await loc.isVisible())) {
      await loc.scrollIntoViewIfNeeded().catch(() => {});
      await loc.screenshot({ path: shotPath });
      return;
    }
  } catch {}
  await page.screenshot({ path: shotPath, fullPage: true });
}

async function main() {
  const isMock = process.argv.includes('--mock');
  const loginOnly = process.argv.includes('--login-linkedin');
  const profileDir = argVal('--linkedin-profile', path.join(os.homedir(), '.appj-browser'));

  if (loginOnly) {
    fs.mkdirSync(profileDir, { recursive: true });
    const ctx = await chromium.launchPersistentContext(profileDir, { headless: false });
    const page = ctx.pages()[0] || (await ctx.newPage());
    await page.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded' });
    emitEvent('awaiting_login', `Sign in manually in browser window (${profileDir}). Close window when done.`);
    await new Promise((resolve) => ctx.on('close', resolve));
    return;
  }

  const inputPath = argVal('--input');
  const payload = inputPath && fs.existsSync(inputPath) ? JSON.parse(fs.readFileSync(inputPath, 'utf8')) : {};
  const profile = payload.profile || (isMock ? {
    full_name: 'Demo Candidate',
    email: 'demo@example.com',
    phone: '+91 0000000000',
    city: 'Surat, India',
    github_url: 'https://github.com/demo',
    skills: ['TypeScript', 'Python', 'React', 'FastAPI'],
  } : {});
  const overrides = Array.isArray(payload.field_overrides) ? payload.field_overrides : [];
  const resumePath = payload.resume_path || null;
  const useLinkedIn = Boolean(payload.use_linkedin_profile);
  const headless = isMock || process.env.PLAYWRIGHT_HEADLESS === 'true';
  const shotPath = payload.screenshot_path || path.join(os.tmpdir(), `appj_apply_${Date.now()}.png`);

  let url = payload.url || '';
  if (isMock) {
    const tmpForm = path.join(os.tmpdir(), 'appj_apply_mock.html');
    fs.writeFileSync(tmpForm, MOCK_HTML, 'utf8');
    url = 'file://' + tmpForm;
  }
  if (!url) throw new Error('Missing --input payload.url (or pass --mock)');

  const { values, tokenizedProfile, deterministic } = buildTokenVault(profile);
  emitEvent('tokenized', `Prepared ${Object.values(tokenizedProfile).filter((v) => typeof v === 'string' && v.startsWith('{{')).length} PII tokens`);

  let browser = null;
  let context = null;
  try {
    if (useLinkedIn) {
      fs.mkdirSync(profileDir, { recursive: true });
      context = await chromium.launchPersistentContext(profileDir, { headless: false });
    } else {
      browser = await chromium.launch({ headless });
      context = await browser.newContext();
    }
    const page = context.pages()[0] || (await context.newPage());
    emitEvent('navigating', url);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

    const wall = isMock ? null : await isBlockedWall(page);
    if (wall) {
      await captureFormShot(page, shotPath);
      console.log(JSON.stringify({ type: 'result', status: 'WAITING_FOR_INFO', blocked: wall, screenshot_path: shotPath, filled_fields: [], missing_required: [wall], pii_tokenized: true }));
      return;
    }

    await dismissCookies(page);

    if (useLinkedIn && /linkedin\.com/i.test(page.url())) {
      const easyBtn = page.getByRole('button', { name: /easy apply/i }).first();
      if ((await easyBtn.count()) > 0 && (await easyBtn.isVisible().catch(() => false))) {
        await easyBtn.click({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(800);
      }
    }

    let llmFill = {};
    let detectedReq = [];
    if (!isMock && process.env.GEMINI_API_KEY) {
      emitEvent('mapping_llm', 'Mapping A11y tree with {{TOKEN}} placeholders (zero raw PII sent)');
      const a11y = await extractPageA11y(page);
      const mapped = await buildFieldMapping(a11y, tokenizedProfile);
      llmFill = mapped.fillMap || {};
      detectedReq = mapped.detectedRequired || [];
    }

    // Hydrate {{TOKEN}} -> real PII strictly in memory before filling locally.
    const mergedTokenized = { ...deterministic, ...llmFill };
    const hydratedMap = {};
    for (const [k, v] of Object.entries(mergedTokenized)) {
      hydratedMap[k] = hydrateValue(v, values);
    }
    for (const ov of overrides) {
      if (ov && ov.label) hydratedMap[ov.label] = String(ov.value ?? '');
    }

    emitEvent('filling', `${Object.keys(hydratedMap).length} candidate fields`);
    const filled = await fillFormFields(page, hydratedMap);
    const resumeUploaded = await uploadResumeFile(page, resumePath);
    const mandatory = await extractMandatoryFields(page, resumeUploaded);
    const byLabel = new Map();
    for (const f of mandatory) byLabel.set(f.label.toLowerCase(), f);
    for (const f of detectedReq) {
      const k = f.label.toLowerCase();
      if (!byLabel.has(k)) byLabel.set(k, { ...f, value: hydrateValue(f.value, values) });
    }
    for (const f of filled) {
      const k = f.label.toLowerCase();
      if (!byLabel.has(k)) byLabel.set(k, { label: f.label, value: f.value, required: false, fieldType: 'text', options: [] });
      else if (!byLabel.get(k).value && f.value) byLabel.get(k).value = f.value;
    }

    const fields = Array.from(byLabel.values());
    const missingRequired = fields.filter((f) => f.required && !String(f.value || '').trim()).map((f) => f.label);

    emitEvent('screenshot', shotPath);
    await captureFormShot(page, shotPath);

    // HARD INVARIANT: never call clickSubmitButton(). Always pause for manual review & submit.
    const result = {
      type: 'result',
      status: missingRequired.length ? 'WAITING_FOR_INFO' : 'AWAITING_FINAL_REVIEW',
      blocked: null,
      screenshot_path: shotPath,
      filled_fields: fields,
      missing_required: missingRequired,
      resume_uploaded: resumeUploaded,
      pii_tokenized: true,
      tokenized_preview: tokenizedProfile,
      auto_submit_disabled: true,
    };
    console.log(JSON.stringify(result));
  } finally {
    if (browser) await browser.close();
    else if (context) await context.close();
  }
}

main().catch((err) => {
  console.log(JSON.stringify({ type: 'result', status: 'FAILED', error: err.message, pii_tokenized: true, auto_submit_disabled: true }));
  process.exit(1);
});
