const cron = require('node-cron');
const User = require('../models/User');
const Job = require('../models/Job');
const scraper = require('../utils/scraper');
const { computeJobHash } = require('../utils/jobHash');

const DEFAULT_KEYWORDS = [
  'software engineer',
  'frontend developer',
  'backend developer',
  'full stack developer',
  'data analyst',
  'product manager',
  'devops engineer',
  'machine learning engineer',
];

async function runJobRefresh() {
  console.log('[Cron] Running job refresh and cleanup...');
  try {
    // 1. Delete jobs older than 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const deleted = await Job.deleteMany({ postedAt: { $lt: thirtyDaysAgo } });
    console.log(`[Cron] Cleaned up ${deleted.deletedCount} old jobs.`);

    // 2. Build query list: user preferences + defaults
    const queriesToFetch = new Set(DEFAULT_KEYWORDS);

    const users = await User.find({ 'preferences.jobRole': { $exists: true, $ne: '' } })
      .select('preferences.jobRole')
      .lean();

    for (const u of users) {
      if (u.preferences?.jobRole) {
        queriesToFetch.add(u.preferences.jobRole.trim().toLowerCase());
      }
    }

    // 3. Scrape and upsert directly into Job collection
    for (const query of queriesToFetch) {
      console.log(`[Cron] Fetching jobs for: "${query}"`);
      try {
        const freshJobs = await scraper.scrape('freehire', query, '');

        for (const jobData of freshJobs) {
          const jobHash = computeJobHash(
            jobData.title,
            jobData.company,
            jobData.location || 'Remote'
          );
          await Job.findOneAndUpdate(
            { jobHash },
            {
              $setOnInsert: { postedAt: new Date() },
              $set: {
                title:       jobData.title,
                company:     jobData.company,
                location:    jobData.location || 'Remote',
                type:        jobData.type || 'Full Time',
                description: jobData.description || 'No description provided.',
                skills:      jobData.skills || [],
                salary:      jobData.salary || '',
                source:      jobData.source || 'freehire',
                sourceUrl:   jobData.sourceUrl || '',
                jobHash,
                scrapedAt:   new Date(),
              },
            },
            { upsert: true }
          );
        }
        console.log(`[Cron] Saved ${freshJobs.length} jobs for "${query}".`);
      } catch (scrapeErr) {
        console.error(`[Cron] Failed for "${query}":`, scrapeErr.message);
      }
    }

    console.log('[Cron] Job refresh complete.');
  } catch (error) {
    console.error('[Cron] Fatal error:', error);
  }
}

// Run immediately on server start, then every 8 hours
runJobRefresh();
cron.schedule('0 */8 * * *', runJobRefresh);

