import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, Clock, CalendarDays, Building2, Loader2, Save } from "lucide-react";
import { getApplicationById, recordApplicationOutcome, generateInterviewPrep } from "../services/applicationService";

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

  useEffect(() => {
    loadApplication();
  }, [id]);

  const loadApplication = () => {
    getApplicationById(id)
      .then(data => {
        setApp(data);
        setNewStatus(data.status);
        if (data.outcomeNote) setOutcomeNote(data.outcomeNote);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  const handleSaveOutcome = async () => {
    if (!["offer", "rejected", "no response"].includes(newStatus)) {
      return alert("Status must be offer, rejected, or no response to record outcome.");
    }
    
    try {
      setSavingOutcome(true);
      const updated = await recordApplicationOutcome(id, newStatus, outcomeNote);
      setApp(updated);
      alert("Outcome recorded successfully.");
    } catch (err) {
      alert("Failed to save outcome: " + err.message);
    } finally {
      setSavingOutcome(false);
    }
  };

  const handleGeneratePrep = async () => {
    try {
      setGeneratingPrep(true);
      const res = await generateInterviewPrep(id);
      setPrepQuestions(res.questions);
    } catch (err) {
      alert("Failed to generate prep: " + err.message);
    } finally {
      setGeneratingPrep(false);
    }
  };

  if (loading) return <div className="text-center text-slate-400 mt-20">Loading...</div>;
  if (error)   return <div className="text-center text-red-500 mt-20">{error}</div>;
  if (!app)    return null;

  const timelineSteps = [
    { label: "Application Submitted", completed: true, date: new Date(app.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) },
    { label: "Under Review",          completed: ["in review", "interviewing", "offer"].includes(app.status), date: "Pending" },
    { label: "Interview",             completed: ["interviewing", "offer"].includes(app.status), date: "Pending" },
    { label: "Final Outcome",         completed: ["offer", "rejected", "no response"].includes(app.status), date: "Pending" },
  ];

  const statusLabel = { applied: "Applied", "in review": "Screening", interviewing: "Interviewing", offer: "Offer", rejected: "Rejected", "no response": "No Response" };
  const statusColor = { 
    applied: "bg-blue-50 text-blue-600", 
    "in review": "bg-yellow-50 text-yellow-600", 
    interviewing: "bg-purple-50 text-purple-600",
    offer: "bg-green-50 text-green-600", 
    rejected: "bg-red-50 text-red-600",
    "no response": "bg-red-50 text-red-600"
  };

  const isFinalOutcome = ["offer", "rejected", "no response"].includes(newStatus);
  const showOutcomeForm = ["offer", "rejected", "no response"].includes(app.status) || isFinalOutcome;

  return (
    <div className="max-w-4xl mx-auto pb-10">

      <div className="bg-white border rounded-3xl p-7">

        <div className="flex flex-col md:flex-row justify-between gap-5">

          <div className="flex gap-4">
            <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center shrink-0">
              <Building2 />
            </div>

            <div>
              <p className="text-indigo-600 text-sm font-medium">{app.job?.company}</p>
              <h1 className="text-2xl font-bold mt-1">{app.job?.title}</h1>
              <p className="text-sm text-slate-500 mt-2">
                {[app.job?.location, app.job?.type, app.job?.salary].filter(Boolean).join(" • ")}
              </p>
            </div>
          </div>
          
          <div className="flex flex-col gap-2 items-end">
            <span className={`px-4 py-2 rounded-full text-sm font-medium ${statusColor[app.status] || "bg-slate-100 text-slate-600"}`}>
              {statusLabel[app.status] || app.status}
            </span>
            <select 
              value={newStatus}
              onChange={e => setNewStatus(e.target.value)}
              className="mt-2 text-sm border rounded-lg p-1.5 focus:border-blue-400 outline-none"
            >
              {STATUS_STEPS.map(s => <option key={s} value={s}>{statusLabel[s]}</option>)}
            </select>
          </div>

        </div>

        {app.matchScore != null && (
          <div className="mt-4">
            <div className="inline-flex items-center gap-2 bg-green-50 text-green-700 px-4 py-2 rounded-full text-sm font-medium">
              AI Match Score: {app.matchScore}%
            </div>
            {app.scoreRationale && (
              <p className="text-sm italic text-slate-500 mt-2 ml-1">
                {app.scoreRationale}
              </p>
            )}
          </div>
        )}

        <hr className="my-8" />

        <h2 className="text-xl font-bold">Application Timeline</h2>

        <div className="mt-7 space-y-7">
          {timelineSteps.map(({ label, completed, date }, index) => (
            <div key={label} className="flex gap-4">

              <div className="flex flex-col items-center">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center ${completed ? "bg-green-100 text-green-600" : "bg-slate-100 text-slate-400"}`}>
                  {completed ? <CheckCircle2 size={19} /> : <Clock size={18} />}
                </div>
                {index !== timelineSteps.length - 1 && (
                  <div className="w-px h-8 bg-slate-200 mt-2" />
                )}
              </div>

              <div>
                <p className="font-medium">{label}</p>
                <p className="text-sm text-slate-400 mt-1">{completed ? date : "Pending"}</p>
              </div>

            </div>
          ))}
        </div>
        
        {/* OUTCOME FORM */}
        {showOutcomeForm && (
          <div className="mt-8 bg-slate-50 border rounded-2xl p-5">
            <h3 className="font-bold mb-3 flex items-center gap-2">
              <Save size={18} className="text-slate-500"/>
              Record Final Outcome
            </h3>
            <textarea
              value={outcomeNote}
              onChange={(e) => setOutcomeNote(e.target.value)}
              placeholder="Any notes about the offer, feedback from rejection, etc..."
              rows={3}
              className="w-full border rounded-xl p-3 text-sm focus:border-blue-400 outline-none resize-none"
            />
            {(!app.outcomeAt || newStatus !== app.status || outcomeNote !== app.outcomeNote) && (
              <button
                onClick={handleSaveOutcome}
                disabled={savingOutcome}
                className="mt-3 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-70 flex items-center gap-2"
              >
                {savingOutcome ? <Loader2 className="animate-spin" size={16}/> : null}
                Save Outcome
              </button>
            )}
            {app.outcomeAt && newStatus === app.status && (
              <p className="text-xs text-slate-500 mt-2">Recorded on {new Date(app.outcomeAt).toLocaleDateString()}</p>
            )}
          </div>
        )}

        {/* INTERVIEW PREP */}
        {(app.status === "interviewing" || app.status === "offer" || newStatus === "interviewing") && (
          <div className="mt-8 bg-indigo-50 border border-indigo-100 rounded-2xl p-6">
            <div className="flex justify-between items-center mb-4">
              <div className="flex gap-3">
                <CalendarDays className="text-indigo-600" />
                <div>
                  <p className="font-semibold text-indigo-900">AI Interview Preparation</p>
                  <p className="text-sm text-indigo-700 mt-1">
                    Generate tailored interview questions based on the job requirements.
                  </p>
                </div>
              </div>
              <button 
                onClick={handleGeneratePrep}
                disabled={generatingPrep}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-70 flex items-center gap-2"
              >
                {generatingPrep ? <Loader2 className="animate-spin" size={16}/> : "Generate Questions"}
              </button>
            </div>
            
            {prepQuestions.length > 0 && (
              <div className="mt-6 space-y-4">
                {prepQuestions.map((q, idx) => (
                  <div key={idx} className="bg-white rounded-xl p-4 shadow-sm border border-indigo-50">
                    <h4 className="font-bold text-indigo-900 mb-2">Q: {q.question}</h4>
                    <p className="text-sm text-slate-600 leading-relaxed"><strong>Guidance:</strong> {q.guidance}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}