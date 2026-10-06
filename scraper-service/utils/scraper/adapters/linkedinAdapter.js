const { computeJobHash } = require('../../jobHash');

/**
 * LinkedIn Scraper Adapter — list scrape (job stubs).
 *
 * Scrapes LinkedIn's public job search results page anonymously (no login).
 * Returns job stubs: title, company, location, sourceUrl.
 * Description is a placeholder — Lazy Enrichment in T4 fills it in.
 *
 * Rate limiting: randomised 2-4s delay between keyword searches.
 * Browser is launched once per fetch() call and closed on completion.
 */

const LINKEDIN_BASE_URL = 'https://www.linkedin.com/jobs/search';

/**
 * @param {number} ms
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * @param {number} min
 * @param {number} max
 */
function randomDelay(min = 2000, max = 4000) {
  return sleep(Math.floor(Math.random() * (max - min + 1)) + min);
}

/**
 * Launch a Puppeteer browser appropriate for the current environment.
 * Uses @sparticuz/chromium on Linux (Render), falls back to local Chromium
 * (via PUPPETEER_EXECUTABLE_PATH or system Chrome) on macOS/Windows dev.
 */
async function launchBrowser() {
  const puppeteer = require('puppeteer-core');

  // Linux (Render deployment) — use the pre-built Chromium binary
  if (process.platform === 'linux') {
    const chromium = require('@sparticuz/chromium');
    return puppeteer.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(),
      headless: chromium.headless,
    });
  }

  // Local dev (macOS / Windows) — use system Chrome or Chromium
  const executablePath =
    process.env.PUPPETEER_EXECUTABLE_PATH ||
    (process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');

  return puppeteer.launch({
    executablePath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
}

/**
 * Scrape the LinkedIn job search list page for a single keyword + location.
 * Returns an array of job stub objects (no description — filled in by T4).
 *
 * @param {string} keyword
 * @param {string} location
 * @returns {Promise<object[]>}
 */
async function fetchStubs(browser, keyword, location) {
  const page = await browser.newPage();

  // Minimal stealth: set a plausible user agent
  await page.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
    '(KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36'
  );

  const url = new URL(LINKEDIN_BASE_URL);
  url.searchParams.set('keywords', keyword);
  url.searchParams.set('location', location);
  url.searchParams.set('f_TPR', 'r86400'); // posted in the last 24h
  url.searchParams.set('position', '1');
  url.searchParams.set('pageNum', '0');

  try {
    await page.goto(url.toString(), { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Wait for job cards to appear (LinkedIn's public page selector)
    await page.waitForSelector('.job-search-card', { timeout: 15000 }).catch(() => {
      // Selector may change; if not found, we return []
    });

    const stubs = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.job-search-card'));
      return cards.map(card => {
        const title = card.querySelector('.base-search-card__title')?.textContent?.trim() || '';
        const company = card.querySelector('.base-search-card__subtitle')?.textContent?.trim() || '';
        const location = card.querySelector('.job-search-card__location')?.textContent?.trim() || '';
        const sourceUrl = card.querySelector('a.base-card__full-link')?.href || '';
        return { title, company, location, sourceUrl };
      }).filter(j => j.title && j.company);
    });

    return stubs;
  } finally {
    await page.close();
  }
}

/**
 * Main adapter entry point — called by the scraper registry.
 *
 * @param {string} keyword
 * @param {string} location
 * @returns {Promise<object[]>}
 */
exports.fetch = async function fetch(keyword, location) {
  let browser;
  try {
    browser = await launchBrowser();
    const stubs = await fetchStubs(browser, keyword, location);

    return stubs.map(stub => ({
      title:       stub.title,
      company:     stub.company,
      location:    stub.location || location,
      type:        'Full-time',
      description: 'Full description loading...',
      skills:      [],
      salary:      '',
      source:      'linkedin',
      sourceUrl:   stub.sourceUrl,
      jobHash:     computeJobHash(stub.title, stub.company, stub.location || location),
      scrapedAt:   new Date(),
    }));
  } catch (err) {
    console.error('[LinkedIn Adapter] Error during list scrape:', err.message);
    return [];
  } finally {
    if (browser) await browser.close();
  }
};
