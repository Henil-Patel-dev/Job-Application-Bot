require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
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

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', lastScrapedAt });
});

// ─── Bootstrap ────────────────────────────────────────────────────────────────
async function start() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('[Scraper] MongoDB connected.');

  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () => console.log(`[Scraper] Health endpoint listening on port ${PORT}.`));

  // Schedule cron
  cron.schedule('0 */6 * * *', runScrapeCycle);
  console.log('[Scraper] Cron scheduled: every 6 hours.');

  // Run immediately on startup (in the background so it doesn't block if we added more code)
  runScrapeCycle().catch(err => console.error(err));
}

start().catch(err => {
  console.error('[Scraper] Startup failed:', err.message);
  process.exit(1);
});
