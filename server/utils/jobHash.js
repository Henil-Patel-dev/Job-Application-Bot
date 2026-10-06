const crypto = require('crypto');

/**
 * computeJobHash(title, company, location)
 *
 * Returns a sha1 hex fingerprint of the normalised (lowercased + trimmed)
 * concatenation of the three fields. Used as the Job collection's unique
 * deduplication key across Scrape Cycles and across multiple source platforms.
 */
function computeJobHash(title, company, location) {
  const normalised = [title, company, location]
    .map(s => (s || '').toLowerCase().trim())
    .join('|');
  return crypto.createHash('sha1').update(normalised).digest('hex');
}

module.exports = { computeJobHash };
