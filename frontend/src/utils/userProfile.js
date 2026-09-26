const defaultProfile = {
  name: "John Doe",
  email: "john@example.com",
  phone: "+91 98765 43210",
  location: "Pune, India",
  headline: "Full Stack Developer | React | Node.js | MongoDB",
  about:
    "Passionate Full Stack Developer with 2+ years of experience in building scalable web applications. Skilled in React, Node.js, MongoDB and modern web technologies. Eager to learn and work on challenging projects.",
};

export function getUserProfile() {
  try {
    return {
      ...defaultProfile,
      ...JSON.parse(localStorage.getItem("userProfile") || "{}"),
      email: localStorage.getItem("userEmail") || defaultProfile.email,
    };
  } catch {
    return defaultProfile;
  }
}

export function saveUserProfile(profile) {
  localStorage.setItem("userProfile", JSON.stringify(profile));
  localStorage.setItem("userEmail", profile.email);
}