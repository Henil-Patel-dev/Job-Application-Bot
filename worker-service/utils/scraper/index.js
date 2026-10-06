/**
 * Scraper adapter registry.
 *
 * Each adapter module must export a `fetch(keyword, location)` async function
 * returning an array of job objects matching the Scraper Adapter contract
 * defined in ADR-0003.
 *
 * Add new adapters here as new sources are onboarded (e.g. Jooble, RSS).
 */
const adapters = {};

/**
 * Register an adapter under a named key.
 * @param {string} name
 * @param {{ fetch: (keyword: string, location: string) => Promise<object[]> }} adapter
 */
function register(name, adapter) {
  adapters[name] = adapter;
}

/**
 * Run all registered adapters for the given keyword + location and return
 * the combined results.
 */
async function scrapeAll(keyword, location) {
  const results = [];
  for (const [name, adapter] of Object.entries(adapters)) {
    try {
      const jobs = await adapter.fetch(keyword, location);
      results.push(...jobs);
    } catch (err) {
      console.error(`[Scraper] Adapter "${name}" failed for "${keyword}":`, err.message);
    }
  }
  return results;
}

module.exports = { register, scrapeAll };
