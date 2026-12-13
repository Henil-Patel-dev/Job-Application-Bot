const boards = require('../../../config/atsBoards.json');
const { computeJobHash } = require('../../jobHash');
const { isSafeExternalUrl } = require('../../urlValidator');
const { stripHtml, extractSkills, matchesQuery, runBoardsWithCap } = require('../textUtils');

function formatCompanyName(token) {
  return token.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

async function fetchBoard(token, keyword, location) {
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return [];
  const data = await res.json();
  if (!Array.isArray(data)) return [];
  const company = formatCompanyName(token);
  const jobs = [];
  for (const item of data) {
    const loc = item.categories?.location || 'Remote';
    if (!matchesQuery(item.text, loc, keyword, location)) continue;
    const targetUrl = item.applyUrl || item.hostedUrl;
    if (!isSafeExternalUrl(targetUrl)) continue;
    const description = stripHtml(item.descriptionPlain || item.description) || `${item.text} at ${company}`;
    jobs.push({
      title: item.text,
      company,
      location: loc,
      type: item.categories?.commitment || 'Full-time',
      description,
      skills: extractSkills(`${item.text} ${description}`),
      source: 'lever',
      sourceUrl: targetUrl,
      jobHash: computeJobHash(item.text, company, loc),
      scrapedAt: new Date(),
    });
  }
  return jobs;
}

async function fetchJobs(keyword = '', location = '', options = {}) {
  const tokens = boards.lever || [];
  return runBoardsWithCap(tokens, (t) => fetchBoard(t, keyword, location), {
    limit: options.limit ?? 10,
    perCompanyLimit: options.perCompanyLimit ?? 2,
  });
}

module.exports = { fetch: fetchJobs };
