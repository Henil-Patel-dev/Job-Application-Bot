const {
  isSubmissionRequest, hasConfirmationText, looksLikeConfirmationUrl, decideOutcome,
  findUntraceableFields, isDailyCapReached, startOfUtcDay,
} = require('../utils/submissionGuard');

describe('isSubmissionRequest', () => {
  const ok = (url, extra = {}) => isSubmissionRequest({ url, method: 'POST', status: 200, ...extra });

  test('accepts POSTs whose path has a submit/apply/applications segment', () => {
    expect(ok('https://boards.example.com/acme/jobs/1/applications')).toBe(true);
    expect(ok('https://jobs.lever.co/acme/123/apply')).toBe(true);
    expect(ok('https://x.com/api/submit')).toBe(true);
  });
  test('rejects non-POST and non-2xx', () => {
    expect(ok('https://x.com/apply', { method: 'GET' })).toBe(false);
    expect(ok('https://x.com/apply', { status: 500 })).toBe(false);
    expect(ok('https://x.com/apply', { status: 302 })).toBe(false);
  });
  test('rejects a query-string or substring match (old false positive)', () => {
    expect(ok('https://x.com/track?next=/apply')).toBe(false);
    expect(ok('https://x.com/applyfilter/list')).toBe(false);
  });
  test('rejects analytics beacons even with an apply path', () => {
    expect(ok('https://www.google-analytics.com/collect/apply')).toBe(false);
    expect(ok('https://o1.ingest.sentry.io/apply')).toBe(false);
  });
  test('rejects malformed urls', () => {
    expect(ok('not a url')).toBe(false);
  });
});

describe('hasConfirmationText', () => {
  test.each([
    'Thank you for applying!',
    'Your application has been submitted.',
    "We've received your application",
    'Application received',
  ])('matches %s', (t) => expect(hasConfirmationText(t)).toBe(true));
  test('does not match unrelated text', () => {
    expect(hasConfirmationText('Apply now')).toBe(false);
    expect(hasConfirmationText('')).toBe(false);
    expect(hasConfirmationText(undefined)).toBe(false);
  });
});

describe('looksLikeConfirmationUrl', () => {
  test('true only when the URL changed to a confirmation-like path', () => {
    expect(looksLikeConfirmationUrl('https://x.com/form', 'https://x.com/thanks')).toBe(true);
    expect(looksLikeConfirmationUrl('https://x.com/form', 'https://x.com/applications/submitted')).toBe(true);
    expect(looksLikeConfirmationUrl('https://x.com/form', 'https://x.com/applications')).toBe(false);
    expect(looksLikeConfirmationUrl('https://x.com/thanks', 'https://x.com/thanks')).toBe(false);
    expect(looksLikeConfirmationUrl('https://x.com/form', '')).toBe(false);
  });
});

describe('decideOutcome', () => {
  test('validation errors without confirmation text mean not-submitted', () => {
    expect(decideOutcome({ networkConfirmed: true, confirmationUrl: true, validationErrors: 1 }).outcome)
      .toBe('not-submitted');
  });
  test('confirmation text alone is enough', () => {
    expect(decideOutcome({ textConfirmed: true }).outcome).toBe('submitted');
  });
  test('network success needs a confirmation-like URL too', () => {
    expect(decideOutcome({ networkConfirmed: true, confirmationUrl: true }).outcome).toBe('submitted');
    expect(decideOutcome({ networkConfirmed: true, confirmationUrl: false }).outcome).toBe('unverified');
  });
  test('no evidence is unverified, never failed', () => {
    expect(decideOutcome({}).outcome).toBe('unverified');
  });
});

describe('findUntraceableFields', () => {
  const profile = {
    name: 'Asha Rao', email: 'asha@example.com', phone: '+91 99999 00000',
    location: 'Pune', skills: ['React', 'Node.js'], summary: 'Full-stack engineer with five years of experience building web apps.',
  };
  test('profile-derived values are traceable', () => {
    const filled = [
      { label: 'First Name', value: 'Asha' },
      { label: 'Last Name', value: 'Rao' },
      { label: 'Email', value: 'ASHA@example.com' },
      { label: 'Location', value: 'Pune' },
      { label: 'Resume', value: 'Resume attached', fieldType: 'file' },
    ];
    expect(findUntraceableFields(filled, profile)).toEqual([]);
  });
  test('an LLM-chosen answer (e.g. work authorization) is flagged', () => {
    const bad = findUntraceableFields([{ label: 'Authorized to work in the US?', value: 'Yes', fieldType: 'radio', options: ['Yes', 'No'] }], profile);
    expect(bad).toEqual([{ label: 'Authorized to work in the US?', value: 'Yes' }]);
  });
  test('an explicit user override makes the same answer traceable', () => {
    const filled = [{ label: 'Authorized to work in the US?', value: 'Yes' }];
    expect(findUntraceableFields(filled, profile, [{ label: 'Authorized to work in the US?', value: 'Yes' }])).toEqual([]);
  });
  test('empty values are ignored', () => {
    expect(findUntraceableFields([{ label: 'Cover letter', value: '' }], profile)).toEqual([]);
  });
});

describe('daily cap', () => {
  test('reached at or above the cap', () => {
    expect(isDailyCapReached(19, 20)).toBe(false);
    expect(isDailyCapReached(20, 20)).toBe(true);
  });
  test('misconfigured cap fails closed', () => {
    expect(isDailyCapReached(0, 'abc')).toBe(true);
    expect(isDailyCapReached(0, 0)).toBe(true);
  });
  test('startOfUtcDay is midnight UTC', () => {
    expect(startOfUtcDay(new Date('2027-01-01T15:30:00Z')).toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('review findings', () => {
  const { decideOutcome, findUntraceableFields } = require('../utils/submissionGuard');
  test('errors together with a confirmation are unverified, never "not submitted"', () => {
    expect(decideOutcome({ textConfirmed: true, validationErrors: 1 }).outcome).toBe('unverified');
  });
  test('an override for one question does not approve the same value on another', () => {
    const bad = findUntraceableFields(
      [{ label: 'Authorized to work?', value: 'Yes' }], {}, [{ label: 'Willing to relocate?', value: 'Yes' }]
    );
    expect(bad).toHaveLength(1);
  });
});
