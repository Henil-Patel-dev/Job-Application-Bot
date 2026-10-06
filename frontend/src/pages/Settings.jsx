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

  const [showProxyModal, setShowProxyModal] = useState(false);
  const [proxyStatus, setProxyStatus] = useState("");
  const [ws, setWs] = useState(null);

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

  const startProxyLogin = () => {
    setShowProxyModal(true);
    setProxyStatus("Connecting to headless browser...");
    const socket = new WebSocket('ws://localhost:4000');
    
    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'status') {
        setProxyStatus(data.message);
      } else if (data.type === 'success') {
        setProxyStatus("Successfully logged in! Session cookies saved.");
        setTimeout(() => {
          setShowProxyModal(false);
          socket.close();
        }, 2000);
      }
    };
    
    socket.onopen = () => {
      socket.send(JSON.stringify({ action: 'start_login', platform: 'linkedin' }));
    };
    
    setWs(socket);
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

            <div className="mt-10 pt-6 border-t border-slate-200">
              <h3 className="font-bold text-lg mb-2">Connected Accounts</h3>
              <p className="text-sm text-slate-500 mb-4">Connect your accounts via secure proxy to allow AI Auto Apply without triggering CAPTCHAs.</p>
              <div className="flex items-center justify-between p-4 border border-slate-200 rounded-xl max-w-md">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 text-blue-700 rounded-lg flex items-center justify-center font-bold text-xl">in</div>
                  <div>
                    <p className="font-medium text-slate-800">LinkedIn</p>
                    <p className="text-xs text-slate-500">Not connected</p>
                  </div>
                </div>
                <button onClick={startProxyLogin} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg transition">
                  Connect
                </button>
              </div>
            </div>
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
      {showProxyModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">LinkedIn Proxy Login</h2>
              <button onClick={() => { ws?.close(); setShowProxyModal(false); }} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>
            
            <div className="aspect-video bg-slate-900 rounded-xl border border-slate-800 flex flex-col items-center justify-center text-slate-400 mb-4 overflow-hidden relative">
              <Loader2 className="animate-spin mb-4 text-blue-500" size={40} />
              <p className="font-mono text-sm">{proxyStatus}</p>
              <div className="absolute bottom-4 left-0 right-0 text-center">
                <span className="text-xs bg-black/50 px-3 py-1 rounded-full">Remote Browser Session • Waiting for interaction</span>
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
              <h4 className="font-medium text-blue-800 text-sm flex items-center gap-2 mb-1">
                <Shield size={16} /> Secure Proxy Authentication
              </h4>
              <p className="text-xs text-blue-600">
                You are interacting with a remote headless browser. Your credentials are used natively to establish a session, which is then encrypted and stored to bypass CAPTCHAs during auto-apply. We do not store your raw password.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
