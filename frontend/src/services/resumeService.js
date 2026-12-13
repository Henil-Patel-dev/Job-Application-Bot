import { apiJson } from './apiClient';

export const uploadResume = (file) => {
  const formData = new FormData();
  formData.append('resume', file);
  return apiJson('/resume', { method: 'POST', body: formData }, 'Failed to upload resume.');
};

export const getMyResume = () => apiJson('/resume/me', {}, 'Failed to fetch resume.');
