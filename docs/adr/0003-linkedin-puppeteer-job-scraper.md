# Job Scraping via Anonymous Puppeteer on LinkedIn Public Pages

> **Status:** Partially superseded by [ADR-0004](./0004-scraper-microservice.md). The technology decisions here (Puppeteer, Lazy Enrichment, jobHash deduplication, Conservative scrape parameters) remain valid. The deployment decision — running the scraper in-process inside Express — is superseded. See ADR-0004 for the actual deployment architecture.


We chose to scrape LinkedIn's public job search pages (no authenticated session) using Puppeteer running inside the Express process, managed by a `node-cron` job. The scraper runs every 6 hours, fetches up to 25 jobs per cycle, lazily enriches each job's description with a 3–5 second randomised delay between page loads, and upserts results into MongoDB. Old records are never deleted on scrape failure — stale DB data is the fallback. This approach was chosen over paid managed scrapers (Apify, SerpApi) to keep the project fully free, and over a separate worker process (BullMQ + Redis) to keep the MVP deployment simple.

## Considered Options

- **Paid managed scraper (Apify/SerpApi):** Rejected — costs money, adds an external dependency, and is unnecessary at this data volume.
- **Chrome Extension (session-piggybacking):** Rejected — requires the browser to be open, incompatible with background caching requirement.
- **Separate worker process (BullMQ + Redis):** Rejected for MVP — two deploys, Redis dependency, and significant added complexity with no benefit at one scrape target and 25 jobs/run. Kept as the documented upgrade path when scrape targets or frequency grow.

## Consequences

- The scraper logic must live in `server/services/scraperService.js` with a sub-adapter per source (`adapters/linkedinAdapter.js`). All adapters return `{ title, company, location, description, sourceUrl, source, jobHash, scrapedAt }`. This boundary makes the BullMQ migration a cut-and-paste operation, not a rewrite.
- Deduplication uses `jobHash = sha1(title + company + location)` with a unique Mongoose index. This tolerates the same job appearing on multiple platforms in the future (different URLs, same content).
- LinkedIn may rate-limit or CAPTCHA-challenge the scraper over time. If this happens, the fallback is the last successful scrape already in MongoDB — no user-facing degradation until the DB becomes too stale.
- Search keywords (`software engineer`, `backend developer`, `frontend developer`) and location (`India`) are hardcoded for MVP. Wiring these to user Preferences is a planned future phase.
