import { apiJson } from './apiClient';

export const getJobs = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.location) qs.set('location', params.location);
  if (params.strict) qs.set('strict', 'true');
  if (params.saved) qs.set('saved', 'true');
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiJson(`/jobs${suffix}`, {}, 'Failed to fetch jobs.');
};

export const getJobById = (id) => apiJson(`/jobs/${id}`, {}, 'Failed to fetch job.');

export const createJob = (jobData) =>
  apiJson('/jobs', { method: 'POST', body: JSON.stringify(jobData) }, 'Failed to create job.');
