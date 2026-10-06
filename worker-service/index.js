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
const linkedinAdapter = require('./utils/scraper/adapters/linkedinAdapter');
scraperRegistry.register('linkedin', linkedinAdapter);


// ─── Scrape Cycle ─────────────────────────────────────────────────────────────
const KEYWORDS = ['software engineer', 'backend developer', 'frontend developer'];
const LOCATION = 'India';
const MAX_JOBS_PER_CYCLE = 25;

let lastScrapedAt = null;

async function runScrapeCycle() {
  console.log('[Scraper] Starting Scrape Cycle...');
  let totalUpserted = 0;

  try {
    for (const keyword of KEYWORDS) {
      if (totalUpserted >= MAX_JOBS_PER_CYCLE) break;

      const jobs = await scraperRegistry.scrapeAll(keyword, LOCATION);
      const remaining = MAX_JOBS_PER_CYCLE - totalUpserted;
      const batch = jobs.slice(0, remaining);

      for (const jobData of batch) {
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
          totalUpserted++;
        } catch (upsertErr) {
          // Duplicate key on race — safe to ignore; data already in DB
          if (upsertErr.code !== 11000) {
            console.error('[Scraper] Upsert error:', upsertErr.message);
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
app.use('/screenshots', express.static(require('path').join(__dirname, 'screenshots')));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', lastScrapedAt });
});

// ATS Testing endpoint (isolated from cron loop)
app.use(express.json());
app.post('/api/test-ats-apply', async (req, res) => {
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
  wss.on('connection', (ws) => {
    console.log('[Scraper] New WS connection for Proxy Login');
    ws.on('message', (message) => {
      console.log('received: %s', message);
      // MVP placeholder: simulate successful login after receiving credentials/actions
      setTimeout(() => {
        ws.send(JSON.stringify({ type: 'success', cookies: [{ name: 'li_at', value: 'dummy_cookie' }] }));
      }, 2000);
    });
    ws.send(JSON.stringify({ type: 'status', message: 'Connected to headless browser proxy...' }));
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
