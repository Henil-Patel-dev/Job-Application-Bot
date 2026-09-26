import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  BriefcaseBusiness, Send, MessageSquare, Trophy, ArrowUpRight,
} from "lucide-react";
import { getJobs } from "../services/jobService";
import { getMyApplications } from "../services/applicationService";

export default function Dashboard() {
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  const userName = localStorage.getItem("userName") || "there";

  useEffect(() => {
    Promise.allSettled([getJobs(), getMyApplications()])
      .then(([jobsResult, appsResult]) => {
        if (jobsResult.status === "fulfilled") setJobs(jobsResult.value);
        if (appsResult.status === "fulfilled") setApplications(appsResult.value);
      })
      .finally(() => setLoading(false));
  }, []);

  const topJobs = [...jobs]
    .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
    .slice(0, 3);

  const avgScore = topJobs.length
    ? Math.round(topJobs.reduce((s, j) => s + (j.matchScore ?? 0), 0) / topJobs.length)
    : 0;

  const circumference = 2 * Math.PI * 46;
  const offset = circumference - (avgScore / 100) * circumference;

  const stats = [
    { title: "Jobs Matched",  value: jobs.length,                                                             change: "Live data",      icon: BriefcaseBusiness, iconBg: "bg-blue-50 text-blue-600" },
    { title: "Applications",  value: applications.length,                                                     change: "Total applied",  icon: Send,              iconBg: "bg-indigo-50 text-indigo-600" },
    { title: "In Review",     value: applications.filter((a) => a.status === "in review").length,             change: "Being reviewed", icon: MessageSquare,     iconBg: "bg-green-50 text-green-600" },
    { title: "Offers",        value: applications.filter((a) => a.status === "offer").length,                 change: "Congratulations", icon: Trophy,           iconBg: "bg-orange-50 text-orange-600" },
  ];

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">

      <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Welcome back, {userName}!</h1>
          <p className="text-slate-500 mt-1 text-sm">Here's what's happening with your job search.</p>
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <StatCard key={s.title} {...s} loading={loading} />
        ))}
      </div>

      <div className="grid lg:grid-cols-4 gap-5">

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-lg">AI Recommended Jobs</h2>
            <Link to="/jobs" className="text-sm text-blue-600 font-medium flex items-center gap-1 hover:underline">
              View all <ArrowUpRight size={15} />
            </Link>
          </div>

          {loading && <p className="text-sm text-slate-400">Loading...</p>}

          {!loading && topJobs.length === 0 && (
            <p className="text-sm text-slate-400">No jobs yet. Jobs will appear here once the database is seeded.</p>
          )}

          <div className="space-y-3">
            {topJobs.map((job) => (
              <Link
                key={job._id}
                to={`/jobs/${job._id}`}
                className="flex items-center justify-between gap-4 p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/40 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 shrink-0 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center font-bold">
                    {job.company?.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{job.title}</p>
                    <p className="text-xs text-slate-500">{job.company}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-green-600 bg-green-50 px-2.5 py-1 rounded-full shrink-0">
                  {job.matchScore ?? "--"}% match
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col items-center text-center">
          <h2 className="font-bold text-lg self-start mb-2">Your AI Match Score</h2>
          <div className="relative w-32 h-32 my-3">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="46" fill="none" stroke="#eef2f7" strokeWidth="8" />
              <circle cx="50" cy="50" r="46" fill="none" stroke="#16a34a" strokeWidth="8" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-3xl font-bold text-slate-800">{loading ? "..." : `${avgScore}%`}</span>
            </div>
          </div>
          <p className="text-sm font-medium text-green-600">
            {avgScore >= 70 ? "Great match!" : avgScore > 0 ? "Keep improving!" : "Upload your resume"}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="font-bold text-lg mb-5">Application Pipeline</h2>
          <div className="space-y-3">
            {[
              { label: "Applied",    count: applications.filter((a) => a.status === "applied").length,    color: "bg-blue-500" },
              { label: "In Review",  count: applications.filter((a) => a.status === "in review").length,  color: "bg-yellow-400" },
              { label: "Offers",     count: applications.filter((a) => a.status === "offer").length,      color: "bg-green-500" },
              { label: "Rejected",   count: applications.filter((a) => a.status === "rejected").length,   color: "bg-red-400" },
            ].map(({ label, count, color }) => (
              <div key={label} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${color}`} />
                  <span className="text-slate-600">{label}</span>
                </div>
                <span className="font-semibold">{loading ? "..." : count}</span>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}

function StatCard({ title, value, change, icon: Icon, iconBg, loading }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${iconBg}`}>
          <Icon size={20} />
        </div>
        <div className="min-w-0">
          <h2 className="text-2xl font-bold leading-tight">{loading ? "..." : value}</h2>
          <p className="text-xs font-medium text-slate-500 truncate">{title}</p>
        </div>
      </div>
      <p className="text-xs text-slate-400 font-medium mt-3">{change}</p>
    </div>
  );
}
