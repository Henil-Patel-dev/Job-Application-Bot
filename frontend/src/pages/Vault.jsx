import { useState, useEffect } from "react";
import { CircleNotch, FileText, UploadSimple, Plus, Trash, ShieldCheck } from "@phosphor-icons/react";
import { getDocuments, uploadDocument } from "../services/documentService";
import { hubApi } from "../services/hubApi";

export default function Vault() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [newDocFile, setNewDocFile] = useState(null);
  const [newDocName, setNewDocName] = useState("");
  const [newDocType, setNewDocType] = useState("transcript");
  const [feedback, setFeedback] = useState(null);
  const [qaItems, setQaItems] = useState([]);
  const [qaQ, setQaQ] = useState("");
  const [qaA, setQaA] = useState("");
  const [qaRule, setQaRule] = useState("auto_fill");

  useEffect(() => {
    Promise.allSettled([getDocuments(), hubApi.vaultQa()])
      .then(([docsRes, qaRes]) => {
        if (docsRes.status === "fulfilled") setDocuments(docsRes.value);
        else setFeedback({ type: "error", text: docsRes.reason?.message || "Failed to load documents." });
        if (qaRes.status === "fulfilled") setQaItems(qaRes.value?.items || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleAddQa = async (e) => {
    e.preventDefault();
    if (!qaQ.trim()) return;
    try {
      const res = await hubApi.saveVaultQa({ question: qaQ.trim(), answer: qaA.trim(), rule: qaRule });
      setQaItems(res.items || []);
      setQaQ("");
      setQaA("");
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const handleDeleteQa = async (id) => {
    try {
      await hubApi.deleteVaultQa(id);
      setQaItems((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!newDocFile || !newDocName) return;
    try {
      setUploadingDoc(true);
      setFeedback(null);
      const doc = await uploadDocument(newDocFile, newDocName, newDocType);
      setDocuments([doc, ...documents]);
      setNewDocFile(null);
      setNewDocName("");
      setFeedback({ type: "success", text: "Document uploaded successfully!" });
    } catch (err) {
      setFeedback({ type: "error", text: "Upload failed: " + err.message });
    } finally {
      setUploadingDoc(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center mt-24">
        <CircleNotch className="animate-spin text-indigo-600" size={40} />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Document Vault</h1>
        <p className="text-slate-500 mt-1.5 text-sm">
          Upload transcripts, cover letters, portfolios, and other documents. The AI will use these to answer specific questions on job applications.
        </p>
        {feedback && (
          <div className={`mt-4 p-3.5 rounded-xl border text-sm ${feedback.type === "error" ? "bg-red-50 border-red-200 text-red-700" : "bg-green-50 border-green-200 text-green-700"}`}>
            {feedback.text}
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Upload form column */}
        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200/60 shadow-[0_1px_3px_rgba(15,23,42,0.06)] rounded-2xl p-6 sticky top-6">
            <h3 className="font-bold text-slate-900 mb-5 flex items-center gap-2">
              <UploadSimple size={18} className="text-indigo-600" weight="bold" />
              Upload New Document
            </h3>
            <form onSubmit={handleUploadDocument} className="space-y-5">
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-1.5">Document Name</label>
                <input
                  required
                  value={newDocName}
                  onChange={e => setNewDocName(e.target.value)}
                  placeholder="e.g. Undergrad Transcript"
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all bg-slate-50 focus:bg-white"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-1.5">Document Type</label>
                <select
                  value={newDocType}
                  onChange={e => setNewDocType(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all bg-slate-50 focus:bg-white"
                >
                  <option value="transcript">Transcript</option>
                  <option value="cover_letter">Cover Letter</option>
                  <option value="portfolio">Portfolio</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-1.5">PDF File</label>
                <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 bg-slate-50 hover:bg-slate-100 hover:border-indigo-300 transition-colors cursor-pointer relative group">
                  <input
                    required
                    type="file"
                    accept="application/pdf"
                    onChange={e => setNewDocFile(e.target.files[0])}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />
                  <div className="flex flex-col items-center justify-center text-center gap-2">
                    <div className="p-2.5 bg-white shadow-sm text-indigo-600 rounded-xl group-hover:scale-110 transition-transform">
                      <Plus size={20} weight="bold" />
                    </div>
                    <span className="text-sm text-slate-700 font-medium mt-1">
                      {newDocFile ? newDocFile.name : "Click or drag to select file"}
                    </span>
                    {!newDocFile && <span className="text-xs text-slate-500">PDF up to 5MB</span>}
                  </div>
                </div>
              </div>
              <button
                type="submit"
                disabled={uploadingDoc || !newDocFile || !newDocName}
                className="w-full bg-indigo-600 text-white px-5 py-3 rounded-xl flex items-center justify-center gap-2 text-sm font-medium hover:bg-indigo-700 transition shadow-sm shadow-indigo-600/20 disabled:opacity-50"
              >
                {uploadingDoc ? <CircleNotch className="animate-spin" size={18} /> : <UploadSimple size={18} weight="bold" />}
                {uploadingDoc ? "Uploading..." : "Upload to Vault"}
              </button>
            </form>
          </div>
        </div>

        {/* Documents list column */}
        <div className="lg:col-span-2">
          <div className="bg-white border border-slate-200/60 shadow-[0_1px_3px_rgba(15,23,42,0.06)] rounded-2xl p-6 min-h-[500px]">
            <h3 className="font-bold text-slate-900 mb-6 flex items-center gap-2">
              <FileText size={20} className="text-slate-400" weight="fill" />
              Your Documents
            </h3>
            {documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-slate-100 rounded-2xl bg-slate-50/50">
                <div className="w-14 h-14 bg-white shadow-sm text-slate-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <FileText size={28} weight="duotone" />
                </div>
                <p className="text-slate-700 font-semibold text-base">Vault is empty</p>
                <p className="text-slate-500 text-sm mt-1 max-w-xs">Upload your resumes, transcripts, and portfolios to empower your AI applications.</p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {documents.map(doc => (
                  <div key={doc._id} className="flex flex-col p-5 border border-slate-200 rounded-2xl hover:border-indigo-200 hover:shadow-md hover:shadow-indigo-50 transition-all bg-white group">
                    <div className="flex items-start justify-between mb-4">
                      <div className="p-3 bg-indigo-50 border border-indigo-100 text-indigo-600 rounded-xl group-hover:scale-105 transition-transform">
                        <FileText size={24} weight="duotone" />
                      </div>
                      <a
                        href={`${import.meta.env.VITE_API_URL}/documents/${doc._id}/file`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-2 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
                      >
                        View PDF
                      </a>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 line-clamp-1" title={doc.name}>{doc.name}</p>
                      <p className="text-xs text-slate-500 mt-1 capitalize font-medium">{doc.type.replace('_', ' ')} • {new Date(doc.uploadedAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Deterministic Application Q&A Bank */}
      <div className="bg-white border border-slate-200/60 shadow-[0_1px_3px_rgba(15,23,42,0.06)] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck size={20} className="text-indigo-600" weight="fill" />
              Application Q&amp;A Rules
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Separate deterministic answers (work auth, CTC, notice period) into Auto-fill vs Always ask me.
            </p>
          </div>
        </div>
        <form onSubmit={handleAddQa} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            value={qaQ}
            onChange={(e) => setQaQ(e.target.value)}
            placeholder="Question (e.g. Notice period, Work authorization)"
            className="md:col-span-4 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none"
          />
          <input
            value={qaA}
            onChange={(e) => setQaA(e.target.value)}
            placeholder="Verified answer (optional if Always ask)"
            className="md:col-span-4 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none"
          />
          <select
            value={qaRule}
            onChange={(e) => setQaRule(e.target.value)}
            className="md:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="auto_fill">Auto-fill</option>
            <option value="always_ask">Always ask</option>
          </select>
          <button
            type="submit"
            className="md:col-span-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold py-2 hover:bg-indigo-700"
          >
            Save Rule
          </button>
        </form>
        {qaItems.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">No Q&amp;A rules yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {qaItems.map((item) => (
              <div key={item._id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{item.question}</p>
                  <p className="text-xs text-slate-500 truncate">{item.answer || "Pause & ask before filling"}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${item.rule === "always_ask" ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-green-50 text-green-700 border-green-200"}`}>
                    {item.rule === "always_ask" ? "Always ask" : "Auto-fill"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteQa(item._id)}
                    aria-label="Delete rule"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
