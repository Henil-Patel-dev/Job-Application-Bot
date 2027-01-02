import { apiJson } from './apiClient';

function toQuery(params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const qs = new URLSearchParams(entries).toString();
  return qs ? `?${qs}` : '';
}

export const hubApi = {
  companies: (params = {}) =>
    apiJson(`/companies${toQuery(params)}`, {}, 'Failed to load companies.'),
  trackCompany: (id) =>
    apiJson(`/companies/${id}/track`, { method: 'POST' }, 'Failed to track company.'),
  outreach: (params = {}) =>
    apiJson(`/outreach${toQuery(params)}`, {}, 'Failed to load outreach drafts.'),
  draftOutreach: (body) =>
    apiJson('/outreach/draft', { method: 'POST', body: JSON.stringify(body) }, 'Failed to draft outreach.'),
  updateOutreach: (id, body) =>
    apiJson(`/outreach/${id}`, { method: 'PATCH', body: JSON.stringify(body) }, 'Failed to update draft.'),
  sendOutreachSmtp: (id) =>
    apiJson(`/outreach/${id}/send`, { method: 'POST' }, 'SMTP send failed.'),
  smtpStatus: () =>
    apiJson('/smtp/status', {}, 'Failed to load SMTP status.'),
  resetSmtp: () =>
    apiJson('/smtp/reset', { method: 'POST' }, 'Failed to reset SMTP breaker.'),
  projects: (params = {}) =>
    apiJson(`/projects${toQuery(params)}`, {}, 'Failed to load projects.'),
  pinProject: (body) =>
    apiJson('/projects/pin', { method: 'POST', body: JSON.stringify(body) }),
  saveJob: (id) =>
    apiJson(`/jobs/${id}/save`, { method: 'POST' }, 'Failed to save job.'),
  hideJob: (id) =>
    apiJson(`/jobs/${id}/hide`, { method: 'POST' }, 'Failed to hide job.'),
  toggleCompanyList: (companyName, list) =>
    apiJson('/companies/list', { method: 'POST', body: JSON.stringify({ companyName, list }) }, 'Failed to update company list.'),
  exportCsvUrl: () => `${import.meta.env.VITE_API_URL}/export.csv`,
  deleteAccountData: () =>
    apiJson('/account-data', { method: 'DELETE' }, 'Failed to delete account data.'),
  vaultQa: () => apiJson('/vault/qa', {}, 'Failed to load Q&A rules.'),
  saveVaultQa: (body) =>
    apiJson('/vault/qa', { method: 'POST', body: JSON.stringify(body) }, 'Failed to save Q&A rule.'),
  deleteVaultQa: (id) =>
    apiJson(`/vault/qa/${id}`, { method: 'DELETE' }, 'Failed to delete Q&A rule.'),
  gmailStatus: () => apiJson('/gmail/status', {}, 'Failed to check Gmail status.'),
  gmailSync: () => apiJson('/gmail/sync', { method: 'POST' }, 'Gmail sync failed.'),
};
