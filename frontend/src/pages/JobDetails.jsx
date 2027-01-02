import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { MapPin, Briefcase, CurrencyInr, CheckCircle, ArrowUpRight, PaperPlaneTilt } from "@phosphor-icons/react";
import { getJobById } from "../services/jobService";
import { applyToJob, getMyApplications } from "../services/applicationService";
import OutreachDrawer from "../components/OutreachDrawer";

const tabs = ["Overview", "Requirements", "Company"];

export default function JobDetails() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [tab, setTab] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [applyStatus, setApplyStatus] = useState(""); 
  const [applyMsg, setApplyMsg] = useState("");
  const [error, setError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    Promise.allSettled([getJobById(id), getMyApplications()])
      .then(([jobRes, appsRes]) => {
        if (jobRes.status === "fulfilled") {
          setJob(jobRes.value);
        } else {
          setError(jobRes.reason?.message || "Failed to load job details.");
        }
        if (appsRes.status === "fulfilled" && Array.isArray(appsRes.value)) {
          const already = appsRes.value.some((a) => String(a.job?._id || a.job) === String(id));
          if (already) {
            setApplyStatus("already");
            setApplyMsg("You've already applied to this job.");
          }
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleApply = async () => {
    setApplying(true);
    setApplyStatus("");
    setApplyMsg("");
    try {
      await applyToJob(id);
      setApplyStatus("success");
      setApplyMsg("Application submitted!");
      if (job.sourceUrl) {
        window.open(job.sourceUrl, '_blank');
      }
    } catch (err) {
      if (err.message === "Already applied") {
        setApplyStatus("already");
        setApplyMsg("You've already applied to this job.");
      } else {
        setApplyStatus("error");
        setApplyMsg(err.message || "Failed to apply.");
      }
    } finally {
      setApplying(false);
    }
  };

  if (loading) return (
    <div className="max-w-6xl mx-auto space-y-5 animate-pulse">
      <div className="h-40 bg-white border border-slate-200 rounded-2xl p-6" />
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 h-96 bg-white border border-slate-200 rounded-2xl" />
        <div className="h-48 bg-white border border-slate-200 rounded-2xl" />
      </div>
    </div>
  );

  if (error) return (
    <div className="max-w-6xl mx-auto p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
      Failed to load job details: {error}
    </div>
  );
  if (!job) return null;

  const scoreColor = (job.matchScore ?? 0) >= 70 ? "text-green-600" : (job.matchScore ?? 0) >= 40 ? "text-amber-600" : "text-slate-500";

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">

      {/* ── Header Card ── */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex-1">
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">{job.title}</h1>
            <div className="flex items-center gap-2.5 mt-1">
              <p className="text-indigo-600 font-medium text-sm">{job.company}</p>
              {job.source && (
                <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full capitalize ${['greenhouse', 'lever'].includes(job.source) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                  {job.source}
                </span>
              )}
            </div>
            
            <div className="flex flex-wrap gap-x-5 gap-y-2 mt-4 text-sm text-slate-500">
              {job.location && (
                <span className="flex items-center gap-1.5">
                  <MapPin size={16} className="text-slate-400" /> {job.location}
                </span>
              )}
              {job.type && (
                <span className="flex items-center gap-1.5">
                  <Briefcase size={16} className="text-slate-400" /> {job.type}
                </span>
              )}
              {job.salary && (
                <span className="flex items-center gap-1.5">
                  <CurrencyInr size={16} className="text-slate-400" /> {job.salary}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col md:items-end gap-4 shrink-0">
            {job.matchScore != null && (
              <div className="flex flex-col md:items-end gap-1">
                <div className="flex items-baseline gap-1.5">
                  <span className={`text-3xl font-bold tracking-tight ${scoreColor}`} style={{ fontFamily: "var(--font-mono)" }}>
                    {job.matchScore}%
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Match</span>
                </div>
                {job.scoreRationale && (
                  <p className="text-xs text-slate-500 max-w-[240px] md:text-right leading-relaxed">
                    {job.scoreRationale}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 w-full md:w-auto mt-2 md:mt-0">
              <button
                onClick={handleApply}
                disabled={applying || applyStatus === "success" || applyStatus === "already"}
                className="
                  bg-indigo-600 text-white px-8 py-3 rounded-xl font-semibold text-sm
                  hover:bg-indigo-700
                  active:scale-[0.98] active:bg-indigo-800
                  transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed
                  flex items-center justify-center gap-2
                "
              >
                {applying ? "Applying..." : applyStatus === "success" || applyStatus === "already" ? "Applied ✓" : "Apply Now"}
              </button>
              {applyMsg && (
                <p className={`text-xs text-center md:text-right font-medium ${applyStatus === "success" || applyStatus === "already" ? "text-green-600" : "text-red-500"}`}>
                  {applyMsg}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ── Tabs ── */}
        <div className="flex gap-1 mt-8 border-b border-slate-200 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`
                px-5 py-3 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors
                ${tab === t ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"}
              `}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* ── Body ── */}
      <div className="grid lg:grid-cols-3 gap-5">
        
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
          {tab === "Overview" && (
            <div className="animate-in fade-in duration-300">
              <h2 className="font-bold text-lg text-slate-900 mb-4">Job Description</h2>
              <div className="text-sm text-slate-600 leading-loose whitespace-pre-wrap">
                {job.description || "No description provided."}
              </div>
            </div>
          )}

          {tab === "Requirements" && (
            <div className="animate-in fade-in duration-300">
              <h2 className="font-bold text-lg text-slate-900 mb-4">Skills Required</h2>
              {job.skills?.length > 0 ? (
                <ul className="space-y-3">
                  {job.skills.map((skill) => (
                    <li key={skill} className="flex gap-3 text-sm text-slate-700 items-start">
                      <CheckCircle size={18} weight="fill" className="text-indigo-600 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{skill}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">No specific skills listed.</p>
              )}
            </div>
          )}

          {tab === "Company" && (
            <div className="animate-in fade-in duration-300">
              <h2 className="font-bold text-lg text-slate-900 mb-4">About {job.company}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {job.company} is an active employer seeking candidates for the {job.title} role.
              </p>
            </div>
          )}
        </div>

        {/* ── Sidebar ── */}
        <div className="flex flex-col gap-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_1px_3px_rgba(15,23,42,0.06)] h-fit space-y-3">
            <h2 className="font-bold text-base text-slate-900">Outreach</h2>
            <p className="text-xs text-slate-500">
              Generate a fact-checked cold email using your resume skills &amp; pinned hackathon projects.
            </p>
            <button
              onClick={() => setDrawerOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-sm font-semibold hover:bg-indigo-100 transition-colors"
            >
              <PaperPlaneTilt size={16} weight="bold" />
              Cold Mail
            </button>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_1px_3px_rgba(15,23,42,0.06)] h-fit space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold text-base text-slate-900">ATS Keyword Gap</h2>
              <span className="text-xs font-semibold font-mono tabular-nums px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {typeof job.matchScore === "number" ? `${job.matchScore}%` : "No CV"}
              </span>
            </div>
            {(job.matchedSkills || []).length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-green-700">Matched ({job.matchedSkills.length})</p>
                <div className="flex flex-wrap gap-1.5">
                  {job.matchedSkills.map((skill) => (
                    <span key={skill} className="text-xs font-medium bg-green-50 text-green-700 px-2.5 py-1 rounded-lg border border-green-200">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {(job.missingSkills || []).length > 0 ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium text-amber-700">Missing ({job.missingSkills.length})</p>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(job.missingSkills.join(", "))}
                    className="text-[11px] font-medium text-indigo-600 hover:underline"
                  >
                    Copy missing
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {job.missingSkills.map((skill) => (
                    <span key={skill} className="text-xs font-medium bg-amber-50 text-amber-800 px-2.5 py-1 rounded-lg border border-amber-200">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            ) : !(job.skills?.length) ? (
              <span className="text-sm text-slate-500">Not specified</span>
            ) : null}
          </div>
        </div>

      </div>
      <OutreachDrawer
        target={drawerOpen ? {
          jobId: job._id,
          companyName: job.company,
          role: job.title,
          techStack: (job.skills || []).join(", "),
        } : null}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
