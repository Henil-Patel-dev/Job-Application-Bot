const boards = require('../../../config/atsBoards.json');
const { computeJobHash } = require('../../jobHash');
const { isSafeExternalUrl } = require('../../urlValidator');
const { stripHtml, extractSkills, matchesQuery, runBoardsWithCap } = require('../textUtils');

function formatCompanyName(token) {
  return token.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

async function fetchBoard(token, keyword, location) {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return [];
  const data = await res.json();
  const company = formatCompanyName(token);
  const jobs = [];
  for (const item of data.jobs || []) {
    const loc = item.location?.name || 'Remote';
    if (!matchesQuery(item.title, loc, keyword, location)) continue;
    if (!isSafeExternalUrl(item.absolute_url)) continue;
    // Skip boards that redirect off greenhouse.io to Cloudflare/marketing domains
    if (!new URL(item.absolute_url).hostname.toLowerCase().endsWith('greenhouse.io')) continue;
    const description = stripHtml(item.content) || `${item.title} at ${company}`;
    jobs.push({
      title: item.title,
      company,
      location: loc,
      type: 'Full-time',
      description,
      skills: extractSkills(`${item.title} ${description}`),
      source: 'greenhouse',
      sourceUrl: item.absolute_url,
      jobHash: computeJobHash(item.title, company, loc),
      scrapedAt: new Date(),
    });
  }
  return jobs;
}

async function fetchJobs(keyword = '', location = '', options = {}) {
  const tokens = boards.greenhouse || [];
  return runBoardsWithCap(tokens, (t) => fetchBoard(t, keyword, location), {
    limit: options.limit ?? 10,
    perCompanyLimit: options.perCompanyLimit ?? 2,
  });
}

module.exports = { fetch: fetchJobs };
