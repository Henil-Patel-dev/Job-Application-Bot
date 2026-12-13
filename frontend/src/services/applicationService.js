import { apiJson } from './apiClient';

export const applyToJob = (jobId) =>
  apiJson('/applications', { method: 'POST', body: JSON.stringify({ jobId }) }, 'Failed to apply.');

export const getMyApplications = () =>
  apiJson('/applications/me', {}, 'Failed to fetch applications.');

export const getApplicationById = (id) =>
  apiJson(`/applications/${id}`, {}, 'Failed to fetch application.');

export const generateCoverLetter = (jobIdOrPayload, tone) => {
  const payload = typeof jobIdOrPayload === 'object' && jobIdOrPayload !== null
    ? jobIdOrPayload
    : { jobId: jobIdOrPayload, tone };
  return apiJson('/applications/cover-letter', { method: 'POST', body: JSON.stringify(payload) }, 'Failed to generate cover letter.');
};

export const runAutoApply = () =>
  apiJson('/applications/auto-apply', { method: 'POST' }, 'Failed to run auto apply.');

export const getAutoApplyQueue = () =>
  apiJson('/auto-apply/queue', { method: 'POST' }, 'Failed to fetch queue.');

export const enqueueAutoApplyTask = (jobId) =>
  apiJson('/auto-apply/task', { method: 'POST', body: JSON.stringify({ jobId }) }, 'Failed to enqueue task.');

export const getAutoApplyTasks = () =>
  apiJson('/auto-apply/tasks', {}, 'Failed to fetch tasks.');

export const cancelAutoApplyTask = (taskId) =>
  apiJson(`/auto-apply/task/${taskId}/cancel`, { method: 'PATCH' }, 'Failed to cancel task.');

export const resumeAutoApplyTask = (taskId, payload = {}) =>
  apiJson(`/auto-apply/task/${taskId}/resume`, { method: 'PATCH', body: JSON.stringify(payload) }, 'Failed to resume task.');

export const recordApplicationOutcome = (id, status, outcomeNote) =>
  apiJson(`/applications/${id}/outcome`, { method: 'PATCH', body: JSON.stringify({ status, outcomeNote }) }, 'Failed to record outcome.');

export const generateInterviewPrep = (id) =>
  apiJson(`/applications/${id}/interview-prep`, { method: 'POST' }, 'Failed to generate interview prep.');
