jest.mock('../models/Job', () => ({ exists: jest.fn() }));
jest.mock('../models/Application', () => ({ exists: jest.fn() }));
jest.mock('../models/Resume', () => ({}));
jest.mock('../models/User', () => ({}));
jest.mock('../utils/score', () => ({ computeMatchScore: jest.fn() }));
jest.mock('../models/AutoApplyTask', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

const Job = require('../models/Job');
const Application = require('../models/Application');
const AutoApplyTask = require('../models/AutoApplyTask');
const { enqueueTask, resumeTask } = require('../controllers/autoApplyController');

const VALID_ID = '64b7f0c2a1b2c3d4e5f60718';

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}
const selectable = (value) => ({ select: jest.fn().mockResolvedValue(value) });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

describe('enqueueTask', () => {
  const req = () => ({ user: { id: 'u1' }, body: { jobId: VALID_ID } });

  test('rejects an invalid job id', async () => {
    const res = mockRes();
    await enqueueTask({ user: { id: 'u1' }, body: { jobId: 'nope' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('404 when the job does not exist', async () => {
    Job.exists.mockResolvedValue(null);
    const res = mockRes();
    await enqueueTask(req(), res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('409 when an application for the job already exists', async () => {
    Job.exists.mockResolvedValue({ _id: VALID_ID });
    Application.exists.mockResolvedValue({ _id: 'app1' });
    const res = mockRes();
    await enqueueTask(req(), res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(AutoApplyTask.create).not.toHaveBeenCalled();
  });

  test('409 when a live task for the same job already exists', async () => {
    Job.exists.mockResolvedValue({ _id: VALID_ID });
    Application.exists.mockResolvedValue(null);
    AutoApplyTask.findOne.mockReturnValue(selectable({ _id: 't1', status: 'Queued' }));
    const res = mockRes();
    await enqueueTask(req(), res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ taskId: 't1' }));
    expect(AutoApplyTask.create).not.toHaveBeenCalled();
  });

  test('a previously Failed task does not block a fresh attempt', async () => {
    Job.exists.mockResolvedValue({ _id: VALID_ID });
    Application.exists.mockResolvedValue(null);
    AutoApplyTask.findOne.mockReturnValue(selectable(null));
    AutoApplyTask.create.mockResolvedValue({ _id: 't2', status: 'Queued' });
    const res = mockRes();
    await enqueueTask(req(), res);
    expect(AutoApplyTask.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ $or: [{ status: { $in: ['Queued', 'Applying', 'User Action Required', 'Submitted'] } }, { submitAttemptedAt: { $ne: null } }] })
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });
});

describe('resumeTask', () => {
  const req = (body = {}) => ({ user: { id: 'u1' }, params: { id: 't1' }, body });

  test('404 when the task is not paused for the user', async () => {
    AutoApplyTask.findOne.mockReturnValue(selectable(null));
    const res = mockRes();
    await resumeTask(req(), res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('re-queues a paused task that never clicked submit', async () => {
    AutoApplyTask.findOne.mockReturnValue(selectable({ submitAttemptedAt: null }));
    AutoApplyTask.findOneAndUpdate.mockResolvedValue({ _id: 't1', status: 'Queued' });
    const res = mockRes();
    await resumeTask(req({ fieldOverrides: [{ label: ' Phone ', value: 123 }, { label: '', value: 'x' }], modeOverride: 'fully-auto' }), res);
    const update = AutoApplyTask.findOneAndUpdate.mock.calls[0][1];
    expect(update.status).toBe('Queued');
    expect(update.fieldOverrides).toEqual([{ label: 'Phone', value: '123' }]);
    expect(update.modeOverride).toBe('fully-auto');
    expect(update.submitAttemptedAt).toBeUndefined();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
  });

  test('refuses to re-queue a task that already clicked submit without confirmation', async () => {
    AutoApplyTask.findOne.mockReturnValue(selectable({ submitAttemptedAt: new Date() }));
    const res = mockRes();
    await resumeTask(req(), res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ requiresConfirmation: true }));
    expect(AutoApplyTask.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test('re-queues after explicit confirmation and clears the submit marker', async () => {
    AutoApplyTask.findOne.mockReturnValue(selectable({ submitAttemptedAt: new Date() }));
    AutoApplyTask.findOneAndUpdate.mockResolvedValue({ _id: 't1', status: 'Queued' });
    const res = mockRes();
    await resumeTask(req({ confirmResubmit: true }), res);
    const update = AutoApplyTask.findOneAndUpdate.mock.calls[0][1];
    expect(update.submitAttemptedAt).toBeNull();
    expect(update.status).toBe('Queued');
  });

  test('a truthy non-boolean confirmResubmit is not accepted', async () => {
    AutoApplyTask.findOne.mockReturnValue(selectable({ submitAttemptedAt: new Date() }));
    const res = mockRes();
    await resumeTask(req({ confirmResubmit: 'true' }), res);
    expect(res.status).toHaveBeenCalledWith(409);
  });
});
