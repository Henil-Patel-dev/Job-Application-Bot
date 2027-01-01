const { chromium } = require('playwright');
const { markApplicationRoot, extractFields } = require('../utils/ai/formDom');
const { fillForm } = require('../utils/ai/formFiller');

jest.setTimeout(60000);
delete process.env.GEMINI_API_KEY;
delete process.env.GOOGLE_API_KEY;

// Lever's custom questions: the question sits above a list, one <li> per option.
const PAGE = `<form><ul>
 <li class="application-question"><label><div class="application-label">Full name<span class="required">✱</span></div>
   <div class="application-field"><input name="name" required></div></label></li>
 <li class="application-question custom-question"><div class="application-label"><div class="text">Are you willing to relocate?<span class="required">✱</span></div></div>
   <div class="application-field"><ul><li><label><input type="radio" name="cards[x][field0]" value="Yes" required><span>Yes</span></label></li>
   <li><label><input type="radio" name="cards[x][field0]" value="No"><span>No</span></label></li></ul></div></li>
</ul></form>`;

let browser; let page;
beforeAll(async () => { browser = await chromium.launch(); page = await browser.newPage(); });
afterAll(() => browser.close());

test('radio questions are reported under the question, not under an option', async () => {
  await page.setContent(PAGE);
  await markApplicationRoot(page);
  const labels = (await extractFields(page)).map((f) => f.label);
  expect(labels).toContain('Are you willing to relocate?');
  expect(labels).not.toContain('Yes');
});

test('a saved answer selects the right radio button', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  await page.setContent(PAGE);
  const res = await fillForm(page, { name: 'Asha Rao', answers: [{ question: 'Are you willing to relocate', answer: 'No' }] });
  expect(await page.locator('input[value="No"]').isChecked()).toBe(true);
  expect(res.missingRequired).toEqual([]);
});
