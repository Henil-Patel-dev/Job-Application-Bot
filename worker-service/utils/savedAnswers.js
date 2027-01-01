/**
 * The user's own answers to recurring application questions.
 *
 * Matching is deliberately strict: same words, ignoring case, punctuation and
 * required-markers. "Authorized to work in the US?" must never answer a question
 * about Canada, so there is no fuzzy or substring matching.
 */
const normalize = (s) => String(s || '')
  .toLowerCase()
  .replace(/\s\(\d+\)$/, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

/** Returns overrides ({label, value}) for the fields on this page the user has answered before. */
function matchSavedAnswers(fields = [], answers = []) {
  const byQuestion = new Map();
  for (const a of answers || []) {
    const key = normalize(a?.question);
    if (key && String(a.answer || '').trim()) byQuestion.set(key, String(a.answer));
  }
  const out = [];
  for (const f of fields) {
    // Repeated labels ("Acknowledge (2)") are ambiguous: leave them to the user.
    if (/\s\(\d+\)$/.test(f.label)) continue;
    const value = byQuestion.get(normalize(f.label));
    if (value !== undefined) out.push({ label: f.label, value });
  }
  return out;
}

module.exports = { matchSavedAnswers, normalize };
