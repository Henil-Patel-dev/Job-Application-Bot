export const API_URL = import.meta.env.VITE_API_URL;

export async function apiJson(path, options = {}, fallbackError = 'Request failed.') {
  const isForm = options.body instanceof FormData;
  const headers = isForm
    ? (options.headers || {})
    : { 'Content-Type': 'application/json', ...(options.headers || {}) };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const error = new Error(body.message || fallbackError);
    error.status = res.status;
    error.data = body;
    throw error;
  }
  return res.json();
}
