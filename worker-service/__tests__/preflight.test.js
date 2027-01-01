const { preflight } = require('../utils/preflight');

const fakeApplication = ({ exists = false, countToday = 0 } = {}) => ({
  exists: jest.fn().mockResolvedValue(exists ? { _id: 'a1' } : null),
  countDocuments: jest.fn().mockResolvedValue(countToday),
});

const base = { userId: 'u1', jobId: 'j1', automationMode: 'fully-auto', dailyCap: 20, now: new Date('2027-01-01T10:00:00Z') };

describe('preflight', () => {
  test('runs a normal task', async () => {
    expect(await preflight({ ...base, Application: fakeApplication() })).toEqual({ action: 'run' });
  });

  test('skips when an application already exists for the same user and job', async () => {
    const Application = fakeApplication({ exists: true });
    const res = await preflight({ ...base, Application });
    expect(res.action).toBe('skip-duplicate');
    expect(Application.exists).toHaveBeenCalledWith({ user: 'u1', job: 'j1' });
    expect(Application.countDocuments).not.toHaveBeenCalled();
  });

  test('defers fully-auto tasks once the daily cap is reached', async () => {
    const res = await preflight({ ...base, Application: fakeApplication({ countToday: 20 }) });
    expect(res.action).toBe('defer');
  });

  test('counts only autoapply submissions since the start of the UTC day', async () => {
    const Application = fakeApplication({ countToday: 3 });
    await preflight({ ...base, Application });
    expect(Application.countDocuments).toHaveBeenCalledWith({
      user: 'u1',
      source: 'autoapply',
      appliedAt: { $gte: new Date('2027-01-01T00:00:00.000Z') },
    });
  });

  test('the cap does not apply to semi-auto runs (they never submit on their own)', async () => {
    const Application = fakeApplication({ countToday: 999 });
    const res = await preflight({ ...base, automationMode: 'semi-auto', Application });
    expect(res.action).toBe('run');
    expect(Application.countDocuments).not.toHaveBeenCalled();
  });

  test('a misconfigured cap fails closed for fully-auto', async () => {
    const res = await preflight({ ...base, dailyCap: 'abc', Application: fakeApplication() });
    expect(res.action).toBe('defer');
  });
});
