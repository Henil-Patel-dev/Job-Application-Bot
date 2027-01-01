const { chromium } = require('playwright');
const { chooseComboboxOption, markApplicationRoot, extractFields } = require('../utils/ai/formDom');

jest.setTimeout(60000);
let browser; let page;
beforeAll(async () => { browser = await chromium.launch(); page = await browser.newPage(); });
afterAll(() => browser.close());

// Options that show up late, like a places autocomplete.
async function widget(options, delay = 1200) {
  await page.setContent('<input id="i" role="combobox"><ul id="u"></ul>');
  await page.evaluate(([opts, ms]) => {
    setTimeout(() => {
      for (const o of opts) {
        const li = document.createElement('li');
        li.setAttribute('role', 'option'); li.textContent = o;
        li.onclick = () => { document.getElementById('i').value = o; };
        document.getElementById('u').appendChild(li);
      }
    }, ms);
  }, [options, delay]);
  return page.locator('#i');
}

test('the chosen value of a react-select style widget is read back', async () => {
  await page.setContent(`<form id="f"><input><div class="select-shell"><div class="select__control">
    <div class="select__value-container"><div class="select__single-value">Pune, India</div>
    <div class="select__input-container"><input id="loc" aria-label="Location" role="combobox" class="select__input"></div></div></div></div></form>`);
  await markApplicationRoot(page);
  expect((await extractFields(page)).find((f) => f.label === 'Location').value).toBe('Pune, India');
});

test('waits for late suggestions and picks the single match', async () => {
  const input = await widget(['Bengaluru, Karnataka, India']);
  expect(await chooseComboboxOption(page, input, 'Bengaluru')).toBe('Bengaluru, Karnataka, India');
});

test('refuses to guess between several matches', async () => {
  const input = await widget(['Springfield, Illinois, USA', 'Springfield, Missouri, USA'], 100);
  expect(await chooseComboboxOption(page, input, 'Springfield')).toBeNull();
  expect(await input.inputValue()).toBe('');
});

test('"No" does not select "Not sure"', async () => {
  const input = await widget(['Not sure', 'Maybe'], 100);
  expect(await chooseComboboxOption(page, input, 'No')).toBeNull();
});

test('an exact match wins over longer ones', async () => {
  const input = await widget(['Yes, with sponsorship', 'Yes'], 100);
  expect(await chooseComboboxOption(page, input, 'yes')).toBe('Yes');
});
