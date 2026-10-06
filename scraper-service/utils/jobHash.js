const crypto = require('crypto');

/**
 * computeJobHash(title, company, location)
 *
 * Returns a sha1 hex fingerprint — the Job collection's dedup key.
 * Duplicated from server/utils/jobHash.js (see ADR-0004).
 */
function computeJobHash(title, company, location) {
  const normalised = [title, company, location]
    .map(s => (s || '').toLowerCase().trim())
    .join('|');
  return crypto.createHash('sha1').update(normalised).digest('hex');
}

module.exports = { computeJobHash };
