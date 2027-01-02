import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FloppyDisk, Bell, Shield, EnvelopeSimple, CircleNotch, ShieldCheck } from "@phosphor-icons/react";
import { getMyProfile, updateMyProfile } from "../services/userService";
import { hubApi } from "../services/hubApi";

const tabs = ["Account", "Notifications", "Privacy"];

const defaultSettings = {
  notifications: { email: true, jobAlerts: true, applicationUpdates: true },
  privacy: { profileVisible: true, aiShare: true, activityStatus: false }
};

export default function Settings() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("Account");
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getMyProfile().then((data) => {
      setProfile({
        ...data,
        settings: data.settings || defaultSettings
      });
      setLoading(false);
    }).catch(err => {
      console.error(err);
      localStorage.removeItem("isLoggedIn");
      navigate("/login");
    });
  }, []);

  const updateProfileField = (field, value) => {
    setProfile(current => ({ ...current, [field]: value }));
  };

  const updateSetting = (category, field, value) => {
    setProfile(current => ({
      ...current,
      settings: {
        ...current.settings,
        [category]: {
          ...current.settings[category],
          [field]: value
        }
      }
    }));
  };

  const handleSaveProfile = async () => {
    try {
      setSaving(true);
      await updateMyProfile(profile);
      alert("Settings saved successfully!");
    } catch (err) {
      alert("Failed to save settings: " + err.message);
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Settings</h1>
        <p className="text-slate-500 mt-1">Manage your account settings and preferences.</p>
      </div>

      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto scrollbar-hide">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
              tab === t 
                ? "border-indigo-600 text-indigo-600" 
                : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200/60 shadow-sm rounded-xl p-6 md:p-8">
        {tab === "Account" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <h2 className="font-semibold text-lg text-slate-900 mb-6">Account Settings</h2>
            <div className="grid md:grid-cols-2 gap-x-8 gap-y-6">
              <div>
                <label className="text-sm font-medium text-slate-900 block mb-1.5">Full Name</label>
                <input
                  value={profile.name || ""}
                  onChange={(e) => updateProfileField("name", e.target.value)}
                  className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-shadow"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-900 block mb-1.5">Email Address</label>
                <input
                  type="email"
                  value={profile.email || ""}
                  disabled
                  className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none bg-slate-50 text-slate-500 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-900 block mb-1.5">Phone Number</label>
                <input
                  value={profile.phone || ""}
                  onChange={(e) => updateProfileField("phone", e.target.value)}
                  className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-shadow"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-900 block mb-1.5">Location</label>
                <input
                  value={profile.location || ""}
                  onChange={(e) => updateProfileField("location", e.target.value)}
                  className="w-full border border-slate-200/80 rounded-lg p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-shadow"
                />
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Your Data</p>
                <p className="text-xs text-slate-500">Export applications to CSV or clear saved apps, drafts, pins, and resume.</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <a
                  href={hubApi.exportCsvUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  Export CSV
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm("Delete all your applications, outreach drafts, pinned projects, saved/hidden jobs, and resume?")) return;
                    await hubApi.deleteAccountData();
                    alert("Your workspace data has been cleared.");
                  }}
                  className="px-4 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                >
                  Delete My Data
                </button>
              </div>
            </div>

            <div className="flex justify-end mt-8">
              <button
                onClick={handleSaveProfile}
                disabled={saving}
                className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium hover:bg-indigo-700 transition shadow-sm shadow-indigo-600/20 disabled:opacity-50"
              >
                {saving ? <CircleNotch size={18} className="animate-spin" /> : <FloppyDisk size={18} />}
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        )}

        {tab === "Notifications" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <h2 className="font-semibold text-lg text-slate-900 mb-6">Notifications</h2>
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden bg-white">
              <div className="p-5 flex items-start sm:items-center justify-between gap-5 hover:bg-slate-50 transition-colors">
                <div className="flex gap-4">
                  <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg shrink-0">
                    <EnvelopeSimple size={20} weight="fill" />
                  </div>
                  <div>
                    <h3 className="font-medium text-sm text-slate-900">Email Notifications</h3>
                    <p className="text-xs text-slate-500 mt-1">Receive important account updates directly to your inbox.</p>
                  </div>
                </div>
                <input 
                  type="checkbox" 
                  checked={profile.settings.notifications.email} 
                  onChange={(e) => updateSetting("notifications", "email", e.target.checked)} 
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 mt-1 sm:mt-0 shrink-0 cursor-pointer" 
                />
              </div>
              <div className="p-5 flex items-start sm:items-center justify-between gap-5 hover:bg-slate-50 transition-colors">
                <div className="flex gap-4">
                  <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg shrink-0">
                    <Bell size={20} weight="fill" />
                  </div>
                  <div>
                    <h3 className="font-medium text-sm text-slate-900">New Job Alerts</h3>
                    <p className="text-xs text-slate-500 mt-1">Get notified about new high-match job opportunities.</p>
                  </div>
                </div>
                <input 
                  type="checkbox" 
                  checked={profile.settings.notifications.jobAlerts} 
                  onChange={(e) => updateSetting("notifications", "jobAlerts", e.target.checked)} 
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 mt-1 sm:mt-0 shrink-0 cursor-pointer" 
                />
              </div>
              <div className="p-5 flex items-start sm:items-center justify-between gap-5 hover:bg-slate-50 transition-colors">
                <div className="flex gap-4">
                  <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg shrink-0">
                    <ShieldCheck size={20} weight="fill" />
                  </div>
                  <div>
                    <h3 className="font-medium text-sm text-slate-900">Application Updates</h3>
                    <p className="text-xs text-slate-500 mt-1">Receive alerts when your application status changes.</p>
                  </div>
                </div>
                <input 
                  type="checkbox" 
                  checked={profile.settings.notifications.applicationUpdates} 
                  onChange={(e) => updateSetting("notifications", "applicationUpdates", e.target.checked)} 
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 mt-1 sm:mt-0 shrink-0 cursor-pointer" 
                />
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Your Data</p>
                <p className="text-xs text-slate-500">Export applications to CSV or clear saved apps, drafts, pins, and resume.</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <a
                  href={hubApi.exportCsvUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  Export CSV
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm("Delete all your applications, outreach drafts, pinned projects, saved/hidden jobs, and resume?")) return;
                    await hubApi.deleteAccountData();
                    alert("Your workspace data has been cleared.");
                  }}
                  className="px-4 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                >
                  Delete My Data
                </button>
              </div>
            </div>

            <div className="flex justify-end mt-8">
              <button 
                onClick={handleSaveProfile} 
                disabled={saving} 
                className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium hover:bg-indigo-700 transition shadow-sm shadow-indigo-600/20 disabled:opacity-50"
              >
                {saving ? <CircleNotch size={18} className="animate-spin" /> : <FloppyDisk size={18} />}
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        )}

        {tab === "Privacy" && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <h2 className="font-semibold text-lg text-slate-900 mb-6">Privacy</h2>
            <div className="space-y-4">
              <label className="flex items-start gap-3 p-4 border border-slate-100 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={profile.settings.privacy.profileVisible} 
                  onChange={(e) => updateSetting("privacy", "profileVisible", e.target.checked)} 
                  className="w-4 h-4 mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 shrink-0" 
                />
                <div>
                  <p className="text-sm font-medium text-slate-900">Make my profile visible to recruiters</p>
                  <p className="text-xs text-slate-500 mt-1">Allow companies to find you based on your skills and experience.</p>
                </div>
              </label>
              <label className="flex items-start gap-3 p-4 border border-slate-100 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={profile.settings.privacy.aiShare} 
                  onChange={(e) => updateSetting("privacy", "aiShare", e.target.checked)} 
                  className="w-4 h-4 mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 shrink-0" 
                />
                <div>
                  <p className="text-sm font-medium text-slate-900">Allow AI to share my resume</p>
                  <p className="text-xs text-slate-500 mt-1">Let the matching engine automatically forward your details for 90%+ matches.</p>
                </div>
              </label>
              <label className="flex items-start gap-3 p-4 border border-slate-100 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={profile.settings.privacy.activityStatus} 
                  onChange={(e) => updateSetting("privacy", "activityStatus", e.target.checked)} 
                  className="w-4 h-4 mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 shrink-0" 
                />
                <div>
                  <p className="text-sm font-medium text-slate-900">Show my activity status</p>
                  <p className="text-xs text-slate-500 mt-1">Display when you were last active on the platform.</p>
                </div>
              </label>
            </div>
            
            <div className="mt-8 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Your Data</p>
                <p className="text-xs text-slate-500">Export applications to CSV or clear saved apps, drafts, pins, and resume.</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <a
                  href={hubApi.exportCsvUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  Export CSV
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm("Delete all your applications, outreach drafts, pinned projects, saved/hidden jobs, and resume?")) return;
                    await hubApi.deleteAccountData();
                    alert("Your workspace data has been cleared.");
                  }}
                  className="px-4 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                >
                  Delete My Data
                </button>
              </div>
            </div>

            <div className="flex justify-end mt-8">
              <button 
                onClick={handleSaveProfile} 
                disabled={saving} 
                className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium hover:bg-indigo-700 transition shadow-sm shadow-indigo-600/20 disabled:opacity-50"
              >
                {saving ? <CircleNotch size={18} className="animate-spin" /> : <FloppyDisk size={18} />}
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
