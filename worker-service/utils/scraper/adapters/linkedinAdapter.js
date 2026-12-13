const { computeJobHash } = require('../../jobHash');
const { SKILLS_LIST } = require('../../skillsList');

/**
 * LinkedIn Scraper Adapter — with Lazy Enrichment (T4).
 *
 * Phase 1: Scrape the job search list page → job stubs (title, company, location, sourceUrl).
 * Phase 2: For each stub, navigate to its detail page and extract the full description.
 *          3–5 second randomised delay between each detail page request.
 *
 * Runs anonymously — no login required. Public LinkedIn job pages only.
 */

const LINKEDIN_BASE_URL = 'https://www.linkedin.com/jobs/search';

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function randomDelay(min = 3000, max = 5000) {
  return sleep(Math.floor(Math.random() * (max - min + 1)) + min);
}

/**
 * Extract skills from a text blob by matching against SKILLS_LIST (case-insensitive).
 */
function extractSkills(text) {
  const lower = text.toLowerCase();
  return SKILLS_LIST.filter(skill => lower.includes(skill.toLowerCase()));
}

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

  // Local dev (macOS / Windows) — use system Chrome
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
 * Phase 1: Scrape the list page and return job stubs.
 */
async function fetchStubs(page, keyword, location) {
  const url = new URL(LINKEDIN_BASE_URL);
  url.searchParams.set('keywords', keyword);
  url.searchParams.set('location', location);
  url.searchParams.set('f_TPR', 'r86400'); // last 24 hours
  url.searchParams.set('position', '1');
  url.searchParams.set('pageNum', '0');

  await page.goto(url.toString(), { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('.job-search-card', { timeout: 15000 }).catch(() => {});

  return page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.job-search-card'));
    return cards.map(card => ({
      title:     card.querySelector('.base-search-card__title')?.textContent?.trim() || '',
      company:   card.querySelector('.base-search-card__subtitle')?.textContent?.trim() || '',
      location:  card.querySelector('.job-search-card__location')?.textContent?.trim() || '',
      sourceUrl: card.querySelector('a.base-card__full-link')?.href || '',
    })).filter(j => j.title && j.company && j.sourceUrl);
  });
}

/**
 * Phase 2: Navigate to each job's detail page and extract the description.
 * Returns the description string, or null on failure.
 */
async function fetchDescription(page, sourceUrl) {
  try {
    await page.goto(sourceUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('.description__text', { timeout: 10000 }).catch(() => {});

    return page.evaluate(() => {
      // LinkedIn uses different selectors depending on job page variant
      const el =
        document.querySelector('.description__text') ||
        document.querySelector('.show-more-less-html__markup') ||
        document.querySelector('[class*="description"]');
      return el?.innerText?.trim() || null;
    });
  } catch (err) {
    console.error(`[LinkedIn Adapter] Description fetch failed for ${sourceUrl}:`, err.message);
    return null;
  }
}

/**
 * Main adapter entry point.
 */
exports.fetch = async function fetch(keyword, location) {
  let browser;
  const results = [];

  try {
    browser = await launchBrowser();
    const listPage = await browser.newPage();
    await listPage.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36'
    );

    // Phase 1: get stubs
    const stubs = await fetchStubs(listPage, keyword, location).catch(err => {
      console.error('[LinkedIn Adapter] List scrape failed:', err.message);
      return [];
    });
    await listPage.close();

    console.log(`[LinkedIn Adapter] Found ${stubs.length} stubs for "${keyword}".`);

    // Phase 2: enrich each stub with a full description
    const detailPage = await browser.newPage();
    await detailPage.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36'
    );

    const maxCycle = parseInt(process.env.MAX_JOBS_PER_CYCLE || '25', 10);
    for (const stub of stubs.slice(0, maxCycle)) {
      const description = await fetchDescription(detailPage, stub.sourceUrl);
      const resolvedDescription = description || 'No description available.';
      const resolvedLocation = stub.location || location;

      results.push({
        title:       stub.title,
        company:     stub.company,
        location:    resolvedLocation,
        type:        'Full-time',
        description: resolvedDescription,
        skills:      extractSkills(resolvedDescription),
        salary:      '',
        source:      'linkedin',
        sourceUrl:   stub.sourceUrl,
        jobHash:     computeJobHash(stub.title, stub.company, resolvedLocation),
        scrapedAt:   new Date(),
      });

      // Throttle between detail page requests (3–5s randomised delay)
      await randomDelay();
    }

    await detailPage.close();
    console.log(`[LinkedIn Adapter] Enriched ${results.length} jobs for "${keyword}".`);
  } catch (err) {
    console.error('[LinkedIn Adapter] Fatal error:', err.message);
    // Return whatever we collected before the failure — partial > empty
  } finally {
    if (browser) await browser.close().catch(() => {});
  }

  return results;
};
