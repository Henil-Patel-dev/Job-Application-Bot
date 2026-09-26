export const uploadResume = async (file) => {
  const token = localStorage.getItem("authToken");
  const formData = new FormData();
  formData.append("resume", file);

  const res = await fetch(`${import.meta.env.VITE_API_URL}/resume`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Failed to upload resume.");
  }

  return res.json();
};

export const getMyResume = async () => {
  const token = localStorage.getItem("authToken");
  
  const res = await fetch(`${import.meta.env.VITE_API_URL}/resume/me`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Failed to fetch resume.");
  }

  return res.json();
};
