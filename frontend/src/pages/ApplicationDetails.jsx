import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle, Clock, BuildingOffice, SpinnerGap, FloppyDisk, ChatCircleText, PaperPlaneTilt } from "@phosphor-icons/react";
import { getApplicationById, recordApplicationOutcome, generateInterviewPrep } from "../services/applicationService";
import OutreachDrawer from "../components/OutreachDrawer";

const STATUS_STEPS = ["applied", "in review", "interviewing", "offer", "rejected", "no response"];

export default function ApplicationDetails() {
  const { id } = useParams();
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  const [outcomeNote, setOutcomeNote] = useState("");
  const [savingOutcome, setSavingOutcome] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  
  const [prepQuestions, setPrepQuestions] = useState([]);
  const [generatingPrep, setGeneratingPrep] = useState(false);
  const [banner, setBanner] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    getApplicationById(id)
      .then(data => {
        setApp(data);
        setNewStatus(data.status);
        if (data.outcomeNote) setOutcomeNote(data.outcomeNote);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSaveOutcome = async () => {
    if (!["in review", "interviewing", "offer", "rejected", "no response"].includes(newStatus)) {
      setBanner({ type: "error", text: "Choose a valid status to update." });
      return;
    }

    try {
      setSavingOutcome(true);
      setBanner(null);
      const updated = await recordApplicationOutcome(id, newStatus, outcomeNote);
      setApp(updated);
      setBanner({ type: "success", text: "Application status saved." });
    } catch (err) {
      setBanner({ type: "error", text: "Failed to save: " + err.message });
    } finally {
      setSavingOutcome(false);
    }
  };

  const handleGeneratePrep = async () => {
    try {
      setGeneratingPrep(true);
      setBanner(null);
      const res = await generateInterviewPrep(id);
      setPrepQuestions(res.questions);
    } catch (err) {
      setBanner({ type: "error", text: "Failed to generate prep: " + err.message });
    } finally {
      setGeneratingPrep(false);
    }
  };

  if (loading) return <div className="max-w-4xl mx-auto h-96 bg-slate-200 rounded-2xl animate-pulse" />;
  if (error) return <div className="max-w-4xl mx-auto p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">Failed to load application: {error}</div>;
  if (!app) return null;

  const timelineSteps = [
    { label: "Application Submitted", completed: true, date: new Date(app.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) },
    { label: "Under Review",          completed: ["in review", "interviewing", "offer"].includes(app.status), date: "Pending" },
    { label: "Interview",             completed: ["interviewing", "offer"].includes(app.status), date: "Pending" },
    { label: "Final Outcome",         completed: ["offer", "rejected", "no response"].includes(app.status), date: "Pending" },
  ];

  const statusLabel = { applied: "Applied", "in review": "Screening", interviewing: "Interviewing", offer: "Offer", rejected: "Rejected", "no response": "No Response" };
  const statusColor = { 
    applied: "bg-sky-50 text-sky-700 border-sky-200", 
    "in review": "bg-amber-50 text-amber-700 border-amber-200", 
    interviewing: "bg-purple-50 text-purple-700 border-purple-200",
    offer: "bg-green-50 text-green-700 border-green-200", 
    rejected: "bg-red-50 text-red-600 border-red-200",
    "no response": "bg-slate-100 text-slate-600 border-slate-300"
  };

  const isFinalOutcome = ["offer", "rejected", "no response"].includes(newStatus);
  const showOutcomeForm = ["offer", "rejected", "no response"].includes(app.status) || isFinalOutcome || newStatus !== app.status;

  return (
    <div className="max-w-4xl mx-auto pb-10 space-y-6">
      {banner && (
        <div className={`p-3.5 rounded-xl border text-sm ${banner.type === "error" ? "bg-red-50 border-red-200 text-red-700" : "bg-green-50 border-green-200 text-green-700"}`}>
          {banner.text}
        </div>
      )}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col md:flex-row justify-between gap-6">
          <div className="flex gap-4 min-w-0">
            <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center shrink-0 border border-indigo-100">
              <BuildingOffice size={24} weight="duotone" />
            </div>
            <div className="min-w-0">
              <p className="text-indigo-600 text-sm font-semibold truncate">{app.job?.company}</p>
              <h1 className="text-2xl font-bold mt-0.5 text-slate-900 tracking-tight truncate">{app.job?.title}</h1>
              <p className="text-sm text-slate-500 mt-2 truncate">
                {[app.job?.location, app.job?.type, app.job?.salary].filter(Boolean).join(" • ")}
              </p>
            </div>
          </div>
          
          <div className="flex flex-col gap-2 md:items-end shrink-0">
            <span className={`px-4 py-1.5 rounded-full text-sm font-semibold border ${statusColor[app.status] || "bg-slate-100 text-slate-600"}`}>
              {statusLabel[app.status] || app.status}
            </span>
            <select 
              value={newStatus}
              onChange={e => setNewStatus(e.target.value)}
              className="mt-2 text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all font-medium text-slate-700"
            >
              {STATUS_STEPS.map(s => <option key={s} value={s}>{statusLabel[s]}</option>)}
            </select>
          </div>
        </div>

        {app.matchScore != null && (
          <div className="mt-6 flex flex-col md:flex-row md:items-center gap-3 bg-slate-50 border border-slate-200 p-4 rounded-xl">
            <div className="inline-flex items-center gap-1.5 bg-green-50 text-green-700 px-3 py-1 rounded border border-green-200 text-sm font-bold tracking-tight" style={{ fontFamily: "var(--font-mono)" }}>
              {app.matchScore}% <span className="font-semibold text-xs uppercase tracking-wide">Match</span>
            </div>
            {app.scoreRationale && (
              <p className="text-sm text-slate-600 leading-relaxed">
                {app.scoreRationale}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-5 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
            <h2 className="text-lg font-bold text-slate-900 mb-6">Timeline</h2>
            <div className="space-y-6">
              {timelineSteps.map(({ label, completed, date }, index) => (
                <div key={label} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center border ${completed ? "bg-green-50 border-green-200 text-green-600" : "bg-slate-50 border-slate-200 text-slate-300"}`}>
                      {completed ? <CheckCircle size={18} weight="fill" /> : <Clock size={16} />}
                    </div>
                    {index !== timelineSteps.length - 1 && (
                      <div className={`w-px h-8 mt-2 ${completed ? "bg-green-200" : "bg-slate-100"}`} />
                    )}
                  </div>
                  <div className="pt-1">
                    <p className={`font-semibold text-sm ${completed ? "text-slate-900" : "text-slate-500"}`}>{label}</p>
                    <p className="text-xs text-slate-400 mt-1">{completed ? date : "Pending"}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="md:col-span-3 space-y-6">
          {/* OUTCOME FORM */}
          {showOutcomeForm && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
              <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                <FloppyDisk size={20} className="text-indigo-600"/>
                {isFinalOutcome ? "Record Final Outcome" : "Update Application Status"}
              </h3>
              <textarea
                value={outcomeNote}
                onChange={(e) => setOutcomeNote(e.target.value)}
                placeholder="Any notes about the offer, feedback from rejection, etc..."
                rows={3}
                className="w-full border border-slate-200 rounded-xl p-4 text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none resize-none bg-slate-50 transition-all placeholder:text-slate-400"
              />
              <div className="flex items-center justify-between mt-4">
                {app.outcomeAt && newStatus === app.status ? (
                  <p className="text-xs text-slate-500 font-medium">Recorded on {new Date(app.outcomeAt).toLocaleDateString()}</p>
                ) : <span />}
                {(!app.outcomeAt || newStatus !== app.status || outcomeNote !== app.outcomeNote) && (
                  <button
                    onClick={handleSaveOutcome}
                    disabled={savingOutcome}
                    className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-70 flex items-center gap-2 transition-all"
                  >
                    {savingOutcome ? <SpinnerGap className="animate-spin" size={16}/> : null}
                    Save Outcome
                  </button>
                )}
              </div>
            </div>
          )}

          {/* INTERVIEW PREP */}
          {(app.status === "interviewing" || app.status === "offer" || newStatus === "interviewing") && (
            <div className="bg-indigo-900 rounded-2xl p-6 md:p-8 shadow-lg text-white">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div className="flex gap-3 items-center">
                  <div className="p-2 bg-indigo-800 rounded-xl border border-indigo-700 text-indigo-300">
                    <ChatCircleText size={24} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">AI Interview Prep</h3>
                    <p className="text-sm text-indigo-200 mt-0.5">
                      Tailored questions for this role.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => setDrawerOpen(true)}
                    className="bg-indigo-800 text-white border border-indigo-600 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-700 flex items-center gap-2 justify-center"
                  >
                    <PaperPlaneTilt size={15} /> Follow-up Mail
                  </button>
                  <button 
                    onClick={handleGeneratePrep}
                    disabled={generatingPrep}
                    className="bg-white text-indigo-900 px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-50 active:scale-[0.98] disabled:opacity-70 flex items-center gap-2 transition-all justify-center"
                  >
                    {generatingPrep ? <SpinnerGap className="animate-spin text-indigo-600" size={16}/> : "Generate"}
                  </button>
                </div>
              </div>
              
              {prepQuestions.length > 0 && (
                <div className="space-y-3">
                  {prepQuestions.map((q, idx) => (
                    <div key={idx} className="bg-indigo-800/50 rounded-xl p-5 border border-indigo-700/50">
                      <h4 className="font-bold text-indigo-50 mb-2 leading-relaxed">Q: {q.question}</h4>
                      <p className="text-sm text-indigo-200 leading-relaxed border-t border-indigo-700/50 pt-2 mt-2">
                        <strong className="text-indigo-300">Guidance:</strong> {q.guidance}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <OutreachDrawer
        target={drawerOpen ? {
          jobId: app.job?._id || app.job,
          companyName: app.job?.company || "Hiring Team",
          role: app.job?.title || "Software Developer",
          techStack: (app.job?.skills || []).join(", "),
        } : null}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}