const SKILL_PATTERNS = [
  ['JavaScript', /\bjavascript\b|\bjs\b/i],
  ['TypeScript', /\btypescript\b|\bts\b/i],
  ['React', /\breact(?:\.js|js)?\b/i],
  ['Next.js', /\bnext\.?js\b/i],
  ['Node.js', /\bnode\.?js\b/i],
  ['Express', /\bexpress(?:\.js)?\b/i],
  ['Python', /\bpython\b/i],
  ['Java', /\bjava\b/i],
  ['Go', /\bgolang\b|\bgo\b/],
  ['Rust', /\brust\b/i],
  ['C++', /\bc\+\+\b/i],
  ['SQL', /\bsql\b/i],
  ['PostgreSQL', /\bpostgres(?:ql)?\b/i],
  ['MongoDB', /\bmongodb\b|\bmongoose\b/i],
  ['Redis', /\bredis\b/i],
  ['GraphQL', /\bgraphql\b/i],
  ['REST', /\brest(?:ful)?\b/i],
  ['Docker', /\bdocker\b/i],
  ['Kubernetes', /\bkubernetes\b|\bk8s\b/i],
  ['AWS', /\baws\b|\bamazon web services\b/i],
  ['GCP', /\bgcp\b|\bgoogle cloud\b/i],
  ['Azure', /\bazure\b/i],
  ['Terraform', /\bterraform\b/i],
  ['Tailwind CSS', /\btailwind(?:\s*css)?\b/i],
  ['HTML', /\bhtml5?\b/i],
  ['CSS', /\bcss3?\b/i],
  ['Git', /\bgit\b/i],
  ['CI/CD', /\bci\/cd\b/i],
  ['Playwright', /\bplaywright\b/i],
  ['Linux', /\blinux\b/i],
];

const ENTITY_MAP = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

function decodeEntities(str) {
  return String(str || '').replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/gi, (m) => ENTITY_MAP[m.toLowerCase()] || m);
}

function stripHtml(html) {
  if (!html) return '';
  // Decode twice to handle double-encoded Greenhouse ?content=true HTML
  const decoded = decodeEntities(decodeEntities(html));
  return decoded
    .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractSkills(text, extraTags = []) {
  const found = new Set(
    (extraTags || [])
      .map((t) => String(t).trim())
      .filter((t) => t.length > 1 && t.length <= 25 && !/^(remote|full-time|contract|engineering)$/i.test(t))
  );
  const source = String(text || '');
  for (const [label, regex] of SKILL_PATTERNS) {
    if (regex.test(source)) found.add(label);
  }
  return Array.from(found).slice(0, 12);
}

const INDIA_CITIES_RE = /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|gurugram|gurgaon|noida|chennai)\b/i;

function matchesQuery(title, jobLocation, keyword, locationFilter) {
  const kw = String(keyword || '').trim().toLowerCase();
  const loc = String(locationFilter || '').trim().toLowerCase();
  const titleOk = !kw || String(title || '').toLowerCase().includes(kw) ||
    kw.split(/\s+/).every((w) => String(title || '').toLowerCase().includes(w));
  const locStr = String(jobLocation || '');
  const locOk = !loc || loc === 'any' || loc === 'global'
    ? true
    : loc === 'india'
      ? INDIA_CITIES_RE.test(locStr)
      : locStr.toLowerCase().includes(loc);
  return titleOk && locOk;
}

async function runBoardsWithCap(boards, fetchOneBoard, { limit = 10, perCompanyLimit = 2, concurrency = 5 } = {}) {
  const shuffled = [...boards].sort(() => Math.random() - 0.5);
  const collected = [];
  for (let i = 0; i < shuffled.length && collected.length < limit; i += concurrency) {
    const batch = shuffled.slice(i, i + concurrency);
    const settled = await Promise.allSettled(batch.map((board) => fetchOneBoard(board)));
    for (const res of settled) {
      if (res.status !== 'fulfilled' || !Array.isArray(res.value)) continue;
      for (const job of res.value.slice(0, perCompanyLimit)) {
        if (collected.length >= limit) break;
        collected.push(job);
      }
    }
  }
  return collected;
}

module.exports = { stripHtml, extractSkills, matchesQuery, runBoardsWithCap };
