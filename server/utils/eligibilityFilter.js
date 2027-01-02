// Hard eligibility & PII-tokenization helpers shared across Express routes.

const FOREIGN_REGION_RE = /\b(amer|americas|emea|latam|europe|european|north america|south america|eu only|eea|united kingdom|uk|london|england|scotland|ireland|dublin|united states|usa|u\.s\.|us only|san francisco|new york|nyc|seattle|austin|boston|chicago|california|pacific time|mountain time|eastern time|central time|pst|est|cet|gmt|canada|toronto|vancouver|germany|berlin|munich|france|paris|netherlands|amsterdam|spain|madrid|poland|australia|sydney|melbourne|japan|tokyo|japanese|singapore|korea|china|brazil|mexico)\b/i;
const INDIA_OR_GLOBAL_RE = /\b(india|indian|surat|gujarat|ahmedabad|pune|bengaluru|bangalore|mumbai|hyderabad|noida|gurugram|gurgaon|chennai|global|worldwide|anywhere|work from anywhere)\b/i;
const SENIOR_TITLE_RE = /\b(staff|principal|lead|director|vp|head of|senior|sr\.?|manager|architect|ii|iii|iv|level [3-9])\b/i;
const IRRELEVANT_TITLE_RE = /\b(account executive|sales|business development|bdr|sdr|marketing|recruiter|talent acquisition|people ops|human resources|finance|finops|accountant|legal|counsel|paralegal|customer support|product support|technical support|support specialist|support engineer|solutions architect|product designer|brand designer|copywriter|content writer|executive assistant|office manager|security analyst|network engineer|hardware|firmware|embedded|salesforce|sap|workday|servicenow|ruby|golang|\(go\)|rust)\b/i;

function evaluateStrictFit(job = {}) {
  const title = String(job.title || '');
  const loc = String(job.location || '');
  const locBlob = `${loc} ${title}`;
  const reasons = [];

  if (SENIOR_TITLE_RE.test(title)) {
    reasons.push('Senior/lead title');
  }
  if (FOREIGN_REGION_RE.test(locBlob) && !INDIA_OR_GLOBAL_RE.test(locBlob)) {
    reasons.push(`Region lock (${loc || title.slice(0, 30)})`);
  }
  if (IRRELEVANT_TITLE_RE.test(title)) {
    reasons.push('Off-target role');
  }
  return { eligible: reasons.length === 0, reasons };
}

function fenceUntrusted(text, label = 'untrusted_content', maxChars = 2000) {
  const body = String(text || '').slice(0, maxChars).replaceAll(`</${label}>`, `&lt;/${label}&gt;`);
  return `<${label}>\n${body}\n</${label}>`;
}

module.exports = { evaluateStrictFit, fenceUntrusted };
