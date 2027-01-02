import { useEffect, useState } from "react";
import { X, Copy, Check, EnvelopeSimple, LinkedinLogo, Sparkle } from "@phosphor-icons/react";
import { hubApi } from "../services/hubApi";

export default function OutreachDrawer({ target, onClose }) {
  const [drafts, setDrafts] = useState([]);
  const [smtp, setSmtp] = useState({ configured: false, sentToday: 0, dailyCap: 20, tripped: false });
  const [channel, setChannel] = useState("email");
  const [recipient, setRecipient] = useState(target?.genericEmail || "");
  const [loading, setLoading] = useState(false);
  const [sendingId, setSendingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editBuf, setEditBuf] = useState({ recipient: "", subject: "", body: "" });
  const [copiedId, setCopiedId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!target) return;
    setRecipient(target.genericEmail || "");
    setError("");
    hubApi
      .outreach({ companyId: target.companyId, jobId: target.jobId })
      .then((res) => {
        setDrafts(res.items || []);
        setSmtp(res.smtp || { configured: false, sentToday: 0, dailyCap: 20, tripped: false });
      })
      .catch((e) => setError(e.message));
  }, [target]);

  if (!target) return null;

  const handleDraft = async () => {
    setLoading(true);
    setError("");
    try {
      const created = await hubApi.draftOutreach({
        companyId: target.companyId,
        jobId: target.jobId,
        companyName: target.companyName,
        role: target.role || "Software Developer Intern",
        techStack: target.techStack || "",
        recipient,
        channel,
      });
      setDrafts((prev) => [created, ...prev]);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdit = async (id) => {
    setError("");
    try {
      const updated = await hubApi.updateOutreach(id, editBuf);
      setDrafts((prev) => prev.map((d) => (d._id === id ? updated : d)));
      setEditingId(null);
    } catch (e) {
      setError(e.message);
    }
  };

  const handleSendSmtp = async (id) => {
    setSendingId(id);
    setError("");
    try {
      const res = await hubApi.sendOutreachSmtp(id);
      setDrafts((prev) => prev.map((d) => (d._id === id ? res.draft : d)));
      setSmtp((s) => ({ ...s, sentToday: (s.sentToday || 0) + 1 }));
    } catch (e) {
      setError(e.message);
      hubApi.smtpStatus().then(setSmtp).catch(() => {});
    } finally {
      setSendingId(null);
    }
  };

  const handleResetBreaker = async () => {
    await hubApi.resetSmtp().catch(() => {});
    hubApi.smtpStatus().then(setSmtp).catch(() => {});
    setError("");
  };

  const handleCopy = (d) => {
    navigator.clipboard.writeText(`${d.subject ? `Subject: ${d.subject}\n\n` : ""}${d.body}`);
    setCopiedId(d._id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/35" onClick={onClose} />
      <aside className="relative w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 truncate">Cold Outreach</h2>
            <p className="text-xs text-slate-500 truncate">{target.companyName}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close outreach drawer"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
              <span>{error}</span>
              {smtp.tripped && (
                <button onClick={handleResetBreaker} className="font-semibold underline shrink-0">
                  Reset Breaker
                </button>
              )}
            </div>
          )}

          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700">Dispatch mode</span>
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                  smtp.tripped
                    ? "bg-red-50 text-red-700 border-red-200"
                    : "bg-indigo-50 text-indigo-700 border-indigo-200"
                }`}
              >
                {smtp.tripped
                  ? "SMTP Breaker Tripped"
                  : smtp.configured
                  ? `SMTP ${smtp.sentToday}/${smtp.dailyCap}`
                  : "Assisted · Draft only"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setChannel("email")}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium border ${
                  channel === "email"
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                <EnvelopeSimple size={15} /> Email
              </button>
              <button
                onClick={() => setChannel("linkedin")}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium border ${
                  channel === "linkedin"
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                <LinkedinLogo size={15} /> LinkedIn
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">
                {channel === "email" ? "Recipient email" : "Recipient LinkedIn URL"}
              </span>
              <input
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder={channel === "email" ? "hiring@company.com" : "https://linkedin.com/in/..."}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none"
              />
            </label>

            <button
              onClick={handleDraft}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-all"
            >
              <Sparkle size={16} weight="bold" />
              {loading ? "Drafting (non-PII + pinned projects)..." : "Generate Fact-Checked Draft"}
            </button>
          </div>

          <div className="space-y-3">
            {drafts.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">
                No drafts yet. Uses your resume skills + pinned hackathon projects (no invented claims).
              </p>
            ) : (
              drafts.map((d) => (
                <div key={d._id} className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">{d.channel}</span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                        d.status === "SENT"
                          ? "bg-green-50 text-green-700 border-green-200"
                          : d.status === "FAILED"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {d.status}
                    </span>
                  </div>

                  {editingId === d._id ? (
                    <div className="space-y-2">
                      <input
                        value={editBuf.recipient}
                        onChange={(e) => setEditBuf((b) => ({ ...b, recipient: e.target.value }))}
                        placeholder="Recipient"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        value={editBuf.subject}
                        onChange={(e) => setEditBuf((b) => ({ ...b, subject: e.target.value }))}
                        placeholder="Subject"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                      <textarea
                        rows={5}
                        value={editBuf.body}
                        onChange={(e) => setEditBuf((b) => ({ ...b, body: e.target.value }))}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSaveEdit(d._id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs border border-slate-200 text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {d.subject && <p className="text-sm font-semibold text-slate-900">{d.subject}</p>}
                      <pre className="whitespace-pre-wrap text-xs text-slate-700 font-sans leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                        {d.body}
                      </pre>
                    </>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {d.status !== "SENT" && editingId !== d._id && (
                      <button
                        onClick={() => {
                          setEditingId(d._id);
                          setEditBuf({ recipient: d.recipient || "", subject: d.subject || "", body: d.body || "" });
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      onClick={() => handleCopy(d)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    >
                      {copiedId === d._id ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                      {copiedId === d._id ? "Copied" : "Copy"}
                    </button>
                    {d.channel === "email" && (
                      <a
                        href={`mailto:${encodeURIComponent(d.recipient || "")}?subject=${encodeURIComponent(d.subject || "")}&body=${encodeURIComponent(d.body || "")}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200"
                      >
                        <EnvelopeSimple size={14} /> Open Mail
                      </a>
                    )}
                    {d.channel === "email" && smtp.configured && !smtp.tripped && d.status !== "SENT" && (
                      <button
                        onClick={() => handleSendSmtp(d._id)}
                        disabled={sendingId === d._id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {sendingId === d._id ? "Sending..." : "Approve & Send SMTP"}
                      </button>
                    )}
                    {target.linkedinUrl && (
                      <a
                        href={target.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      >
                        <LinkedinLogo size={14} /> LinkedIn
                      </a>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
