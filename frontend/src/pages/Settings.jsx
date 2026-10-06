import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Save, Bell, Shield, Mail, Loader2, FileText, Upload, Plus } from "lucide-react";
import { getMyProfile, updateMyProfile } from "../services/userService";
import { getDocuments, uploadDocument } from "../services/documentService";

const tabs = ["Account", "Notifications", "Privacy", "Security", "Documents"];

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
  const [documents, setDocuments] = useState([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [newDocFile, setNewDocFile] = useState(null);
  const [newDocName, setNewDocName] = useState("");
  const [newDocType, setNewDocType] = useState("transcript");

  useEffect(() => {
    Promise.all([getMyProfile(), getDocuments().catch(() => [])]).then(([data, docs]) => {
      setProfile({
        ...data,
        settings: data.settings || defaultSettings
      });
      setDocuments(docs);
      setLoading(false);
    }).catch(err => {
      console.error(err);
      localStorage.removeItem("authToken");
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

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!newDocFile || !newDocName) return;
    try {
      setUploadingDoc(true);
      const doc = await uploadDocument(newDocFile, newDocName, newDocType);
      setDocuments([doc, ...documents]);
      setNewDocFile(null);
      setNewDocName("");
      alert("Document uploaded successfully!");
    } catch (err) {
      alert("Upload failed: " + err.message);
    } finally {
      setUploadingDoc(false);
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

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold">Settings</h1>
      <p className="text-slate-500 mt-2">Manage your account settings and preferences.</p>

      <div className="flex gap-2 mt-6 border-b border-slate-200 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition ${
              tab === t ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-7 mt-6">
        {tab === "Account" && (
          <>
            <h2 className="font-bold text-lg mb-5">Account Settings</h2>
            <div className="grid md:grid-cols-2 gap-5">
              <div>
                <label className="text-sm font-medium text-slate-700">Full Name</label>
                <input
                  value={profile.name || ""}
                  onChange={(e) => updateProfileField("name", e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-blue-400"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Email Address</label>
                <input
                  type="email"
                  value={profile.email || ""}
                  disabled
                  className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none bg-slate-50 text-slate-500"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Phone Number</label>
                <input
                  value={profile.phone || ""}
                  onChange={(e) => updateProfileField("phone", e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-blue-400"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Location</label>
                <input
                  value={profile.location || ""}
                  onChange={(e) => updateProfileField("location", e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-blue-400"
                />
              </div>
            </div>
            <button
              onClick={handleSaveProfile}
              disabled={saving}
              className="mt-7 bg-blue-600 text-white px-6 py-3 rounded-xl flex items-center gap-2 font-medium hover:bg-blue-700 transition disabled:opacity-70"
            >
              <Save size={18} />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </>
        )}

        {tab === "Notifications" && (
          <>
            <h2 className="font-bold text-lg mb-5">Notifications</h2>
            <div className="divide-y divide-slate-100">
              <div className="py-4 flex items-center justify-between gap-5">
                <div className="flex gap-3">
                  <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl h-fit"><Mail size={18} /></div>
                  <div>
                    <h3 className="font-medium text-sm">Email Notifications</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Receive important account updates.</p>
                  </div>
                </div>
                <input type="checkbox" checked={profile.settings.notifications.email} onChange={(e) => updateSetting("notifications", "email", e.target.checked)} className="w-5 h-5 accent-blue-600 shrink-0" />
              </div>
              <div className="py-4 flex items-center justify-between gap-5">
                <div className="flex gap-3">
                  <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl h-fit"><Bell size={18} /></div>
                  <div>
                    <h3 className="font-medium text-sm">New Job Alerts</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Get notified about new matching jobs.</p>
                  </div>
                </div>
                <input type="checkbox" checked={profile.settings.notifications.jobAlerts} onChange={(e) => updateSetting("notifications", "jobAlerts", e.target.checked)} className="w-5 h-5 accent-blue-600 shrink-0" />
              </div>
              <div className="py-4 flex items-center justify-between gap-5">
                <div className="flex gap-3">
                  <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl h-fit"><Shield size={18} /></div>
                  <div>
                    <h3 className="font-medium text-sm">Application Updates</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Receive updates when application status changes.</p>
                  </div>
                </div>
                <input type="checkbox" checked={profile.settings.notifications.applicationUpdates} onChange={(e) => updateSetting("notifications", "applicationUpdates", e.target.checked)} className="w-5 h-5 accent-blue-600 shrink-0" />
              </div>
            </div>
            <button onClick={handleSaveProfile} disabled={saving} className="mt-6 bg-blue-600 text-white px-6 py-3 rounded-xl flex items-center gap-2 font-medium hover:bg-blue-700 transition disabled:opacity-70">
              <Save size={18} />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </>
        )}

        {tab === "Privacy" && (
          <>
            <h2 className="font-bold text-lg mb-5">Privacy</h2>
            <div className="space-y-3">
              <label className="flex items-center gap-3 text-sm text-slate-600">
                <input type="checkbox" checked={profile.settings.privacy.profileVisible} onChange={(e) => updateSetting("privacy", "profileVisible", e.target.checked)} className="w-4 h-4 accent-blue-600" />
                Make my profile visible to recruiters
              </label>
              <label className="flex items-center gap-3 text-sm text-slate-600">
                <input type="checkbox" checked={profile.settings.privacy.aiShare} onChange={(e) => updateSetting("privacy", "aiShare", e.target.checked)} className="w-4 h-4 accent-blue-600" />
                Allow AI to share my resume with matched companies
              </label>
              <label className="flex items-center gap-3 text-sm text-slate-600">
                <input type="checkbox" checked={profile.settings.privacy.activityStatus} onChange={(e) => updateSetting("privacy", "activityStatus", e.target.checked)} className="w-4 h-4 accent-blue-600" />
                Show my activity status
              </label>
            </div>
            <button onClick={handleSaveProfile} disabled={saving} className="mt-6 bg-blue-600 text-white px-6 py-3 rounded-xl flex items-center gap-2 font-medium hover:bg-blue-700 transition disabled:opacity-70">
              <Save size={18} />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </>
        )}

        {tab === "Security" && (
          <>
            <h2 className="font-bold text-lg mb-5">Security (Coming Soon)</h2>
            <p className="text-sm text-slate-500 mb-6">Password updates are not supported in the MVP demo.</p>
            <div className="space-y-5 max-w-md opacity-50 pointer-events-none">
              <div>
                <label className="text-sm font-medium text-slate-700">Current Password</label>
                <input type="password" placeholder="••••••••" className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-blue-400" />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">New Password</label>
                <input type="password" placeholder="••••••••" className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-blue-400" />
              </div>
            </div>
            <button disabled className="mt-7 bg-slate-300 text-white px-6 py-3 rounded-xl flex items-center gap-2 font-medium">
              <Save size={18} /> Update Password
            </button>
          </>
        )}

        {tab === "Documents" && (
          <>
            <h2 className="font-bold text-lg mb-5">Document Vault</h2>
            <p className="text-sm text-slate-500 mb-6">Upload transcripts, cover letters, portfolios, and other documents. The AI will use these to answer specific questions on job applications.</p>
            
            <div className="grid md:grid-cols-2 gap-8">
              <div>
                <h3 className="font-semibold text-md mb-4">Upload New Document</h3>
                <form onSubmit={handleUploadDocument} className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700">Document Name</label>
                    <input required value={newDocName} onChange={e => setNewDocName(e.target.value)} placeholder="e.g. Undergrad Transcript" className="w-full border border-slate-200 rounded-xl p-3 mt-1 outline-none focus:border-blue-400" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700">Document Type</label>
                    <select value={newDocType} onChange={e => setNewDocType(e.target.value)} className="w-full border border-slate-200 rounded-xl p-3 mt-1 outline-none focus:border-blue-400 bg-white">
                      <option value="transcript">Transcript</option>
                      <option value="cover_letter">Cover Letter</option>
                      <option value="portfolio">Portfolio</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700">PDF File</label>
                    <input required type="file" accept="application/pdf" onChange={e => setNewDocFile(e.target.files[0])} className="w-full border border-slate-200 rounded-xl p-2 mt-1 outline-none focus:border-blue-400 text-sm" />
                  </div>
                  <button type="submit" disabled={uploadingDoc || !newDocFile || !newDocName} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 font-medium hover:bg-blue-700 transition disabled:opacity-70 w-full justify-center">
                    {uploadingDoc ? <Loader2 className="animate-spin" size={18} /> : <Upload size={18} />}
                    {uploadingDoc ? "Uploading..." : "Upload Document"}
                  </button>
                </form>
              </div>
              
              <div>
                <h3 className="font-semibold text-md mb-4">Your Documents</h3>
                {documents.length === 0 ? (
                  <div className="text-center p-8 border border-dashed border-slate-300 rounded-2xl text-slate-500 text-sm">
                    No documents in your vault yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {documents.map(doc => (
                      <div key={doc._id} className="flex items-center justify-between p-4 border border-slate-200 rounded-xl">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                            <FileText size={18} />
                          </div>
                          <div>
                            <p className="font-medium text-sm text-slate-800">{doc.name}</p>
                            <p className="text-xs text-slate-500 capitalize">{doc.type.replace('_', ' ')} • {new Date(doc.uploadedAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline text-sm font-medium">
                          View
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
