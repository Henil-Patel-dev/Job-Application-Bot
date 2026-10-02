import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { MapPin, Briefcase, IndianRupee, CheckCircle2 } from "lucide-react";
import { getJobById } from "../services/jobService";
import { applyToJob } from "../services/applicationService";

const tabs = ["Overview", "Requirements", "Company"];

export default function JobDetails() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [tab, setTab] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [applyStatus, setApplyStatus] = useState(""); // "success" | "error" | "already"
  const [applyMsg, setApplyMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    getJobById(id)
      .then(setJob)
      .catch((err) => setError(err.message))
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

  if (loading) return <div className="text-center text-slate-400 mt-20">Loading...</div>;
  if (error)   return <div className="text-center text-red-500 mt-20">{error}</div>;
  if (!job)    return null;

  const scoreColor = job.matchScore >= 80 ? "text-green-600" : job.matchScore >= 50 ? "text-yellow-500" : "text-red-500";

  return (
    <div className="max-w-6xl mx-auto">

      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-7">

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <h1 className="text-2xl font-bold">{job.title}</h1>
            <p className="text-slate-500 text-sm mt-1">{job.company}</p>
            <div className="flex flex-wrap gap-4 mt-3 text-sm text-slate-500">
              <span className="flex items-center gap-1.5"><MapPin size={15} />{job.location}</span>
              <span className="flex items-center gap-1.5"><Briefcase size={15} />{job.type}</span>
              {job.salary && <span className="flex items-center gap-1.5"><IndianRupee size={15} />{job.salary}</span>}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {job.matchScore != null && (
              <div className="flex flex-col items-end">
                <div className="flex items-center gap-1">
                  <span className={`text-2xl font-bold ${scoreColor}`}>{job.matchScore}%</span>
                  <span className="text-xs text-slate-400">AI Match</span>
                </div>
                {job.scoreRationale && (
                  <span className="text-xs italic text-slate-500 max-w-[200px] text-right mt-1">
                    {job.scoreRationale}
                  </span>
                )}
              </div>
            )}
            <div className="flex flex-col items-end gap-1">
              <button
                onClick={handleApply}
                disabled={applying || applyStatus === "success" || applyStatus === "already"}
                className="bg-blue-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-blue-700 transition disabled:opacity-50"
              >
                {applying ? "Applying..." : applyStatus === "success" || applyStatus === "already" ? "Applied ✓" : "Apply Now"}
              </button>
              {applyMsg && (
                <p className={`text-xs ${applyStatus === "success" ? "text-green-600" : "text-red-500"}`}>
                  {applyMsg}
                </p>
              )}
            </div>
          </div>
        </div>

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
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mt-5">

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 md:p-7">

          {tab === "Overview" && (
            <>
              <h2 className="font-bold text-lg mb-3">Job Description</h2>
              <p className="text-sm text-slate-600 leading-7">{job.description}</p>
            </>
          )}

          {tab === "Requirements" && (
            <>
              <h2 className="font-bold text-lg mb-3">Skills Required</h2>
              <ul className="space-y-2.5">
                {job.skills?.map((skill) => (
                  <li key={skill} className="flex gap-2.5 text-sm text-slate-600">
                    <CheckCircle2 size={17} className="text-blue-600 shrink-0 mt-0.5" />
                    {skill}
                  </li>
                ))}
              </ul>
            </>
          )}

          {tab === "Company" && (
            <>
              <h2 className="font-bold text-lg mb-3">About {job.company}</h2>
              <p className="text-sm text-slate-600 leading-7">
                {job.company} is a company with an open position for {job.title}.
              </p>
            </>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 h-fit">
          <h2 className="font-bold text-lg mb-4">Skills Required</h2>
          <div className="flex flex-wrap gap-2">
            {job.skills?.map((skill) => (
              <span key={skill} className="text-xs font-medium bg-slate-100 text-slate-700 px-3 py-1.5 rounded-full">
                {skill}
              </span>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
