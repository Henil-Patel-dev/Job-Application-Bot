const { chromium } = require('playwright');
const { findUntraceableFields } = require('../utils/submissionGuard');
const { fillForm } = require('../utils/ai/formFiller');
const { startEgressProxy } = require('../utils/egressProxy');
const net = require('net');

jest.setTimeout(60000);
delete process.env.GEMINI_API_KEY;
delete process.env.GOOGLE_API_KEY;

let browser; let page;
beforeAll(async () => { browser = await chromium.launch(); page = await browser.newPage(); });
afterAll(() => browser.close());

const radios = (a, b) => `<form><fieldset><legend>Do you require sponsorship?</legend>
  <label><input type="radio" name="s" value="a">${a}</label><label><input type="radio" name="s" value="b">${b}</label></fieldset>
  <label for="c">Country</label><select id="c"><option>United States</option><option>India</option></select>
  <label for="l">Location</label><input id="l">
  <div class="application-question"><div class="application-label">Will you relocate to this location?</div>
  <label><input type="radio" name="r">Yes</label></div></form>`;

test('"No" picks the option "No", never "Yes, now or in the future"', async () => {
  await page.setContent(radios('Yes, now or in the future', 'No'));
  await fillForm(page, { answers: [{ question: 'Do you require sponsorship?', answer: 'No' }] });
  expect(await page.locator('input[value="b"]').isChecked()).toBe(true);
  expect(await page.locator('input[value="a"]').isChecked()).toBe(false);
});

test('a question that merely mentions "location" does not swallow the Location field', async () => {
  await page.setContent(radios('Yes', 'No'));
  await fillForm(page, { location: 'Pune' });
  expect(await page.locator('#l').inputValue()).toBe('Pune');
});

test('a field is the user\'s own only if the page really holds their answer', () => {
  const override = [{ label: 'Country', value: 'Canada' }];
  expect(findUntraceableFields([{ label: 'Country', value: 'United States' }], {}, override)).toHaveLength(1);
  expect(findUntraceableFields([{ label: 'Country', value: 'Canada' }], {}, override)).toHaveLength(0);
  expect(findUntraceableFields([{ label: 'Agree', value: 'true' }], {}, [{ label: 'Agree', value: 'yes' }])).toHaveLength(0);
  expect(findUntraceableFields([{ label: 'City', value: 'Pune, India', fieldType: 'combobox' }], {}, [{ label: 'City', value: 'Pune' }])).toHaveLength(0);
  expect(findUntraceableFields([{ label: 'Skills', value: 'Go, Rust' }], {}, [{ label: 'Skills', value: 'Rust,Go' }])).toHaveLength(0);
});

test('a CONNECT to port 80 goes to port 80', async () => {
  const seen = [];
  const spy = jest.spyOn(net, 'connect').mockImplementation((port) => { seen.push(port); const s = new net.Socket(); process.nextTick(() => s.destroy()); return s; });
  const proxy = await startEgressProxy({ isBlockedIp: () => false });
  const { port } = new URL(proxy.url);
  await new Promise((resolve) => {
    const raw = new net.Socket();
    raw.connect(Number(port), '127.0.0.1', () => raw.write('CONNECT 127.0.0.1:80 HTTP/1.1\r\nHost: x\r\n\r\n'));
    setTimeout(() => { raw.destroy(); resolve(); }, 300);
  });
  spy.mockRestore();
  await proxy.close();
  expect(seen).toEqual([80]);
});
