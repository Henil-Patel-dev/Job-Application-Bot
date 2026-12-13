import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Suitcase,
  PaperPlaneRight,
  Chats,
  Trophy,
  ArrowUpRight,
} from "@phosphor-icons/react";
import { getJobs } from "../services/jobService";
import { getMyApplications } from "../services/applicationService";
import { getMyResume } from "../services/resumeService";

/* ── Skeleton primitive ─────────────────────────────────────────────────── */
function Skeleton({ className = "" }) {
  return (
    <div
      className={`animate-pulse bg-slate-200 rounded-lg ${className}`}
      aria-hidden="true"
    />
  );
}

/* ── StatCard ────────────────────────────────────────────────────────────── */
function StatCard({ title, value, change, icon: Icon, accentClasses, loading }) {
  return (
    <div
      className="
        bg-white border border-slate-200 rounded-2xl p-5
        shadow-[0_1px_3px_rgba(15,23,42,0.06)]
        hover:border-indigo-200 hover:shadow-[0_4px_12px_rgba(79,70,229,0.08)]
        transition-all duration-200
      "
    >
      <div className="flex items-start justify-between gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${accentClasses}`}>
          <Icon size={20} weight="fill" />
        </div>
        {loading ? (
          <Skeleton className="h-7 w-12 rounded-md" />
        ) : (
          <span
            className="text-2xl font-bold tracking-tight text-slate-900"
            style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
          >
            {value}
          </span>
        )}
      </div>
      <p className="mt-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">{title}</p>
      <p className="mt-0.5 text-xs text-slate-400">{change}</p>
    </div>
  );
}

/* ── MatchRing ───────────────────────────────────────────────────────────── */
function MatchRing({ score, loading, hasResume }) {
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (score / 100) * circumference;

  const ringColor =
    score >= 70 ? "#4f46e5" : score >= 40 ? "#818cf8" : "#94a3b8";
  const label = !hasResume
    ? "Upload your resume"
    : score >= 70
      ? "Strong match"
      : score >= 40
        ? "Developing"
        : "Low skill overlap";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-28 h-28">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="8" />
          {!loading && (
            <circle
              cx="50" cy="50" r={r}
              fill="none"
              stroke={ringColor}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              style={{ transition: "stroke-dashoffset 0.6s ease" }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          {loading ? (
            <Skeleton className="h-8 w-10 rounded" />
          ) : (
            <span
              className="text-2xl font-bold text-slate-800"
              style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
            >
              {score}%
            </span>
          )}
        </div>
      </div>
      <span
        className="text-xs font-medium px-2.5 py-1 rounded-full"
        style={{
          color: score >= 70 ? "#4338ca" : score >= 40 ? "#4f46e5" : "#64748b",
          background: score >= 70 ? "#e0e7ff" : score >= 40 ? "#eef2ff" : "#f1f5f9",
        }}
      >
        {loading ? "..." : label}
      </span>
    </div>
  );
}

/* ── PipelineBar ─────────────────────────────────────────────────────────── */
const PIPELINE = [
  { label: "Applied",      statusKey: "applied",     dot: "bg-sky-400" },
  { label: "In Review",    statusKey: "in review",   dot: "bg-amber-400" },
  { label: "Interviewing", statusKey: "interviewing", dot: "bg-indigo-500" },
  { label: "Offers",       statusKey: "offer",       dot: "bg-green-500" },
  { label: "Rejected",     statusKey: "rejected",    dot: "bg-red-400" },
  { label: "No Response",  statusKey: "no response", dot: "bg-slate-400" },
];

function PipelineItem({ label, count, dot, loading }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-slate-100 last:border-0">
      <div className="flex items-center gap-2.5">
        <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
        <span className="text-sm text-slate-600">{label}</span>
      </div>
      {loading ? (
        <Skeleton className="h-4 w-6 rounded" />
      ) : (
        <span
          className="text-sm font-semibold text-slate-800"
          style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
        >
          {count}
        </span>
      )}
    </div>
  );
}

/* ── JobRow ──────────────────────────────────────────────────────────────── */
function JobRow({ job }) {
  const initials = job.company?.charAt(0)?.toUpperCase() || "?";
  const score = job.matchScore ?? 0;
  const badgeClass =
    score >= 75
      ? "bg-green-50 text-green-700 border-green-200"
      : score >= 50
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-slate-100 text-slate-600 border-slate-200";
  return (
    <Link
      to={`/jobs/${job._id}`}
      className="
        flex items-center justify-between gap-4 p-3 rounded-xl
        border border-slate-100
        hover:border-indigo-200 hover:bg-indigo-50/30
        transition-all duration-150
        group
      "
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 shrink-0 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center font-bold text-sm">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-sm text-slate-800 truncate group-hover:text-indigo-700 transition-colors">
            {job.title}
          </p>
          <p className="text-xs text-slate-400 truncate">{job.company}</p>
        </div>
      </div>
      <span className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full border ${badgeClass}`}>
        {job.matchScore ?? "--"}%
      </span>
    </Link>
  );
}

function JobRowSkeleton() {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-100">
      <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
      <div className="flex-1 space-y-1.5">
        <Skeleton className="h-3.5 w-36 rounded" />
        <Skeleton className="h-3 w-24 rounded" />
      </div>
      <Skeleton className="h-6 w-14 rounded-full shrink-0" />
    </div>
  );
}

/* ── Dashboard ───────────────────────────────────────────────────────────── */
export default function Dashboard() {
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [hasResume, setHasResume] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);

  const userName = localStorage.getItem("userName") || "there";
  const firstName = userName.split(" ")[0];

  useEffect(() => {
    Promise.allSettled([getJobs(), getMyApplications(), getMyResume()])
      .then(([jobsResult, appsResult, resumeResult]) => {
        if (jobsResult.status === "fulfilled") setJobs(jobsResult.value);
        if (appsResult.status === "fulfilled") setApplications(appsResult.value);
        if (resumeResult.status === "fulfilled" && resumeResult.value) setHasResume(true);
        if (jobsResult.status === "rejected" && appsResult.status === "rejected") {
          setLoadError("Unable to load dashboard data. Please refresh.");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const topJobs = [...jobs]
    .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
    .slice(0, 4);

  const avgScore = topJobs.length
    ? Math.round(topJobs.reduce((s, j) => s + (j.matchScore ?? 0), 0) / topJobs.length)
    : 0;

  const stats = [
    {
      title: "Jobs Matched",
      value: jobs.length,
      change: "From live scraper",
      icon: Suitcase,
      accentClasses: "bg-indigo-50 text-indigo-600",
    },
    {
      title: "Applications",
      value: applications.length,
      change: "Total submitted",
      icon: PaperPlaneRight,
      accentClasses: "bg-sky-50 text-sky-600",
    },
    {
      title: "In Review",
      value: applications.filter((a) => a.status === "in review").length,
      change: "Being reviewed",
      icon: Chats,
      accentClasses: "bg-amber-50 text-amber-600",
    },
    {
      title: "Offers",
      value: applications.filter((a) => a.status === "offer").length,
      change: "Congratulations",
      icon: Trophy,
      accentClasses: "bg-green-50 text-green-600",
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">

      {/* ── Page header ── */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Welcome back, {firstName}
          </h1>
          <p className="text-slate-500 mt-1.5 text-sm">
            Here's your autonomous job search at a glance.
          </p>
        </div>
        <Link
          to="/jobs"
          className="
            inline-flex items-center gap-1.5
            text-sm font-medium text-indigo-600
            hover:text-indigo-800
            transition-colors
          "
        >
          Browse all jobs <ArrowUpRight size={16} weight="bold" />
        </Link>
      </section>

      {/* ── Stat row ── */}
      {loadError && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {loadError}
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <StatCard key={s.title} {...s} loading={loading} />
        ))}
      </div>

      {/* ── Main panels ── */}
      <div className="grid lg:grid-cols-4 gap-5">

        {/* AI Recommended Jobs — 2 cols */}
        <div
          className="
            lg:col-span-2
            bg-white border border-slate-200 rounded-2xl p-6
            shadow-[0_1px_3px_rgba(15,23,42,0.06)]
          "
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-semibold text-base text-slate-800">AI recommended jobs</h2>
            <Link
              to="/jobs"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 transition-colors"
            >
              View all <ArrowUpRight size={14} weight="bold" />
            </Link>
          </div>

          <div className="space-y-2">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => <JobRowSkeleton key={i} />)
              : topJobs.length === 0
                ? (
                  <div className="text-center py-8">
                    <p className="text-sm font-medium text-slate-500">No jobs yet</p>
                    <p className="text-xs text-slate-400 mt-1">Jobs appear once the scraper runs and you upload a resume.</p>
                  </div>
                )
                : topJobs.map((job) => <JobRow key={job._id} job={job} />)
            }
          </div>
        </div>

        {/* Match Score ring — 1 col */}
        <div
          className="
            bg-white border border-slate-200 rounded-2xl p-6
            shadow-[0_1px_3px_rgba(15,23,42,0.06)]
            flex flex-col gap-5
          "
        >
          <h2 className="font-semibold text-base text-slate-800">Your match score</h2>
          <div className="flex flex-col items-center justify-center flex-1">
            <MatchRing score={avgScore} loading={loading} hasResume={hasResume} />
          </div>
          <p className="text-xs text-slate-400 text-center leading-relaxed">
            Average across your top matched jobs. Upload a resume to improve it.
          </p>
        </div>

        {/* Application pipeline — 1 col */}
        <div
          className="
            bg-white border border-slate-200 rounded-2xl p-6
            shadow-[0_1px_3px_rgba(15,23,42,0.06)]
          "
        >
          <h2 className="font-semibold text-base text-slate-800 mb-4">Application pipeline</h2>
          <div>
            {PIPELINE.map(({ label, statusKey, dot }) => (
              <PipelineItem
                key={label}
                label={label}
                count={applications.filter((a) => a.status === statusKey).length}
                dot={dot}
                loading={loading}
              />
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
