const { _processOne } = require('../utils/orchestrator');

jest.mock('../utils/ats/index');
const atsRegistry = require('../utils/ats/index');

function makeApp(overrides = {}) {
  return {
    _id: 'app-1',
    status: 'pending',
    save: jest.fn().mockResolvedValue(true),
    jobId: { _id: 'job-1', sourceUrl: 'https://jobs.example.com/role', title: 'Engineer' },
    userId: { automationMode: 'full-auto', profile: {} },
    ...overrides,
  };
}

describe('processOne', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sets status to manual_action_required and returns early in semi-auto mode', async () => {
    const app = makeApp({ userId: { automationMode: 'semi-auto', profile: {} } });

    await _processOne(app);

    expect(app.status).toBe('manual_action_required');
    expect(app.save).toHaveBeenCalledTimes(1);
    expect(atsRegistry.getAdapterForUrl).not.toHaveBeenCalled();
  });

  it('routes to ATS adapter and sets status applied on success', async () => {
    atsRegistry.getAdapterForUrl.mockReturnValue({
      platformName: 'ExampleATS',
      apply: jest.fn().mockResolvedValue({ success: true, message: 'Applied!' }),
    });
    const app = makeApp();

    await _processOne(app);

    expect(app.status).toBe('applied');
    expect(app.save).toHaveBeenCalledTimes(1);
  });

  it('routes to ATS adapter and sets status failed on failure', async () => {
    atsRegistry.getAdapterForUrl.mockReturnValue({
      platformName: 'ExampleATS',
      apply: jest.fn().mockResolvedValue({ success: false, message: 'Error submitting' }),
    });
    const app = makeApp();

    await _processOne(app);

    expect(app.status).toBe('failed');
    expect(app.save).toHaveBeenCalledTimes(1);
  });

  it('falls back to Playwright simulation and sets status applied when no ATS adapter', async () => {
    atsRegistry.getAdapterForUrl.mockReturnValue(null);
    const app = makeApp();

    await _processOne(app);

    expect(app.status).toBe('applied');
    expect(app.save).toHaveBeenCalledTimes(1);
  });

  it('does nothing if job is missing', async () => {
    const app = makeApp({ jobId: null });

    await _processOne(app);

    expect(app.save).not.toHaveBeenCalled();
  });
});
