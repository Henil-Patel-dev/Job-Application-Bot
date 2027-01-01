jest.mock('../models/AutoApplyTask', () => ({ updateMany: jest.fn() }));
const AutoApplyTask = require('../models/AutoApplyTask');
const { sweepStaleTasks } = require('../utils/staleTaskSweeper');

beforeEach(() => {
  jest.clearAllMocks();
  AutoApplyTask.updateMany.mockResolvedValue({ modifiedCount: 0 });
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

test('stale tasks that already clicked submit go to a human, never back to the queue', async () => {
  await sweepStaleTasks();
  const [needsHumanFilter, needsHumanUpdate] = AutoApplyTask.updateMany.mock.calls[0];
  expect(needsHumanFilter).toMatchObject({ status: 'Applying', submitAttemptedAt: { $ne: null } });
  expect(needsHumanUpdate.$set.status).toBe('User Action Required');
});

test('only stale tasks that never clicked submit are re-queued', async () => {
  await sweepStaleTasks();
  const [requeueFilter, requeueUpdate] = AutoApplyTask.updateMany.mock.calls[2];
  expect(requeueFilter).toMatchObject({ status: 'Applying', submitAttemptedAt: null });
  expect(requeueUpdate.$set.status).toBe('Queued');
});

test('stale cancelled tasks are closed rather than stranded in the queue', async () => {
  await sweepStaleTasks();
  const [filter, update] = AutoApplyTask.updateMany.mock.calls[1];
  expect(filter).toMatchObject({ status: 'Applying', isCancelled: true });
  expect(update.$set.status).toBe('Failed');
});

test('the staleness cutoff is 30 minutes', async () => {
  const before = Date.now();
  await sweepStaleTasks();
  const cutoff = AutoApplyTask.updateMany.mock.calls[0][0].updatedAt.$lt.getTime();
  expect(before - cutoff).toBeGreaterThanOrEqual(30 * 60 * 1000 - 50);
  expect(before - cutoff).toBeLessThan(30 * 60 * 1000 + 5000);
});
