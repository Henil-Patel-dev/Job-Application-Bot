import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Copy, ArrowsClockwise, Spinner } from "@phosphor-icons/react";
import { getJobs } from "../services/jobService";
import { generateCoverLetter } from "../services/applicationService";

export default function CoverLetter() {
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState([]);
  const [mode, setMode] = useState("saved");
  const [selectedJob, setSelectedJob] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [customCompany, setCustomCompany] = useState("");
  const [customDescription, setCustomDescription] = useState("");
  const [tone, setTone] = useState("Professional");
  const [coverLetter, setCoverLetter] = useState("");
  const [usedProjects, setUsedProjects] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const preselectedId = searchParams.get("jobId");
    getJobs()
      .then(data => {
        setJobs(data);
        if (preselectedId && data.some(j => j._id === preselectedId)) {
          setSelectedJob(preselectedId);
        } else if (data.length > 0) {
          setSelectedJob(data[0]._id);
        }
      })
      .catch(err => setFeedback({ type: "error", text: err.message || "Failed to load jobs." }))
      .finally(() => setLoadingJobs(false));
  }, [searchParams]);

  const canGenerate = mode === "saved"
    ? !loadingJobs && Boolean(selectedJob)
    : Boolean(customTitle.trim() && customDescription.trim());

  const handleGenerate = async () => {
    if (!canGenerate) {
      setFeedback({ type: "error", text: mode === "saved" ? "Please select a job first." : "Please enter a job title and description." });
      return;
    }
    try {
      setGenerating(true);
      setFeedback(null);
      const payload = mode === "saved"
        ? { jobId: selectedJob, tone }
        : { customTitle, customCompany, customDescription, tone };
      const res = await generateCoverLetter(payload);
      setCoverLetter(res.coverLetter);
      setUsedProjects(res.usedProjects || []);
    } catch (err) {
      setFeedback({ type: "error", text: "Failed to generate cover letter: " + err.message });
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = () => {
    if (!coverLetter) return;
    navigator.clipboard.writeText(coverLetter);
    setFeedback({ type: "success", text: "Copied to clipboard!" });
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold">AI Cover Letter</h1>
      <p className="text-slate-500 mt-2">Generate a personalized cover letter for any job you're applying to.</p>
      {feedback && (
        <div className={`mt-4 p-3.5 rounded-xl border text-sm ${feedback.type === "error" ? "bg-red-50 border-red-200 text-red-700" : "bg-green-50 border-green-200 text-green-700"}`}>
          {feedback.text}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-7 mt-7">
        <div className="flex gap-2 mb-5">
          {["saved", "custom"].map(m => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition ${
                mode === m ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {m === "saved" ? "Saved Jobs" : "Custom Job"}
            </button>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {mode === "saved" ? (
            <div>
              <label className="text-sm font-semibold text-slate-700">Select Job</label>
              {loadingJobs ? (
                <div className="w-full border border-slate-200 rounded-xl p-3 mt-2 text-slate-400 bg-slate-50">Loading jobs...</div>
              ) : jobs.length === 0 ? (
                <div className="w-full border border-amber-200 rounded-xl p-3 mt-2 text-amber-700 bg-amber-50 text-sm">
                  No saved jobs found. Switch to <strong>Custom Job</strong> to paste a role.
                </div>
              ) : (
                <select
                  value={selectedJob}
                  onChange={(e) => setSelectedJob(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all"
                >
                  {jobs.map(job => (
                    <option key={job._id} value={job._id}>
                      {job.title} - {job.company}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="text-sm font-semibold text-slate-700">Job Title</label>
                <input
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g. Junior Backend Engineer"
                  className="w-full border border-slate-200 rounded-xl p-3 mt-1.5 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
                />
              </div>
              <div>
                <label className="text-sm font-semibold text-slate-700">Company</label>
                <input
                  value={customCompany}
                  onChange={(e) => setCustomCompany(e.target.value)}
                  placeholder="e.g. Acme Corp"
                  className="w-full border border-slate-200 rounded-xl p-3 mt-1.5 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-sm font-semibold text-slate-700">Tone</label>
            <select 
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all"
            >
              <option value="Professional">Professional</option>
              <option value="Friendly">Friendly</option>
              <option value="Confident">Confident</option>
              <option value="Formal">Formal</option>
            </select>
          </div>
        </div>

        {mode === "custom" && (
          <div className="mt-4">
            <label className="text-sm font-semibold text-slate-700">Job Description</label>
            <textarea
              value={customDescription}
              onChange={(e) => setCustomDescription(e.target.value)}
              placeholder="Paste the job description or key requirements..."
              rows="4"
              className="w-full border border-slate-200 rounded-xl p-3 mt-1.5 outline-none resize-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            />
          </div>
        )}

        <button 
          onClick={handleGenerate}
          disabled={!canGenerate || generating}
          className="w-full bg-indigo-600 text-white py-3 rounded-xl font-medium mt-5 hover:bg-indigo-700 transition-all disabled:opacity-70 flex justify-center items-center gap-2"
        >
          {generating ? <Spinner className="animate-spin" size={20} /> : null}
          {generating ? "Generating..." : "Generate Cover Letter"}
        </button>

        <div className="mt-7">
          <label className="text-sm font-semibold text-slate-700">Generated Cover Letter</label>
          {usedProjects.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="text-[11px] text-slate-500">Evidence retrieved:</span>
              {usedProjects.map((p) => (
                <a
                  key={p.title}
                  href={p.githubUrl || p.liveUrl || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                >
                  {p.title}
                </a>
              ))}
            </div>
          )}
          <textarea
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder="Your generated cover letter will appear here..."
            rows="12"
            className="w-full border border-slate-200 rounded-xl p-4 mt-2 outline-none leading-7 resize-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all"
          />
        </div>

        <div className="flex gap-3 mt-5">
          <button 
            onClick={handleGenerate}
            disabled={generating || !canGenerate}
            className="border border-slate-200 px-5 py-2.5 rounded-xl flex items-center gap-2 text-sm font-medium hover:bg-slate-50 transition disabled:opacity-50 text-slate-700"
          >
            <ArrowsClockwise size={16} weight="bold" /> Regenerate
          </button>
          <button 
            onClick={handleCopy}
            disabled={!coverLetter}
            className="border border-slate-200 px-5 py-2.5 rounded-xl flex items-center gap-2 text-sm font-medium hover:bg-slate-50 transition disabled:opacity-50 text-slate-700"
          >
            <Copy size={16} weight="bold" /> Copy
          </button>
        </div>
      </div>
    </div>
  );
}
