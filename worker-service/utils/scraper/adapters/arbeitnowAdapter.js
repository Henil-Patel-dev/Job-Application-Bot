const { computeJobHash } = require('../../jobHash');
const { isSafeExternalUrl } = require('../../urlValidator');
const { stripHtml, extractSkills, matchesQuery } = require('../textUtils');

async function fetchJobs(keyword = '', location = '', options = {}) {
  const limit = options.limit ?? 5;
  const res = await fetch('https://www.arbeitnow.com/api/job-board-api', {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];
  const json = await res.json();
  const jobs = [];

  for (const item of json.data || []) {
    if (jobs.length >= limit) break;
    const loc = item.remote ? 'Remote' : (item.location || 'Remote');
    if (!matchesQuery(item.title, loc, keyword, location)) continue;
    if (!isSafeExternalUrl(item.url)) continue;
    // Reject arbeitnow.* middleman URLs per Source URL rule
    const host = new URL(item.url).hostname.toLowerCase();
    if (/(^|\.)arbeitnow\./.test(host)) continue;

    const description = stripHtml(item.description) || `${item.title} at ${item.company_name}`;
    jobs.push({
      title: item.title,
      company: item.company_name,
      location: loc,
      type: (item.job_types && item.job_types[0]) || 'Full-time',
      description,
      skills: extractSkills(`${item.title} ${description}`, item.tags),
      source: 'arbeitnow',
      sourceUrl: item.url,
      jobHash: computeJobHash(item.title, item.company_name, loc),
      scrapedAt: new Date(),
    });
  }
  return jobs;
}

module.exports = { fetch: fetchJobs };
