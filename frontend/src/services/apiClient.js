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
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || fallbackError);
  }
  return res.json();
}
