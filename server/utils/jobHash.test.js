const { computeJobHash } = require('./jobHash');

describe('computeJobHash', () => {
  it('returns a 40-character hex string (sha1)', () => {
    const hash = computeJobHash('Software Engineer', 'Google', 'India');
    expect(typeof hash).toBe('string');
    expect(hash).toMatch(/^[0-9a-f]{40}$/);
  });

  it('produces the same hash for the same inputs', () => {
    const a = computeJobHash('Backend Developer', 'Razorpay', 'Bangalore');
    const b = computeJobHash('Backend Developer', 'Razorpay', 'Bangalore');
    expect(a).toBe(b);
  });

  it('produces different hashes for different inputs', () => {
    const a = computeJobHash('Backend Developer', 'Razorpay', 'Bangalore');
    const b = computeJobHash('Frontend Developer', 'Razorpay', 'Bangalore');
    expect(a).not.toBe(b);
  });

  it('is case-insensitive — same hash regardless of casing', () => {
    const a = computeJobHash('software engineer', 'google', 'india');
    const b = computeJobHash('Software Engineer', 'Google', 'India');
    expect(a).toBe(b);
  });

  it('trims whitespace before hashing', () => {
    const a = computeJobHash('  Software Engineer  ', '  Google  ', '  India  ');
    const b = computeJobHash('Software Engineer', 'Google', 'India');
    expect(a).toBe(b);
  });
});
