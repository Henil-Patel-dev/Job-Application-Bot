jest.mock('../models/Job', () => ({}));
jest.mock('../models/User', () => ({}));
jest.mock('../models/Resume', () => ({ findOne: jest.fn() }));
jest.mock('../models/Application', () => ({ exists: jest.fn(), countDocuments: jest.fn() }));
jest.mock('../models/AutoApplyTask', () => ({
  find: jest.fn(), findOneAndUpdate: jest.fn(), findByIdAndUpdate: jest.fn(), countDocuments: jest.fn(),
}));
jest.mock('../utils/playwrightRunner', () => ({ runPlaywrightApply: jest.fn() }));

const Application = require('../models/Application');
const AutoApplyTask = require('../models/AutoApplyTask');
const { processPendingApplications, selectBatch } = require('../utils/orchestrator');

const task = (id, uid, extra = {}) => ({
  _id: id, job: { _id: `job-${id}` }, user: { _id: uid, autoApply: { mode: 'fully-auto', maxPerDay: 1 } }, ...extra,
});
const queryReturning = (tasks) => {
  const q = { sort: jest.fn(() => q), populate: jest.fn(() => q), limit: jest.fn().mockResolvedValue(tasks) };
  return q;
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  Application.exists.mockResolvedValue(null);
  Application.countDocuments.mockResolvedValue(0);
  AutoApplyTask.countDocuments.mockResolvedValue(0);
});

test('one user with a long queue does not crowd out another', () => {
  const tasks = [...Array(30)].map((_, i) => task(`a${i}`, 'A')).concat(task('b1', 'B'));
  const ids = selectBatch(tasks, 5).map((t) => t._id);
  expect(ids).toContain('b1');
  expect(ids).toHaveLength(5);
});

test('a task over the daily cap is pushed to the next day instead of being refetched', async () => {
  const q = queryReturning([task('t1', 'A')]);
  AutoApplyTask.find.mockReturnValue(q);
  Application.countDocuments.mockResolvedValue(1);
  await processPendingApplications();
  const [filter, update] = AutoApplyTask.findOneAndUpdate.mock.calls[0];
  expect(filter).toMatchObject({ _id: 't1', status: 'Queued' });
  expect(update.$set.deferredUntil.getTime()).toBeGreaterThan(Date.now());
  expect(JSON.stringify(AutoApplyTask.find.mock.calls[0][0])).toContain('deferredUntil');
  expect(q.sort).toHaveBeenCalledWith({ createdAt: 1 });
});

test('unconfirmed submit attempts count toward the daily cap', async () => {
  AutoApplyTask.find.mockReturnValue(queryReturning([task('t1', 'A')]));
  AutoApplyTask.countDocuments.mockResolvedValue(1);
  await processPendingApplications();
  expect(AutoApplyTask.findOneAndUpdate.mock.calls[0][1].$set.deferredUntil).toBeDefined();
});

test('a task whose job was deleted is closed, not left clogging the queue', async () => {
  AutoApplyTask.find.mockReturnValue(queryReturning([task('t1', 'A', { job: null })]));
  await processPendingApplications();
  expect(AutoApplyTask.findByIdAndUpdate.mock.calls[0][1].$set.status).toBe('Failed');
});

test("another user's private job is never applied to", async () => {
  AutoApplyTask.find.mockReturnValue(queryReturning([task('t1', 'A', { job: { _id: 'j', createdBy: 'B' } })]));
  await processPendingApplications();
  expect(AutoApplyTask.findByIdAndUpdate.mock.calls[0][1].$set.status).toBe('Failed');
});
