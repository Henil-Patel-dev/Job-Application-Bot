import { useState, useEffect } from "react";
import { Pencil, Save, Mail, Phone, MapPin } from "lucide-react";
import { getMyProfile, updateMyProfile } from "../services/userService";
import { getMyResume } from "../services/resumeService";

export default function Profile() {
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState({
    name: "", email: "", phone: "", location: "", headline: "", about: ""
  });
  const [skills, setSkills] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyProfile()
      .then((user) => {
        setProfile({
          name:     user.name     || "",
          email:    user.email    || "",
          phone:    user.phone    || "",
          location: user.location || "",
          headline: user.headline || "",
          about:    user.about    || "",
        });
      })
      .catch((err) => setError(err.message));

    getMyResume()
      .then((resume) => {
        if (resume && resume.skills) setSkills(resume.skills);
      })
      .catch(() => {}); // resume may not exist yet — silent fail
  }, []);

  const update = (field, value) => setProfile((p) => ({ ...p, [field]: value }));

  const handleProfileAction = async () => {
    if (!editing) {
      setEditing(true);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const updated = await updateMyProfile({
        name:     profile.name,
        phone:    profile.phone,
        location: profile.location,
        headline: profile.headline,
        about:    profile.about,
      });
      setProfile((p) => ({ ...p, ...updated }));
      if (updated.name) localStorage.setItem("userName", updated.name);
      setEditing(false);
    } catch (err) {
      setError(err.message || "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  const initials = profile.name
    ? profile.name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()
    : "?";

  return (
    <div className="max-w-4xl mx-auto">

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">My Profile</h1>
          <p className="text-slate-500 mt-2">Manage your personal and professional details.</p>
        </div>

        <button
          onClick={handleProfileAction}
          disabled={saving}
          className="bg-blue-600 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 font-medium hover:bg-blue-700 transition shrink-0 disabled:opacity-50"
        >
          {editing ? <Save size={17} /> : <Pencil size={17} />}
          {saving ? "Saving..." : editing ? "Save Profile" : "Edit Profile"}
        </button>
      </div>

      {error && <p className="text-sm text-red-500 mt-3">{error}</p>}

      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-7 mt-7">

        <div className="flex items-center gap-5">
          <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xl font-bold shrink-0">
            {initials}
          </div>

          <div>
            <h2 className="text-lg font-bold">{profile.name}</h2>
            <p className="text-sm text-slate-500 flex items-center gap-1.5 mt-1"><Mail size={14} />{profile.email}</p>
            {profile.phone && <p className="text-sm text-slate-500 flex items-center gap-1.5 mt-1"><Phone size={14} />{profile.phone}</p>}
            {profile.location && <p className="text-sm text-slate-500 flex items-center gap-1.5 mt-1"><MapPin size={14} />{profile.location}</p>}
          </div>
        </div>

        <hr className="my-6 border-slate-100" />

        <div>
          <label className="text-sm font-semibold text-slate-700">Phone</label>
          <input
            value={profile.phone}
            onChange={(e) => update("phone", e.target.value)}
            disabled={!editing}
            placeholder="Your phone number"
            className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-blue-400 disabled:bg-slate-50 disabled:text-slate-500"
          />
        </div>

        <div className="mt-5">
          <label className="text-sm font-semibold text-slate-700">Location</label>
          <input
            value={profile.location}
            onChange={(e) => update("location", e.target.value)}
            disabled={!editing}
            placeholder="City, Country"
            className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-blue-400 disabled:bg-slate-50 disabled:text-slate-500"
          />
        </div>

        <div className="mt-5">
          <label className="text-sm font-semibold text-slate-700">Professional Headline</label>
          <input
            value={profile.headline}
            onChange={(e) => update("headline", e.target.value)}
            disabled={!editing}
            placeholder="e.g. Full Stack Developer | React | Node.js"
            className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-blue-400 disabled:bg-slate-50 disabled:text-slate-500"
          />
        </div>

        <div className="mt-5">
          <label className="text-sm font-semibold text-slate-700">About Me</label>
          <textarea
            rows="4"
            disabled={!editing}
            value={profile.about}
            onChange={(e) => update("about", e.target.value)}
            placeholder="Write a short bio..."
            className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none resize-none focus:border-blue-400 disabled:bg-slate-50 disabled:text-slate-500"
          />
        </div>

        <div className="mt-5">
          <label className="text-sm font-semibold text-slate-700 block mb-2">Skills (from resume)</label>
          {skills.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span key={skill} className="text-xs font-medium bg-slate-100 text-slate-700 px-3 py-1.5 rounded-full">
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">Upload a resume to auto-detect your skills.</p>
          )}
        </div>

      </div>

    </div>
  );
}
