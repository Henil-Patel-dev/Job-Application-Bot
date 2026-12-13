import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FloppyDisk, CircleNotch } from "@phosphor-icons/react";
import { getMyProfile, updateMyProfile } from "../services/userService";

const defaultPreferences = {
  jobRole: "Full Stack Developer",
  locations: "Pune, Bangalore, Hyderabad",
  minSalary: 5,
  experienceLevel: "Fresher",
  minMatchScore: 75,
  jobTypes: { fullTime: true, remote: true, hybrid: false },
  other: { techOnly: false, startups: false, international: false }
};

export default function Preferences() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getMyProfile().then(data => {
      setProfile({
        ...data,
        preferences: data.preferences || defaultPreferences
      });
      setLoading(false);
    }).catch(err => {
      console.error(err);
      localStorage.removeItem("isLoggedIn");
      navigate("/login");
    });
  }, []);

  const updatePref = (field, value) => {
    setProfile(current => ({
      ...current,
      preferences: {
        ...current.preferences,
        [field]: value
      }
    }));
  };

  const updateNestedPref = (category, field, value) => {
    setProfile(current => ({
      ...current,
      preferences: {
        ...current.preferences,
        [category]: {
          ...current.preferences[category],
          [field]: value
        }
      }
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await updateMyProfile({ preferences: profile.preferences });
      alert("Preferences saved successfully!");
    } catch (err) {
      alert("Failed to save preferences: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center mt-24">
        <CircleNotch className="animate-spin text-indigo-600" size={40} />
      </div>
    );
  }

  if (!profile) return <div>Failed to load profile.</div>;

  const { preferences } = profile;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Job Preferences</h1>
        <p className="text-slate-500 mt-1">Tell us what you're looking for. This helps our AI find the best matches for you.</p>
      </div>

      <div className="bg-white border border-slate-200/60 shadow-sm rounded-xl p-6 md:p-8">
        <div className="grid md:grid-cols-2 gap-x-8 gap-y-6">
          <div>
            <label className="text-sm font-medium text-slate-900 block mb-1.5">Preferred Job Role</label>
            <input 
              className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-shadow placeholder:text-slate-400"
              value={preferences.jobRole}
              onChange={(e) => updatePref("jobRole", e.target.value)}
              placeholder="e.g. Full Stack Developer"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-900 block mb-1.5">Preferred Locations</label>
            <input 
              className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-shadow placeholder:text-slate-400"
              value={preferences.locations}
              onChange={(e) => updatePref("locations", e.target.value)}
              placeholder="e.g. Pune, Remote"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-900 block mb-1.5">Minimum Salary</label>
            <div className="flex items-center gap-2 border border-slate-200/80 rounded-lg px-3 focus-within:border-indigo-400 focus-within:ring-1 focus-within:ring-indigo-400 transition-shadow bg-white">
              <span className="text-slate-400 text-sm font-medium">₹</span>
              <input
                type="number"
                value={preferences.minSalary}
                onChange={(e) => updatePref("minSalary", Number(e.target.value))}
                className="w-full py-2.5 outline-none text-sm bg-transparent"
              />
              <span className="text-slate-400 text-sm font-medium whitespace-nowrap">LPA</span>
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-slate-900 block mb-1.5">Experience Level</label>
            <select 
              className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-shadow bg-white"
              value={preferences.experienceLevel}
              onChange={(e) => updatePref("experienceLevel", e.target.value)}
            >
              <option value="Fresher">Fresher</option>
              <option value="1-3 years">1-3 years</option>
              <option value="3-5 years">3-5 years</option>
              <option value="5+ years">5+ years</option>
            </select>
          </div>
        </div>
        
        <div className="h-px w-full bg-slate-100 my-8"></div>

        <div>
          <label className="text-sm font-medium text-slate-900 block mb-2">Minimum AI Match %</label>
          <div className="flex items-center gap-5 mt-1 bg-slate-50 p-4 rounded-lg border border-slate-100">
            <input
              type="range"
              min="0"
              max="100"
              value={preferences.minMatchScore}
              onChange={(e) => updatePref("minMatchScore", Number(e.target.value))}
              className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <span className="text-lg font-semibold text-indigo-600 tabular-nums w-16 text-right font-mono tracking-tight">{preferences.minMatchScore}%</span>
          </div>
        </div>

        <div className="h-px w-full bg-slate-100 my-8"></div>

        <div className="grid md:grid-cols-2 gap-x-8 gap-y-6">
          <div>
            <label className="text-sm font-medium text-slate-900 block mb-3">Job Type</label>
            <div className="flex flex-col gap-3">
              <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={preferences.jobTypes.fullTime} onChange={(e) => updateNestedPref("jobTypes", "fullTime", e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600" /> 
                <span className="font-medium">Full-time</span>
              </label>
              <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={preferences.jobTypes.remote} onChange={(e) => updateNestedPref("jobTypes", "remote", e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600" /> 
                <span className="font-medium">Remote</span>
              </label>
              <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={preferences.jobTypes.hybrid} onChange={(e) => updateNestedPref("jobTypes", "hybrid", e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600" /> 
                <span className="font-medium">Hybrid</span>
              </label>
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-slate-900 block mb-3">Other Preferences</label>
            <div className="flex flex-col gap-3">
              <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={preferences.other.techOnly} onChange={(e) => updateNestedPref("other", "techOnly", e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600" /> 
                <span className="font-medium">Only apply to tech companies</span>
              </label>
              <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={preferences.other.startups} onChange={(e) => updateNestedPref("other", "startups", e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600" /> 
                <span className="font-medium">Prefer startups</span>
              </label>
              <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={preferences.other.international} onChange={(e) => updateNestedPref("other", "international", e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600" /> 
                <span className="font-medium">Open to international opportunities</span>
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end mt-10 pt-6 border-t border-slate-100">
          <button 
            onClick={handleSave}
            disabled={saving}
            className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium hover:bg-indigo-700 transition shadow-sm shadow-indigo-600/20 disabled:opacity-50"
          >
            {saving ? <CircleNotch size={18} className="animate-spin" /> : <FloppyDisk size={18} />}
            {saving ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      </div>
    </div>
  );
}
