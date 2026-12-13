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

// ATS Testing endpoint (isolated from cron loop)
app.use(express.json());
app.post('/api/test-ats-apply', async (req, res) => {
  const secret = req.headers['x-worker-secret'];
  if (!secret || secret !== process.env.WORKER_SECRET) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const { url, userProfile, job } = req.body;
  if (!url) return res.status(400).json({ error: 'url is required' });

  const atsRegistry = require('./utils/ats/index');
  const adapter = atsRegistry.getAdapterForUrl(url);
  if (!adapter) {
    return res.status(404).json({ error: 'No ATS adapter found for this URL', fallback: 'playwright' });
  }

  try {
    const result = await adapter.apply(job || { id: 'test-job' }, userProfile || { name: 'Test User', email: 'test@example.com' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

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

  wss.on('connection', (ws) => {
    let browser = null;
    let page = null;
    let context = null;
    let frameTimer = null;
    let closed = false;

    const cleanup = async () => {
      closed = true;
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
        try {
          send({ type: 'status', message: 'Verifying session...' });
          const apiBase = (process.env.MAIN_API_URL || 'http://localhost:5001/api').replace(/\/$/, '');
          const meRes = await fetch(`${apiBase}/auth/me`, {
            headers: { Authorization: `Bearer ${msg.token || ''}` }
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
