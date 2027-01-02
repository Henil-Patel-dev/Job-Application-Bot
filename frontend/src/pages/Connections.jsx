import { useState, useEffect } from "react";
import { CircleNotch, ShieldCheck, Link as LinkIcon, CheckCircle, Trash, ArrowSquareOut, EnvelopeSimple } from "@phosphor-icons/react";
import { getMyProfile, saveLinkedinCookie, disconnectLinkedin } from "../services/userService";
import { hubApi } from "../services/hubApi";

function getWorkerWsUrl() {
  if (import.meta.env.VITE_WORKER_WS_URL) return import.meta.env.VITE_WORKER_WS_URL;
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/worker-ws`;
}

export default function Connections() {
  const [linkedin, setLinkedin] = useState({ connected: false, updatedAt: null });
  const [showModal, setShowModal] = useState(false);
  const [tab, setTab] = useState("cookie");
  const [cookieInput, setCookieInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [gmailReady, setGmailReady] = useState(false);
  const [gmailSignals, setGmailSignals] = useState([]);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailMsg, setGmailMsg] = useState("");
  const [proxyStatus, setProxyStatus] = useState("");
  const [frameSrc, setFrameSrc] = useState("");
  const [ws, setWs] = useState(null);

  useEffect(() => {
    getMyProfile()
      .then((u) => {
        if (u?.connections?.linkedin) setLinkedin(u.connections.linkedin);
      })
      .catch((err) => setErrorMsg(err.message || "Failed to load connections."));
    hubApi.gmailStatus().then((r) => setGmailReady(!!r.configured)).catch(() => {});
  }, []);

  const handleGmailSync = async () => {
    setGmailBusy(true);
    setGmailMsg("");
    try {
      const res = await hubApi.gmailSync();
      setGmailSignals(res.signals || []);
      setGmailMsg(res.signals?.length ? `Found ${res.signals.length} status signal(s).` : "No interview/rejection signals found in recent emails.");
    } catch (err) {
      setGmailMsg(err.message);
    } finally {
      setGmailBusy(false);
    }
  };

  const closeModal = () => {
    ws?.close();
    setWs(null);
    setFrameSrc("");
    setErrorMsg("");
    setShowModal(false);
  };

  const handleSaveCookie = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    try {
      setSaving(true);
      const res = await saveLinkedinCookie(cookieInput);
      setLinkedin({ connected: true, updatedAt: res.updatedAt });
      setCookieInput("");
      closeModal();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    setErrorMsg("");
    try {
      await disconnectLinkedin();
      setLinkedin({ connected: false, updatedAt: null });
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const startRemoteBrowser = () => {
    setErrorMsg("");
    setFrameSrc("");
    setProxyStatus("Connecting to remote browser...");
    const socket = new WebSocket(getWorkerWsUrl());

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "status") setProxyStatus(data.message);
        else if (data.type === "frame") setFrameSrc(`data:image/jpeg;base64,${data.image}`);
        else if (data.type === "error") setErrorMsg(data.message);
        else if (data.type === "success") {
          setProxyStatus("LinkedIn connected! Session cookies encrypted and saved.");
          setLinkedin({ connected: true, updatedAt: new Date().toISOString() });
          setTimeout(() => closeModal(), 1200);
        }
      } catch {
        // Ignore malformed WebSocket frames
      }
    };

    socket.onerror = () => setErrorMsg("WebSocket connection failed. Use Quick Cookie Paste instead.");

    socket.onopen = () => {
      socket.send(JSON.stringify({ action: "start_login", platform: "linkedin" }));
    };

    setWs(socket);
  };

  const handleCanvasClick = (e) => {
    e.currentTarget.parentElement?.focus();
    if (!ws || ws.readyState !== 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1024);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 640);
    ws.send(JSON.stringify({ action: "click", x, y }));
  };

  const handleKeyDown = (e) => {
    if (!ws || ws.readyState !== 1) return;
    const special = ["Enter", "Backspace", "Tab", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
    if (special.includes(e.key)) {
      e.preventDefault();
      ws.send(JSON.stringify({ action: "key", key: e.key }));
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      ws.send(JSON.stringify({ action: "type", text: e.key }));
    }
  };

  const handlePaste = (e) => {
    if (!ws || ws.readyState !== 1) return;
    const text = e.clipboardData?.getData("text");
    if (text) {
      e.preventDefault();
      ws.send(JSON.stringify({ action: "type", text }));
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Connections</h1>
        <p className="text-slate-500 mt-1.5 text-sm">
          Link your external accounts securely to allow the autonomous agent to apply to jobs on your behalf.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* LinkedIn Connection Card */}
        <div className="bg-white border border-slate-200/60 shadow-sm rounded-2xl p-6 hover:shadow-md transition duration-200 group">
          <div className="flex items-start justify-between mb-6">
            <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-xl flex items-center justify-center font-bold text-xl shadow-sm group-hover:scale-105 transition-transform">
              in
            </div>
            {linkedin.connected ? (
              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-full flex items-center gap-1">
                <CheckCircle size={14} weight="fill" /> Connected
              </span>
            ) : (
              <span className="px-3 py-1 bg-slate-100 text-slate-600 text-xs font-semibold rounded-full">
                Required
              </span>
            )}
          </div>
          <h3 className="font-semibold text-lg text-slate-900 mb-2">LinkedIn</h3>
          <p className="text-sm text-slate-500 mb-6 h-10">
            {linkedin.connected
              ? `Session active${linkedin.updatedAt ? ` (updated ${new Date(linkedin.updatedAt).toLocaleDateString()})` : ""}.`
              : "Connect your LinkedIn session securely so Auto Apply can reuse your authenticated session."}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => { setTab("cookie"); setShowModal(true); }}
              className="flex-1 py-2.5 bg-white border border-slate-200 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 text-slate-700 text-sm font-medium rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
            >
              <LinkIcon size={16} weight="bold" />
              {linkedin.connected ? "Reconnect" : "Connect Account"}
            </button>
            {linkedin.connected && (
              <button
                onClick={handleDisconnect}
                className="px-3.5 py-2.5 bg-white border border-slate-200 hover:border-red-300 hover:text-red-600 text-slate-500 rounded-xl transition-all"
                title="Disconnect LinkedIn"
              >
                <Trash size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Future Integrations */}
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-6 opacity-70">
          <div className="flex items-start justify-between mb-6">
            <div className="w-12 h-12 bg-slate-200 text-slate-500 rounded-xl flex items-center justify-center font-bold text-xl">
              G
            </div>
            <span className="px-3 py-1 bg-slate-200 text-slate-500 text-xs font-semibold rounded-full uppercase tracking-wider">
              Coming Soon
            </span>
          </div>
          <h3 className="font-semibold text-lg text-slate-900 mb-2">Glassdoor</h3>
          <p className="text-sm text-slate-500 mb-6 h-10">
            Automatically cross-reference company ratings and reviews for matched jobs.
          </p>
          <button
            disabled
            className="w-full py-2.5 bg-slate-200 text-slate-400 text-sm font-medium rounded-xl cursor-not-allowed"
          >
            Not Available
          </button>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900">Connect LinkedIn</h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 p-1.5 rounded-lg">
                ✕
              </button>
            </div>

            <div className="flex gap-2 mb-4">
              <button
                type="button"
                onClick={() => { ws?.close(); setWs(null); setTab("cookie"); }}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition ${
                  tab === "cookie" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Quick Cookie Paste
              </button>
              <button
                type="button"
                onClick={() => { setTab("remote"); startRemoteBrowser(); }}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition ${
                  tab === "remote" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Remote Browser Login
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {errorMsg}
              </div>
            )}

            {tab === "cookie" ? (
              <form onSubmit={handleSaveCookie} className="space-y-4">
                <ol className="text-xs text-slate-600 space-y-1.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 list-decimal list-inside">
                  <li>
                    <a href="https://www.linkedin.com" target="_blank" rel="noreferrer" className="text-indigo-600 font-medium inline-flex items-center gap-1 hover:underline">
                      Open LinkedIn <ArrowSquareOut size={12} />
                    </a> and make sure you are signed in.
                  </li>
                  <li>Press <kbd className="px-1.5 py-0.5 bg-white border rounded text-[11px]">F12</kbd> (or <kbd className="px-1.5 py-0.5 bg-white border rounded text-[11px]">Cmd+Opt+I</kbd> on Mac) → <strong>Application</strong> → <strong>Cookies</strong> → <code className="text-indigo-700">linkedin.com</code>.</li>
                  <li>Copy the value of <code className="font-semibold text-indigo-700">li_at</code> and paste it below.</li>
                </ol>
                <div>
                  <label className="text-xs font-semibold text-slate-700">LinkedIn <code className="text-indigo-600">li_at</code> Cookie</label>
                  <input
                    type="password"
                    value={cookieInput}
                    onChange={(e) => setCookieInput(e.target.value)}
                    placeholder="Paste li_at value (or li_at=...)"
                    required
                    className="w-full border border-slate-200 rounded-xl p-3 mt-1.5 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving || !cookieInput.trim()}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl transition disabled:opacity-60"
                >
                  {saving ? "Encrypting & Saving..." : "Save & Connect"}
                </button>
              </form>
            ) : (
              <div className="space-y-2.5">
                <div
                  tabIndex={0}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  className="aspect-video bg-slate-900 rounded-xl flex flex-col items-center justify-center text-slate-300 relative overflow-hidden outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {frameSrc ? (
                    <img
                      src={frameSrc}
                      alt="Remote LinkedIn Browser"
                      onClick={handleCanvasClick}
                      className="w-full h-full object-contain cursor-pointer select-none"
                    />
                  ) : (
                    <>
                      <CircleNotch className="animate-spin mb-3 text-indigo-400" size={32} />
                      <p className="font-mono text-xs">{proxyStatus}</p>
                    </>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 text-center">
                  Click any field in the LinkedIn window above and type or paste directly.
                </p>
              </div>
            )}

            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3.5 flex gap-3 mt-4">
              <ShieldCheck size={18} className="text-indigo-600 shrink-0 mt-0.5" weight="fill" />
              <p className="text-xs text-indigo-700/80 leading-relaxed">
                Session cookies are encrypted with AES-256 before storage. We never store your LinkedIn password.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Read-only Gmail Status Sync */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_1px_3px_rgba(15,23,42,0.06)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
              <EnvelopeSimple size={22} weight="fill" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">Gmail Status Sync (Read-Only)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {gmailReady
                  ? "Scans recent email headers with BODY.PEEK[] for interview or rejection signals."
                  : "Set GMAIL_USER and GMAIL_APP_PASSWORD in server/.env to enable read-only sync."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleGmailSync}
            disabled={gmailBusy || !gmailReady}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 shrink-0"
          >
            {gmailBusy ? "Scanning..." : "Check Gmail"}
          </button>
        </div>
        {gmailMsg && <p className="text-xs text-slate-600">{gmailMsg}</p>}
        {gmailSignals.length > 0 && (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {gmailSignals.map((sig, i) => (
              <div key={i} className="p-3 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">{sig.subject}</p>
                  <p className="text-slate-500 truncate">{sig.company || sig.from}</p>
                </div>
                <span className={`shrink-0 px-2 py-0.5 rounded-full font-medium border ${sig.suggestedStatus === "interviewing" ? "bg-indigo-50 text-indigo-700 border-indigo-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                  {sig.suggestedStatus}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
