const freehire = require('./adapters/freehire');

const adapters = {
  freehire
};

exports.scrape = async (source, query, location) => {
  if (!adapters[source]) {
    throw new Error(`Scraper adapter '${source}' not found`);
  }
  return await adapters[source].fetch(query, location);
};
