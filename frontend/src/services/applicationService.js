const API = import.meta.env.VITE_API_URL;

const authHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('authToken')}`,
  'Content-Type': 'application/json',
});

export const applyToJob = async (jobId) => {
  const res = await fetch(`${API}/applications`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ jobId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to apply.');
  }
  return res.json();
};

export const getMyApplications = async () => {
  const res = await fetch(`${API}/applications/me`, { headers: authHeaders() });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to fetch applications.');
  }
  return res.json();
};

export const getApplicationById = async (id) => {
  const res = await fetch(`${API}/applications/${id}`, { headers: authHeaders() });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to fetch application.');
  }
  return res.json();
};

export const generateCoverLetter = async (jobId, tone) => {
  const res = await fetch(`${API}/applications/cover-letter`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ jobId, tone }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to generate cover letter.');
  }
  return res.json();
};

export const runAutoApply = async () => {
  const res = await fetch(`${API}/applications/auto-apply`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to run auto apply.');
  }
  return res.json();
};

export const getAutoApplyQueue = async () => {
  const res = await fetch(`${API}/auto-apply/queue`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to fetch queue.');
  }
  return res.json();
};

export const enqueueAutoApplyTask = async (jobId) => {
  const res = await fetch(`${API}/auto-apply/task`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ jobId })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to enqueue task.');
  }
  return res.json();
};

export const getAutoApplyTasks = async () => {
  const res = await fetch(`${API}/auto-apply/tasks`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to fetch tasks.');
  }
  return res.json();
};


export const cancelAutoApplyTask = async (taskId) => {
  const res = await fetch(`${API}/auto-apply/task/${taskId}/cancel`, {
    method: 'PATCH',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to cancel task.');
  }
  return res.json();
};

export const resumeAutoApplyTask = async (taskId) => {
  const res = await fetch(`${API}/auto-apply/task/${taskId}/resume`, {
    method: 'PATCH',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to resume task.');
  }
  return res.json();
};

export const recordApplicationOutcome = async (id, status, outcomeNote) => {
  const res = await fetch(`${API}/applications/${id}/outcome`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ status, outcomeNote }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to record outcome.');
  }
  return res.json();
};

export const generateInterviewPrep = async (id) => {
  const res = await fetch(`${API}/applications/${id}/interview-prep`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to generate interview prep.');
  }
  return res.json();
};
