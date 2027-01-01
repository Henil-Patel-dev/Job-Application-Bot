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

const run = (url, extra = {}) => runPlaywrightApply(url, PROFILE, resume, null, null, {
  assertUrl: async () => {},
  isUrlAllowed: () => true,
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

  test('the default URL guard refuses a loopback target', async () => {
    const res = await runPlaywrightApply(`${base}/form`, PROFILE, resume, null, null, { automationMode: 'fully-auto', screenshotDir: tmp });
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/unsafe|non-https/i);
    expect(hits).toHaveLength(0);
  });
});
