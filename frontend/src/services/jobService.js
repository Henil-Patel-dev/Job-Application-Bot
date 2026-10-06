const API = import.meta.env.VITE_API_URL;

const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('authToken')}`,
  'Content-Type': 'application/json',
});

export const getJobs = async () => {
  const res = await fetch(`${API}/jobs`, { headers: authHeaders() });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to fetch jobs.');
  }
  return res.json();
};

export const getJobById = async (id) => {
  const res = await fetch(`${API}/jobs/${id}`, { headers: authHeaders() });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to fetch job.');
  }
  return res.json();
};

export const createJob = async (jobData) => {
  const res = await fetch(`${API}/jobs`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(jobData),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to create job.');
  }
  return res.json();
};
