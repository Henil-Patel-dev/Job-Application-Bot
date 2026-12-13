const { computeJobHash } = require('../../jobHash');
const { isSafeExternalUrl } = require('../../urlValidator');
const { stripHtml, extractSkills } = require('../textUtils');

async function fetchJobs(keyword = 'Software Engineer', location = 'India', options = {}) {
  const apiKey = process.env.RAPIDAPI_KEY;
  if (!apiKey) return [];

  const limit = Math.min(options.limit ?? 100, 100);
  const loc = location || 'India';
  const params = new URLSearchParams({
    time_frame: '7d',
    limit: String(limit),
    offset: '0',
    description_format: 'text',
    location: `"${loc}"`,
  });
  if (keyword) params.set('title', `"${keyword}"`);

  const res = await fetch(`https://active-jobs-db.p.rapidapi.com/active-ats?${params}`, {
    headers: {
      'x-rapidapi-host': 'active-jobs-db.p.rapidapi.com',
      'x-rapidapi-key': apiKey,
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return [];
  const data = await res.json();
  if (!Array.isArray(data)) return [];

  const jobs = [];
  for (const item of data) {
    if (!isSafeExternalUrl(item.url)) continue;
    const company = item.organization || 'Company';
    const jobLoc = Array.isArray(item.locations_derived) && item.locations_derived[0]
      ? item.locations_derived[0]
      : loc;
    const description = stripHtml(item.description_text || item.description) || `${item.title} at ${company}`;
    const aiSkills = Array.isArray(item.ai_key_skills) ? item.ai_key_skills : [];
    const rawType = Array.isArray(item.ai_employment_type)
      ? item.ai_employment_type[0]
      : (item.ai_employment_type || (Array.isArray(item.employment_type) ? item.employment_type[0] : item.employment_type));
    jobs.push({
      title: item.title,
      company,
      location: jobLoc,
      type: String(rawType || 'Full-time'),
      description,
      skills: extractSkills(`${item.title} ${description}`, aiSkills),
      source: 'active-jobs-db',
      sourceUrl: item.url,
      jobHash: computeJobHash(item.title, company, jobLoc),
      scrapedAt: new Date(),
    });
  }
  return jobs;
}

module.exports = { fetch: fetchJobs };
