import { apiJson } from './apiClient';

export const getDocuments = () => apiJson('/documents', {}, 'Failed to fetch documents');

export const uploadDocument = (file, name, type) => {
  const formData = new FormData();
  formData.append('document', file);
  formData.append('name', name);
  formData.append('type', type);
  return apiJson('/documents', { method: 'POST', body: formData }, 'Failed to upload document');
};
