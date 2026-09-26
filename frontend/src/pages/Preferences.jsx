import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Save, Loader2 } from "lucide-react";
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
      localStorage.removeItem("authToken");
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
      <div className="flex justify-center mt-20">
        <Loader2 className="animate-spin text-blue-600" size={40} />
      </div>
    );
  }

  if (!profile) return <div>Failed to load profile.</div>;

  const { preferences } = profile;

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold">Job Preferences</h1>
      <p className="text-slate-500 mt-2">Tell us what you're looking for. This helps our AI find the best matches for you.</p>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-7 mt-7">
        <div className="grid md:grid-cols-2 gap-x-8 gap-y-6">
          <div>
            <label className="text-sm font-semibold text-slate-700">Preferred Job Role</label>
            <input 
              className="w-full border border-slate-200 rounded-xl px-4 py-3 mt-2 outline-none focus:border-blue-400"
              value={preferences.jobRole}
              onChange={(e) => updatePref("jobRole", e.target.value)}
              placeholder="e.g. Full Stack Developer"
            />
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700">Preferred Locations</label>
            <input 
              className="w-full border border-slate-200 rounded-xl px-4 py-3 mt-2 outline-none focus:border-blue-400"
              value={preferences.locations}
              onChange={(e) => updatePref("locations", e.target.value)}
              placeholder="e.g. Pune, Remote"
            />
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700">Minimum Salary</label>
            <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-4 mt-2 focus-within:border-blue-400">
              <span className="text-slate-400 text-sm">₹</span>
              <input
                type="number"
                value={preferences.minSalary}
                onChange={(e) => updatePref("minSalary", Number(e.target.value))}
                className="w-full py-3 outline-none"
              />
              <span className="text-slate-400 text-sm whitespace-nowrap">LPA</span>
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700">Experience Level</label>
            <select 
              className="w-full border border-slate-200 rounded-xl px-4 py-3 mt-2 outline-none focus:border-blue-400"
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

        <div className="mt-7">
          <label className="text-sm font-semibold text-slate-700">Minimum AI Match %</label>
          <div className="flex items-center gap-4 mt-3">
            <input
              type="range"
              min="0"
              max="100"
              value={preferences.minMatchScore}
              onChange={(e) => updatePref("minMatchScore", Number(e.target.value))}
              className="w-full accent-blue-600"
            />
            <span className="text-sm font-semibold text-blue-600 w-12 text-right">{preferences.minMatchScore}%</span>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-x-8 gap-y-6 mt-7">
          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-3">Job Type</label>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={preferences.jobTypes.fullTime} onChange={(e) => updateNestedPref("jobTypes", "fullTime", e.target.checked)} className="w-4 h-4 accent-blue-600" /> Full-time
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={preferences.jobTypes.remote} onChange={(e) => updateNestedPref("jobTypes", "remote", e.target.checked)} className="w-4 h-4 accent-blue-600" /> Remote
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={preferences.jobTypes.hybrid} onChange={(e) => updateNestedPref("jobTypes", "hybrid", e.target.checked)} className="w-4 h-4 accent-blue-600" /> Hybrid
              </label>
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-3">Other Preferences</label>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={preferences.other.techOnly} onChange={(e) => updateNestedPref("other", "techOnly", e.target.checked)} className="w-4 h-4 accent-blue-600" /> Only apply to tech companies
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={preferences.other.startups} onChange={(e) => updateNestedPref("other", "startups", e.target.checked)} className="w-4 h-4 accent-blue-600" /> Prefer startups
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={preferences.other.international} onChange={(e) => updateNestedPref("other", "international", e.target.checked)} className="w-4 h-4 accent-blue-600" /> Open to international opportunities
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end mt-8">
          <button 
            onClick={handleSave}
            disabled={saving}
            className="bg-blue-600 text-white px-6 py-3 rounded-xl flex items-center gap-2 font-medium hover:bg-blue-700 transition disabled:opacity-70"
          >
            <Save size={18} />
            {saving ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      </div>
    </div>
  );
}
