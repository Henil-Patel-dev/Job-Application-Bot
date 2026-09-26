const cron = require('node-cron');
const User = require('../models/User');
const JobCache = require('../models/JobCache');
const scraper = require('../utils/scraper');

cron.schedule('0 */8 * * *', async () => {
  console.log('[Cron] Running refreshJobCache...');
  try {
    const users = await User.find({ 'preferences.jobRole': { $ne: '' } }).select('preferences.jobRole preferences.locations');
    
    const queriesToFetch = new Set();
    const locationMap = new Map();
    
    for (const u of users) {
      if (u.preferences && u.preferences.jobRole) {
        const query = u.preferences.jobRole.trim().toLowerCase();
        queriesToFetch.add(query);
        if (u.preferences.locations && !locationMap.has(query)) {
          locationMap.set(query, u.preferences.locations.trim());
        }
      }
    }
    
    for (const query of queriesToFetch) {
      console.log(`[Cron] Fetching fresh jobs for: ${query}`);
      const source = 'freehire';
      const location = locationMap.get(query) || '';
      
      try {
        const freshJobs = await scraper.scrape(source, query, location);
        
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 8);
        
        await JobCache.findOneAndUpdate(
          { query, source },
          { 
            query, 
            location, 
            source, 
            jobs: freshJobs, 
            fetchedAt: new Date(),
            expiresAt
          },
          { upsert: true }
        );
      } catch (scrapeErr) {
        console.error(`[Cron] Failed scraping query "${query}":`, scrapeErr.message);
      }
    }
    console.log('[Cron] refreshJobCache completed.');
  } catch (error) {
    console.error('[Cron] Error in refreshJobCache:', error);
  }
});
