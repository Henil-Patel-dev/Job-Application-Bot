import { useState, useEffect } from "react";
import { PencilSimple, FloppyDisk, EnvelopeSimple, Phone, MapPin } from "@phosphor-icons/react";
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
    <div className="max-w-4xl mx-auto space-y-6">

      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Profile</h1>
          <p className="text-slate-500 mt-1">Manage your personal and professional details.</p>
        </div>

        <button
          onClick={handleProfileAction}
          disabled={saving}
          className="bg-indigo-600 text-white px-5 py-2 rounded-lg flex items-center gap-2 text-sm font-medium hover:bg-indigo-700 transition shadow-sm shadow-indigo-600/20 disabled:opacity-50"
        >
          {editing ? <FloppyDisk size={18} /> : <PencilSimple size={18} />}
          {saving ? "Saving..." : editing ? "Save Profile" : "Edit Profile"}
        </button>
      </div>

      {error && <p className="text-sm text-red-500 mt-3">{error}</p>}

      <div className="bg-white border border-slate-200/60 shadow-sm rounded-xl p-6 md:p-8">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 bg-indigo-50/50 text-indigo-600 rounded-full flex items-center justify-center text-xl font-semibold shrink-0 ring-1 ring-inset ring-indigo-100">
            {initials}
          </div>

          <div>
            <h2 className="text-xl font-semibold text-slate-900">{profile.name}</h2>
            <div className="mt-2 space-y-1">
              <p className="text-sm text-slate-500 flex items-center gap-2"><EnvelopeSimple size={16} />{profile.email}</p>
              {profile.phone && <p className="text-sm text-slate-500 flex items-center gap-2"><Phone size={16} />{profile.phone}</p>}
              {profile.location && <p className="text-sm text-slate-500 flex items-center gap-2"><MapPin size={16} />{profile.location}</p>}
            </div>
          </div>
        </div>

        <div className="h-px w-full bg-slate-100 my-8"></div>

        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <label className="text-sm font-medium text-slate-900 block mb-1.5">Phone</label>
            <input
              value={profile.phone}
              onChange={(e) => update("phone", e.target.value)}
              disabled={!editing}
              placeholder="Your phone number"
              className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 disabled:bg-slate-50/50 disabled:text-slate-500 transition-shadow"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-900 block mb-1.5">Location</label>
            <input
              value={profile.location}
              onChange={(e) => update("location", e.target.value)}
              disabled={!editing}
              placeholder="City, Country"
              className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 disabled:bg-slate-50/50 disabled:text-slate-500 transition-shadow"
            />
          </div>
          
          <div className="md:col-span-2">
            <label className="text-sm font-medium text-slate-900 block mb-1.5">Professional Headline</label>
            <input
              value={profile.headline}
              onChange={(e) => update("headline", e.target.value)}
              disabled={!editing}
              placeholder="e.g. Full Stack Developer | React | Node.js"
              className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 disabled:bg-slate-50/50 disabled:text-slate-500 transition-shadow"
            />
          </div>

          <div className="md:col-span-2">
            <label className="text-sm font-medium text-slate-900 block mb-1.5">About Me</label>
            <textarea
              rows="4"
              disabled={!editing}
              value={profile.about}
              onChange={(e) => update("about", e.target.value)}
              placeholder="Write a short bio..."
              className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none resize-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 disabled:bg-slate-50/50 disabled:text-slate-500 transition-shadow"
            />
          </div>

          <div className="md:col-span-2 pt-2">
            <label className="text-sm font-medium text-slate-900 block mb-2.5">Skills (from resume)</label>
            {skills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <span key={skill} className="text-[13px] font-medium bg-slate-50 text-slate-700 px-3 py-1 rounded-md ring-1 ring-inset ring-slate-200/60">
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-100">Upload a resume to auto-detect your skills.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
