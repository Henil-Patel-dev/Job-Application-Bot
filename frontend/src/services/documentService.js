const API_URL = `${import.meta.env.VITE_API_URL}/documents`;

const getHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem('authToken')}`
});

export const getDocuments = async () => {
  const res = await fetch(API_URL, {
    headers: getHeaders(),
  });
  if (!res.ok) {
    throw new Error('Failed to fetch documents');
  }
  return res.json();
};

export const uploadDocument = async (file, name, type) => {
  const formData = new FormData();
  formData.append('document', file);
  formData.append('name', name);
  formData.append('type', type);

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${localStorage.getItem('authToken')}`
    },
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || 'Failed to upload document');
  }
  return res.json();
};
