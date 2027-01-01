require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const { WebSocketServer } = require('ws');
const http = require('http');
const cron = require('node-cron');
const Job = require('./models/Job');
const { computeJobHash } = require('./utils/jobHash');
const scraperRegistry = require('./utils/scraper/index');

// ─── Register adapters ────────────────────────────────────────────────────────
const activeJobsDbAdapter = require('./utils/scraper/adapters/activeJobsDbAdapter');
const greenhouseScraperAdapter = require('./utils/scraper/adapters/greenhouseScraperAdapter');
const leverScraperAdapter = require('./utils/scraper/adapters/leverScraperAdapter');
const arbeitnowAdapter = require('./utils/scraper/adapters/arbeitnowAdapter');
const linkedinAdapter = require('./utils/scraper/adapters/linkedinAdapter');

scraperRegistry.register('active-jobs-db', activeJobsDbAdapter);
scraperRegistry.register('greenhouse', greenhouseScraperAdapter);
scraperRegistry.register('lever', leverScraperAdapter);
scraperRegistry.register('arbeitnow', arbeitnowAdapter);
scraperRegistry.register('linkedin', linkedinAdapter);

// ─── Scrape Cycle ─────────────────────────────────────────────────────────────
const KEYWORDS = (process.env.SCRAPE_KEYWORDS || 'software,engineer,developer')
  .split(',')
  .map((k) => k.trim())
  .filter(Boolean);
const LOCATION = process.env.SCRAPE_LOCATION || '';
const MAX_JOBS_PER_CYCLE = parseInt(process.env.MAX_JOBS_PER_CYCLE || '160', 10);

const ADAPTER_PLAN = [
  { name: 'active-jobs-db', adapter: activeJobsDbAdapter, cap: 100, perCompanyLimit: 5 },
  { name: 'greenhouse', adapter: greenhouseScraperAdapter, cap: 35, perCompanyLimit: 5 },
  { name: 'lever', adapter: leverScraperAdapter, cap: 25, perCompanyLimit: 5 },
  { name: 'arbeitnow', adapter: arbeitnowAdapter, cap: 5, perCompanyLimit: 5 },
  { name: 'linkedin', adapter: linkedinAdapter, cap: 5, perCompanyLimit: 5 },
];

let lastScrapedAt = null;

async function runScrapeCycle() {
  console.log('[Scraper] Starting Scrape Cycle...');
  let totalUpserted = 0;

  try {
    const locationPasses = LOCATION ? [LOCATION] : ['India', ''];
    for (const { name, adapter, cap, perCompanyLimit } of ADAPTER_PLAN) {
      if (totalUpserted >= MAX_JOBS_PER_CYCLE) break;
      const adapterLimit = Math.min(cap, MAX_JOBS_PER_CYCLE - totalUpserted);
      let adapterCount = 0;

      for (const loc of locationPasses) {
        if (adapterCount >= adapterLimit || totalUpserted >= MAX_JOBS_PER_CYCLE) break;
        for (const keyword of KEYWORDS) {
          if (adapterCount >= adapterLimit || totalUpserted >= MAX_JOBS_PER_CYCLE) break;
          let jobs = [];
          try {
            jobs = await adapter.fetch(keyword, loc, { limit: adapterLimit - adapterCount, perCompanyLimit });
          } catch (err) {
            console.error(`[Scraper] Adapter "${name}" failed for "${keyword}":`, err.message);
            continue;
          }

        for (const jobData of jobs) {
          if (adapterCount >= adapterLimit || totalUpserted >= MAX_JOBS_PER_CYCLE) break;
          const jobHash = computeJobHash(jobData.title, jobData.company, jobData.location);
          try {
            await Job.findOneAndUpdate(
              { jobHash },
              {
                $setOnInsert: { postedAt: new Date() },
                $set: {
                  title:       jobData.title,
                  company:     jobData.company,
                  location:    jobData.location || 'Remote',
                  type:        jobData.type || 'Full-time',
                  description: jobData.description || 'Full description loading...',
                  skills:      jobData.skills || [],
                  salary:      jobData.salary || '',
                  source:      jobData.source,
                  sourceUrl:   jobData.sourceUrl || '',
                  jobHash,
                  scrapedAt:   new Date(),
                },
              },
              { upsert: true, new: true }
            );
            adapterCount++;
            totalUpserted++;
          } catch (upsertErr) {
            if (upsertErr.code !== 11000) {
              console.error('[Scraper] Upsert error:', upsertErr.message);
            }
          }
        }
        }
      }
    }

    lastScrapedAt = new Date();
    console.log(`[Scraper] Scrape Cycle complete. Upserted ${totalUpserted} jobs.`);
  } catch (err) {
    console.error('[Scraper] Fatal error during Scrape Cycle:', err.message);
    // Fallback: existing DB contents remain untouched (ADR-0003)
  }
}

// ─── HTTP server (keep-alive health endpoint) ─────────────────────────────────
const app = express();

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', lastScrapedAt });
});

app.use(express.json());

// ─── Bootstrap ────────────────────────────────────────────────────────────────
async function start() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('[Scraper] MongoDB connected.');

  const PORT = process.env.PORT || 4000;
  const server = http.createServer(app);

  const wss = new WebSocketServer({ server });
  const { chromium } = require('playwright');
  const { encryptCookies } = require('./utils/cookieCrypto');
  const User = require('./models/User');

  const MAX_LOGIN_BROWSERS = parseInt(process.env.MAX_LOGIN_BROWSERS || '3', 10);
  let activeLogins = 0;

  wss.on('connection', (ws, req) => {
    // The session is an httpOnly cookie, so the browser attaches it to any origin's
    // socket: refuse origins other than our own frontend.
    const allowed = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map((o) => o.trim().replace(/\/$/, ''));
    if (req.headers.origin && !allowed.includes(req.headers.origin)) return ws.close(1008, 'Origin not allowed');

    let browser = null;
    let page = null;
    let context = null;
    let frameTimer = null;
    let closed = false;
    let starting = false;
    let counted = false;
    let idleTimer = null;
    const release = () => { if (counted) { counted = false; activeLogins -= 1; } };

    const cleanup = async () => {
      closed = true;
      release();
      if (idleTimer) clearTimeout(idleTimer);
      if (frameTimer) clearInterval(frameTimer);
      if (browser) await browser.close().catch(() => {});
      browser = null;
      page = null;
      context = null;
    };

    const send = (obj) => {
      if (!closed && ws.readyState === 1) ws.send(JSON.stringify(obj));
    };

    ws.on('close', cleanup);

    ws.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch (_) { return; }

      if (msg.action === 'start_login') {
        // One browser per socket and a global ceiling: each one is a full Chromium.
        if (starting || browser) return;
        if (activeLogins >= MAX_LOGIN_BROWSERS) {
          send({ type: 'error', message: 'Too many sign-in sessions are open. Try again in a few minutes.' });
          return;
        }
        starting = true;
        activeLogins += 1;
        counted = true;
        idleTimer = setTimeout(() => { send({ type: 'error', message: 'Sign-in session timed out.' }); ws.close(); }, 5 * 60 * 1000);
        try {
          send({ type: 'status', message: 'Verifying session...' });
          const apiBase = (process.env.MAIN_API_URL || 'http://localhost:5001/api').replace(/\/$/, '');
          const meRes = await fetch(`${apiBase}/auth/me`, {
            headers: {
              ...(msg.token ? { Authorization: `Bearer ${msg.token}` } : {}),
              ...(req.headers.cookie ? { Cookie: req.headers.cookie } : {}),
            }
          });
          if (!meRes.ok) {
            send({ type: 'error', message: 'Unauthorized. Please log in again.' });
            return ws.close();
          }
          const user = await meRes.json();

          send({ type: 'status', message: 'Launching remote LinkedIn browser...' });
          browser = await chromium.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
          });
          // The socket may have closed while Chromium was starting: do not orphan it.
          if (closed) { await browser.close().catch(() => {}); browser = null; return; }
          context = await browser.newContext({ viewport: { width: 1024, height: 640 } });
          page = await context.newPage();
          await page.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 30000 });
          send({ type: 'status', message: 'Click on the page below to sign in to LinkedIn.' });

          const sendFrame = async () => {
            if (closed || !page || busy) return;
            busy = true;
            try {
              const cookies = await context.cookies('https://www.linkedin.com');
              const liAt = cookies.find((c) => c.name === 'li_at' && c.value);
              if (liAt) {
                const encryptedCookies = encryptCookies(cookies);
                await User.findByIdAndUpdate(user._id, {
                  $set: { 'connections.linkedin': { connected: true, encryptedCookies, updatedAt: new Date() } }
                });
                send({ type: 'success' });
                await cleanup();
                return;
              }
              const buf = await page.screenshot({ type: 'jpeg', quality: 60 });
              send({ type: 'frame', image: buf.toString('base64') });
            } catch (_) {
              // Ignore transient navigation/frame errors
            } finally {
              busy = false;
            }
          };

          let busy = false;
          frameTimer = setInterval(sendFrame, 900);
          sendFrame();
        } catch (err) {
          send({ type: 'error', message: err.message || 'Failed to launch remote browser.' });
          await cleanup();
        }
      } else if (msg.action === 'click' && page) {
        await page.mouse.click(Number(msg.x) || 0, Number(msg.y) || 0).catch(() => {});
        setTimeout(() => page?.screenshot({ type: 'jpeg', quality: 60 }).then((b) => send({ type: 'frame', image: b.toString('base64') })).catch(() => {}), 150);
      } else if (msg.action === 'type' && page && msg.text) {
        await page.keyboard.type(String(msg.text)).catch(() => {});
        setTimeout(() => page?.screenshot({ type: 'jpeg', quality: 60 }).then((b) => send({ type: 'frame', image: b.toString('base64') })).catch(() => {}), 120);
      } else if (msg.action === 'key' && page && msg.key) {
        await page.keyboard.press(String(msg.key)).catch(() => {});
        setTimeout(() => page?.screenshot({ type: 'jpeg', quality: 60 }).then((b) => send({ type: 'frame', image: b.toString('base64') })).catch(() => {}), 150);
      }
    });
  });

  server.listen(PORT, () => console.log(`[Scraper] Health & WS endpoint listening on port ${PORT}.`));

  // Schedule cron
  cron.schedule('0 */6 * * *', runScrapeCycle);
  console.log('[Scraper] Cron scheduled: every 6 hours.');

  const { processPendingApplications } = require('./utils/orchestrator');
  cron.schedule('*/5 * * * *', processPendingApplications);
  console.log('[Orchestrator] Cron scheduled: every 5 minutes.');

  const { sweepStaleTasks } = require('./utils/staleTaskSweeper');
  cron.schedule('*/15 * * * *', sweepStaleTasks);
  console.log('[Sweeper] Cron scheduled: every 15 minutes.');

  // Run immediately on startup (in the background so it doesn't block if we added more code)
  runScrapeCycle().catch(err => console.error(err));
  processPendingApplications().catch(err => console.error(err));
}

start().catch(err => {
  console.error('[Scraper] Startup failed:', err.message);
  process.exit(1);
});
