# Scraper Deployed as a Standalone Microservice in a Monorepo Subfolder

The job scraper (Puppeteer + LinkedIn adapter, per ADR-0003) runs as a separate Node.js process in `/scraper-service/` within the same GitHub monorepo, deployed independently to a second Render free account. This supersedes the in-process `node-cron` deployment decision in ADR-0003.

**Why not in-process:** Puppeteer consumes 150–300MB of RAM per browser instance. Running it inside the main Express process on Render's free tier (512MB RAM) would cause the API to become unresponsive or OOM-crash during every Scrape Cycle.

**Why monorepo subfolder, not separate repo:** A second GitHub repo adds overhead (separate PRs, separate secrets management, no shared git history) with no meaningful isolation benefit for a solo developer. Render supports deploying from a subfolder via its `Root Directory` setting.

**Why shared Atlas MongoDB, not HTTP push:** The scraper writes `Job` documents directly to the shared Atlas cluster using the same `MONGO_URI`. No inter-service HTTP, no internal API keys, no retry logic between services. The `Job` Mongoose model is duplicated in both the main API and the scraper service — acceptable given the model is stable and small.

## Considered Options

- **In-process node-cron (ADR-0003 original):** Rejected due to Render free tier RAM constraints. Puppeteer in the same process as Express will spike memory during every Scrape Cycle and degrade API response times for real users.
- **BullMQ + Redis worker:** Rejected — requires a paid Redis instance (or a third free-tier service slot) and two coordinating processes. Adds meaningful operational complexity for no benefit at this data volume.
- **Separate GitHub repo:** Rejected — two repos to keep in sync, two sets of secrets, no shared git history. The monorepo subfolder achieves the same deployment isolation at lower cost.

## Consequences

- The scraper service owns the full **Job Ingestion** boundary: `linkedinAdapter.js`, `freehire.js`, the cron scheduler, Puppeteer, jobHash computation, and upsert logic.
- `server/jobs/refreshJobCache.js` and `server/utils/scraper/` in the main Express repo are **deleted** when the scraper service goes live. Two processes writing to the same collection with different codebases will cause deduplication drift.
- The `Job` Mongoose model is duplicated in `/scraper-service/models/Job.js`. If the schema changes, both copies must be updated together.
- The scraper service uses a self-contained `node-cron` schedule (every 6 hours + immediate on startup). No coordination with the main API is needed.
- Render free tier services spin down after 15 minutes of inactivity. UptimeRobot (free external monitor) is configured to ping the scraper service's `/health` endpoint every 5 minutes to keep it alive. Self-ping is not used — an external monitor is more reliable because it detects process crashes that a self-ping cannot.
- Future Scraper Adapters (Naukri, Jooble, RSS) are added to the scraper service only. The main API is unaffected.
