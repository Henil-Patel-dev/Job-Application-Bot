/**
 * End-to-end tests for runPlaywrightApply against a LOCAL fake employer site.
 * No real job site is contacted and nothing real is ever submitted.
 * Gemini is not configured, so the deterministic field mapping is what fills the form.
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

delete process.env.GEMINI_API_KEY;
delete process.env.GOOGLE_API_KEY;
process.env.COOKIE_ENCRYPTION_KEY = process.env.COOKIE_ENCRYPTION_KEY || 'a'.repeat(64);

const { runPlaywrightApply } = require('../utils/playwrightRunner');

const PROFILE = { name: 'Asha Rao', email: 'asha@example.com', phone: '+91 99999 00000', location: 'Pune', skills: [], summary: '' };

function formPage({ submitButton = true, extraRequired = '' } = {}) {
  return `<!doctype html><html><head><title>Apply - Acme</title></head><body>
  <nav><a href="/jobs">Apply now</a></nav>
  <main><div id="app"><form id="application_form" method="post" action="/applications">
    <label for="fn">First Name *</label><input id="fn" name="first_name" required>
    <label for="ln">Last Name *</label><input id="ln" name="last_name" required>
    <label for="em">Email *</label><input id="em" type="email" name="email" required>
    <label for="ph">Phone</label><input id="ph" name="phone">
    <label for="cv">Resume *</label><input id="cv" type="file" name="resume" required>
    ${extraRequired}
    ${submitButton ? '<button type="submit">Submit application</button>' : ''}
  </form></div></main></body></html>`;
}


// A page shaped like a real Greenhouse board: decoy hidden dialog, aria-required fields,
// react-select-like combobox, required checkbox group, cookie banner, captcha widget.
const GH_PAGE = `<!doctype html><html><head><title>Job Application</title></head><body>
  <div id="cookie" role="dialog" style="position:fixed;bottom:0;left:0;right:0;background:#eee">
    We use cookies. <button id="accept" onclick="fetch('/cookie?c=accept')">Accept</button>
    <button id="deny" onclick="fetch('/cookie?c=deny');document.getElementById('cookie').remove()">Deny</button>
  </div>
  <div id="iti-0__dropdown-content" role="dialog" style="display:none"><ul><li role="option">Afghanistan</li><li role="option">India</li></ul></div>
  <form id="f">
    <label for="first_name">First Name*</label><input id="first_name" aria-required="true">
    <label for="last_name">Last Name*</label><input id="last_name" aria-required="true">
    <label for="email">Email*</label><input id="email" type="email" aria-required="true">
    <label for="linkedin">LinkedIn Profile*</label><input id="linkedin" aria-required="true">
    <label for="authz">Are you authorized to work here?*</label>
    <input id="authz" role="combobox" aria-required="true" autocomplete="off">
    <div class="single-value" id="authz-value"></div>
    <ul id="opts" style="display:none"><li role="option">Yes</li><li role="option">No</li></ul>
    <fieldset aria-required="true"><legend class="label">Which regions interest you?*</legend>
      <label><input type="checkbox" name="r[]"> Americas</label><label><input type="checkbox" name="r[]"> EMEA</label></fieldset>
    <label for="resume">Attach</label><input id="resume" type="file" style="position:absolute;left:-9999px">
    <div class="g-recaptcha"></div>
    <button type="submit">Submit application</button>
  </form>
  <script>
    const inp = document.getElementById('authz'), ul = document.getElementById('opts');
    inp.addEventListener('focus', () => ul.style.display = 'block');
    ul.addEventListener('click', e => { if (e.target.role === 'option' || e.target.getAttribute('role') === 'option') {
      document.getElementById('authz-value').textContent = e.target.textContent; ul.style.display = 'none'; } });
  </script></body></html>`;

let server; let base; let mode = 'ok';
let hits = [];

beforeAll(async () => {
  server = http.createServer((req, res) => {
    hits.push(`${req.method} ${req.url}`);
    if (req.method === 'POST' && req.url === '/applications') {
      req.resume();
      req.on('end', () => {
        if (mode === 'ok') { res.writeHead(303, { Location: '/thanks' }); return res.end(); }
        if (mode === 'silent') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<html><body><h1>Processing</h1></body></html>'); }
        if (mode === 'invalid') {
          res.writeHead(422, { 'Content-Type': 'text/html' });
          return res.end('<html><body><div role="alert">Please fix the errors</div><input aria-invalid="true"></body></html>');
        }
        res.writeHead(500); return res.end();
      });
      return;
    }
    if (req.url === '/thanks') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<html><body><h1>Thank you for applying!</h1></body></html>'); }
    if (req.url === '/preamble') {
      // Says "thank you for your interest" before anything is submitted; the button does nothing.
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end(formPage().replace('<main>', '<main><p>Thank you for your interest in Acme! Application received by thousands.</p>').replace('type="submit"', 'type="submit" onclick="event.preventDefault()"'));
    }
    if (req.url === '/greenhouse') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(GH_PAGE); }
    if (req.url === '/jobs') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<html><body>Jobs list</body></html>'); }
    if (req.url === '/nobutton') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(formPage({ submitButton: false })); }
    if (req.url === '/needs-answer') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end(formPage({ extraRequired: '<label for="q">Why do you want this job? *</label><textarea id="q" name="why" required></textarea>' }));
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(formPage());
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(() => new Promise((r) => server.close(r)));
beforeEach(() => { hits = []; mode = 'ok'; });

let tmp; let resume;
beforeAll(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-'));
  resume = path.join(tmp, 'resume.pdf');
  fs.writeFileSync(resume, '%PDF-1.4 test');
});

const run = (url, extra = {}, cv = resume) => runPlaywrightApply(url, PROFILE, cv, null, null, {
  assertUrl: async () => {},
  isUrlAllowed: () => true,
  isBlockedIp: () => false,
  screenshotDir: tmp,
  confirmTimeoutMs: 3000,
  ...extra,
});

jest.setTimeout(60000);

describe('runPlaywrightApply (fixture employer site)', () => {
  test('semi-auto fills the form, pauses, and never submits', async () => {
    const pauses = [];
    const res = await run(`${base}/form`, { automationMode: 'semi-auto', onSemiAutoPause: async (p) => pauses.push(p) });
    expect(res.requiresUserAction).toBe(true);
    expect(res.success).toBe(false);
    expect(pauses).toHaveLength(1);
    expect(hits.some((h) => h.startsWith('POST'))).toBe(false);
    const labels = pauses[0].filledFields.map((f) => f.label.toLowerCase());
    expect(labels).toEqual(expect.arrayContaining(['first name', 'last name', 'email']));
  });

  test('fully-auto submits and reports Submitted only with confirmation', async () => {
    let attempted = 0;
    const res = await run(`${base}/form`, { automationMode: 'fully-auto', onSubmitAttempt: async () => { attempted += 1; } });
    expect(attempted).toBe(1);
    expect(res.success).toBe(true);
    expect(res.submitAttempted).toBe(true);
    expect(hits.filter((h) => h === 'POST /applications')).toHaveLength(1);
  });

  test('the decoy "Apply now" nav link is never clicked', async () => {
    await run(`${base}/form`, { automationMode: 'fully-auto' });
    expect(hits).not.toContain('GET /jobs');
  });

  test('a 200 with no confirmation is UNVERIFIED, not failed and not submitted', async () => {
    mode = 'silent';
    const res = await run(`${base}/form`, { automationMode: 'fully-auto' });
    expect(res.success).toBe(false);
    expect(res.unverified).toBe(true);
    expect(res.requiresUserAction).toBe(true);
    expect(res.submitAttempted).toBe(true);
  });

  test('server-side validation errors are reported as not submitted', async () => {
    mode = 'invalid';
    const res = await run(`${base}/form`, { automationMode: 'fully-auto' });
    expect(res.success).toBe(false);
    expect(res.unverified).toBeFalsy();
    expect(res.message).toMatch(/not submitted/i);
  });

  test('no submit button: nothing is submitted and the user is asked to act', async () => {
    const res = await run(`${base}/nobutton`, { automationMode: 'fully-auto' });
    expect(res.success).toBe(false);
    expect(res.requiresUserAction).toBe(true);
    expect(res.submitAttempted).toBe(false);
    expect(hits.some((h) => h.startsWith('POST'))).toBe(false);
  });

  test('an unanswerable required question pauses even in fully-auto', async () => {
    const res = await run(`${base}/needs-answer`, { automationMode: 'fully-auto' });
    expect(res.requiresUserAction).toBe(true);
    expect(res.missingRequired.join(' ')).toMatch(/why do you want this job/i);
    expect(hits.some((h) => h.startsWith('POST'))).toBe(false);
  });


  test('Greenhouse-like page: finds the real form, lists every truly empty required field, reads back values', async () => {
    const res = await run(`${base}/greenhouse`, { automationMode: 'semi-auto' });
    expect(res.requiresUserAction).toBe(true);
    const missing = res.missingRequired.join(' | ');
    // Required fields the profile cannot answer must be reported, not silently dropped.
    expect(missing).toMatch(/linkedin/i);
    expect(missing).toMatch(/authorized to work/i);
    expect(missing).toMatch(/regions interest/i);
    // Fields we did fill are not reported missing.
    expect(missing).not.toMatch(/first name|last name|email/i);
    // Not fooled by the hidden country-dropdown dialog, and no POST happened.
    expect(hits.some((h) => h.startsWith('POST'))).toBe(false);
  });

  test('consent banner is dismissed with Deny (not Accept) and captcha widget is reported', async () => {
    const res = await run(`${base}/greenhouse`, { automationMode: 'semi-auto' });
    expect(hits).toContain('GET /cookie?c=deny');
    expect(hits).not.toContain('GET /cookie?c=accept');
    expect(res.captcha).toBe('recaptcha');
  });

  test('confirmation-like text already on the page is not proof of submission', async () => {
    const res = await run(`${base}/preamble`, { automationMode: 'fully-auto' });
    expect(res.success).toBe(false);
    expect(res.unverified).toBe(true);
  });

  test('a crash after the submit click is reported as unverified, never as a plain failure', async () => {
    // The receipt filename is generated right after the click: make that step blow up.
    const spy = jest.spyOn(require('crypto'), 'randomUUID').mockImplementationOnce(() => { throw new Error('boom'); });
    const res = await run(`${base}/form`, { automationMode: 'fully-auto' });
    spy.mockRestore();
    expect(res.submitAttempted).toBe(true);
    expect(res.requiresUserAction).toBe(true);
    expect(res.unverified).toBe(true);
  });

  test('a cancel that arrives before the click stops the submit', async () => {
    const res = await run(`${base}/form`, { automationMode: 'fully-auto', onSubmitAttempt: async () => false });
    expect(res.submitAttempted).toBe(false);
    expect(res.message).toMatch(/cancel/i);
    expect(hits.some((h) => h.startsWith('POST'))).toBe(false);
  });

  test('a resume that should be attached but is unavailable pauses instead of submitting', async () => {
    const res = await run(`${base}/form`, { automationMode: 'fully-auto', expectResume: true }, null);
    expect(res.requiresUserAction).toBe(true);
    expect(hits.some((h) => h.startsWith('POST'))).toBe(false);
  });

  test('the default URL guard refuses a loopback target', async () => {
    const res = await runPlaywrightApply(`${base}/form`, PROFILE, resume, null, null, { automationMode: 'fully-auto', screenshotDir: tmp });
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/unsafe|non-https/i);
    expect(hits).toHaveLength(0);
  });
});
