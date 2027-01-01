/**
 * submissionGuard.js
 *
 * Pure helpers that decide whether an application was really submitted, whether
 * the filled answers are traceable to the user's own data, and whether a daily
 * submission cap has been reached. Kept free of Playwright/Mongo so it is unit
 * testable. The guiding rule: never claim "Submitted" without evidence, and
 * never claim "Failed" when the form may have gone through (a retry would then
 * create a duplicate application).
 */

const ANALYTICS_HOSTS = [
  'google-analytics.com', 'googletagmanager.com', 'doubleclick.net', 'segment.io',
  'segment.com', 'sentry.io', 'hotjar.com', 'mixpanel.com', 'datadoghq.com',
  'facebook.com', 'linkedin.com/li/track', 'clarity.ms', 'fullstory.com',
];

const SUBMISSION_PATH = /(^|\/)(submit|apply|applications?)(\/|$)/i;

const CONFIRMATION_PATTERNS = [
  /thank you for (applying|your application)/i,
  /application (has been |was )?(successfully )?(submitted|received|sent)/i,
  /we(?:'|’)?ve received your application/i,
  /we have received your application/i,
  /successfully (submitted|applied)/i,
];

/**
 * True only for a successful POST whose URL *path* has a submit/apply/application
 * segment and which is not an analytics beacon. A substring match on the whole
 * URL (old behaviour) matched tracking calls and query strings.
 */
function isSubmissionRequest({ url, method, status }) {
  if (String(method).toUpperCase() !== 'POST') return false;
  if (!(status >= 200 && status < 300)) return false;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const hostAndPath = `${parsed.hostname}${parsed.pathname}`.toLowerCase();
  if (ANALYTICS_HOSTS.some((h) => hostAndPath.includes(h))) return false;
  return SUBMISSION_PATH.test(parsed.pathname);
}

const CONFIRMATION_URL = /(thank|confirm|success|submitted|complete|received)/i;

/** True if the URL moved to a path that looks like a confirmation page. */
function looksLikeConfirmationUrl(before, after) {
  if (!after || before === after) return false;
  try {
    return CONFIRMATION_URL.test(new URL(after).pathname);
  } catch {
    return false;
  }
}

// `before` is the page text prior to submitting: only confirmation wording that
// APPEARED afterwards counts, so marketing copy on the job page proves nothing.
function hasConfirmationText(text, before = '') {
  const t = String(text || '');
  const b = String(before || '');
  const count = (s, re) => (s.match(new RegExp(re.source, 'gi')) || []).length;
  return CONFIRMATION_PATTERNS.some((re) => count(t, re) > count(b, re));
}

/**
 * Combine the independent signals into one outcome.
 *  - validationErrors > 0       -> 'not-submitted' (form rejected it)
 *  - confirmation text present  -> 'submitted'
 *  - network POST AND navigation to a confirmation-like URL -> 'submitted'
 *  - anything else              -> 'unverified' (do NOT retry blindly)
 */
function decideOutcome({ networkConfirmed, textConfirmed, confirmationUrl, validationErrors = 0 }) {
  if (validationErrors > 0 && textConfirmed) {
    return { outcome: 'unverified', reason: 'The page shows both a confirmation and an error.' };
  }
  if (validationErrors > 0) {
    return { outcome: 'not-submitted', reason: `${validationErrors} validation error(s) remained on the form.` };
  }
  if (textConfirmed) {
    return { outcome: 'submitted', reason: 'Confirmation text found on the page.' };
  }
  if (networkConfirmed && confirmationUrl) {
    return { outcome: 'submitted', reason: 'Submission request succeeded and the page moved to a confirmation URL.' };
  }
  return {
    outcome: 'unverified',
    reason: networkConfirmed
      ? 'A submission request succeeded but the page gave no confirmation.'
      : 'No confirmation text and no successful submission request were observed.',
  };
}

function norm(v) {
  return String(v == null ? '' : v).trim().toLowerCase();
}

function holdsAnswer(actual, wanted, fieldType) {
  if (actual === wanted) return true;
  if (actual === 'true' && /^(yes|1|on)$/.test(wanted)) return true; // single checkbox
  const parts = (v) => v.split(',').map((x) => x.trim()).filter(Boolean).sort().join('|');
  if (parts(actual) === parts(wanted)) return true; // multi-select, any order
  // A suggestion list expands "Pune" to "Pune, Maharashtra, India".
  return fieldType === 'combobox' && Boolean(wanted) && actual.startsWith(`${wanted},`);
}

/**
 * Returns the filled fields whose values cannot be traced to the user's own
 * data (profile scalars, skills, summary) or to an explicit user override.
 * A value the LLM merely picked from an option list is NOT traceable.
 */
function findUntraceableFields(filledFields = [], userProfile = {}, fieldOverrides = []) {
  const parts = norm(userProfile.name).split(/\s+/).filter(Boolean);
  const scalars = new Set(
    [
      userProfile.name, parts[0], parts.slice(1).join(' '),
      userProfile.email, userProfile.phone, userProfile.location,
    ].map(norm).filter(Boolean)
  );
  const skills = new Set((userProfile.skills || []).map(norm).filter(Boolean));
  const summary = norm(userProfile.summary);
  const overrides = new Map();
  for (const o of fieldOverrides || []) {
    if (o && norm(o.label)) overrides.set(norm(o.label), norm(o.value));
  }

  const bad = [];
  for (const f of filledFields) {
    const val = norm(f && f.value);
    if (!val) continue;
    if (f.fieldType === 'file') continue; // resume upload marker
    // The user answered this question, AND the page really holds that answer.
    if (overrides.has(norm(f.label)) && holdsAnswer(val, overrides.get(norm(f.label)), f.fieldType)) continue;
    if (scalars.has(val) || skills.has(val)) continue;
    if (summary && val.length >= 20 && summary.includes(val)) continue;
    bad.push({ label: f.label, value: f.value });
  }
  return bad;
}

function startOfUtcDay(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function isDailyCapReached(countToday, cap) {
  const limit = Number(cap);
  if (!Number.isFinite(limit) || limit <= 0) return true; // misconfigured cap fails closed
  return Number(countToday) >= limit;
}

module.exports = {
  isSubmissionRequest,
  hasConfirmationText,
  looksLikeConfirmationUrl,
  decideOutcome,
  findUntraceableFields,
  startOfUtcDay,
  isDailyCapReached,
};
