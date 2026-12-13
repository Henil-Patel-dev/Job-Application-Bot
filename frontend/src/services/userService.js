import { apiJson } from './apiClient';

export const getMyProfile = () => apiJson('/auth/me', {}, 'Failed to fetch profile.');

export const updateMyProfile = (data) =>
  apiJson('/auth/me', { method: 'PATCH', body: JSON.stringify(data) }, 'Failed to update profile.');

export const saveLinkedinCookie = (cookie) =>
  apiJson('/auth/connections/linkedin', { method: 'POST', body: JSON.stringify({ cookie }) }, 'Failed to save LinkedIn session.');

export const disconnectLinkedin = () =>
  apiJson('/auth/connections/linkedin', { method: 'DELETE' }, 'Failed to disconnect LinkedIn.');

export const logout = () =>
  apiJson('/auth/logout', { method: 'POST' }, 'Failed to log out.');
