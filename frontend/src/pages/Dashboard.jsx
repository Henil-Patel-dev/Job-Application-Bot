import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Suitcase,
  PaperPlaneRight,
  Chats,
  Trophy,
  ArrowUpRight,
  X,
  Warning,
} from "@phosphor-icons/react";
import { getJobs } from "../services/jobService";
import { getMyApplications } from "../services/applicationService";
import { getMyResume } from "../services/resumeService";
import { getMyProfile } from "../services/userService";

function Skeleton({ className = "" }) {
  return <div className={`animate-pulse bg-slate-200 rounded-lg ${className}`} aria-hidden="true" />;
}

function StatCard({ title, value, change, icon: Icon, accentClasses, loading, to }) {
  return (
    <Link
      to={to}
      className="block bg-white border border-slate-200 rounded-2xl p-5 shadow-[0_1px_3px_rgba(15,23,42,0.06)] hover:border-indigo-200 hover:shadow-[0_4px_12px_rgba(79,70,229,0.08)] transition-all duration-200"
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
      <p className="mt-3 text-xs font-medium text-slate-600">{title}</p>
      <p className="mt-0.5 text-xs text-slate-400">{change}</p>
    </Link>
  );
}

function MatchRing({ score, loading, hasResume }) {
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const numeric = typeof score === "number" ? score : 0;
  const offset = circumference - (numeric / 100) * circumference;

  const ringColor = !hasResume ? "#cbd5e1" : numeric >= 80 ? "#16a34a" : numeric >= 50 ? "#4f46e5" : "#94a3b8";
  const label = !hasResume
    ? "Cold start · upload resume"
    : numeric >= 80
      ? "Strong fit"
      : numeric >= 50
        ? "Moderate fit"
        : "Low skill overlap";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-28 h-28">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle
            cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="8"
            strokeDasharray={!hasResume ? "6 6" : undefined}
          />
          {!loading && hasResume && typeof score === "number" && (
            <circle
              cx="50" cy="50" r={r} fill="none" stroke={ringColor} strokeWidth="8"
              strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset}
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
              {hasResume && typeof score === "number" ? `${numeric}%` : "—"}
            </span>
          )}
        </div>
      </div>
      <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
        {loading ? "..." : label}
      </span>
    </div>
  );
}

const PIPELINE = [
  { label: "Applied",      statusKey: "applied",      dot: "bg-sky-400" },
  { label: "In Review",    statusKey: "in review",    dot: "bg-amber-400" },
  { label: "Interviewing", statusKey: "interviewing", dot: "bg-indigo-500" },
  { label: "Offers",       statusKey: "offer",        dot: "bg-green-500" },
  { label: "Rejected",     statusKey: "rejected",     dot: "bg-red-400" },
  { label: "No Response",  statusKey: "no response",  dot: "bg-slate-400" },
];

function PipelineItem({ label, count, dot, statusKey, loading }) {
  return (
    <Link
      to={`/applications?status=${encodeURIComponent(statusKey)}`}
      className="flex items-center justify-between py-2.5 border-b border-slate-100 last:border-0 hover:bg-slate-50 px-1.5 -mx-1.5 rounded-lg transition-colors"
    >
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
    </Link>
  );
}

function JobRow({ job }) {
  const initials = job.company?.charAt(0)?.toUpperCase() || "?";
  const hasScore = typeof job.matchScore === "number";
  const badgeClass = !hasScore
    ? "bg-white text-slate-500 border-dashed border-slate-300"
    : job.matchScore >= 80
      ? "bg-green-50 text-green-700 border-green-200"
      : job.matchScore >= 50
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-slate-100 text-slate-600 border-slate-200";
  return (
    <Link
      to={`/jobs/${job._id}`}
      className="flex items-center justify-between gap-4 p-3 rounded-xl border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/30 transition-all duration-150 group"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 shrink-0 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center font-bold text-sm">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-sm text-slate-800 truncate group-hover:text-indigo-700 transition-colors">
            {job.title}
          </p>
          <p className="text-xs text-slate-400 truncate">
            {job.company}{job.location ? ` · ${job.location}` : ""}{job.type ? ` · ${job.type}` : ""}
          </p>
        </div>
      </div>
      <span
        className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full border ${badgeClass}`}
        style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
      >
        {hasScore ? `${job.matchScore}%` : "Est."}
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

export default function Dashboard() {
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [hasResume, setHasResume] = useState(false);
  const [autoActive, setAutoActive] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);

  const userName = localStorage.getItem("userName") || "there";
  const firstName = userName.split(" ")[0];

  useEffect(() => {
    Promise.allSettled([getJobs({ strict: true }), getMyApplications(), getMyResume(), getMyProfile()])
      .then(([jobsRes, appsRes, resumeRes, profRes]) => {
        if (jobsRes.status === "fulfilled") setJobs(jobsRes.value);
        if (appsRes.status === "fulfilled") setApplications(appsRes.value);
        if (resumeRes.status === "fulfilled" && resumeRes.value?.skills?.length > 0) setHasResume(true);
        if (profRes.status === "fulfilled") setAutoActive(!!profRes.value?.autoApply?.active);
        if (jobsRes.status === "rejected" && appsRes.status === "rejected") {
          setLoadError("Unable to load dashboard data. Please refresh.");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const topJobs = [...jobs]
    .sort((a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1))
    .slice(0, 4);

  const scoredTop = topJobs.filter((j) => typeof j.matchScore === "number");
  const avgScore = hasResume && scoredTop.length
    ? Math.round(scoredTop.reduce((s, j) => s + j.matchScore, 0) / scoredTop.length)
    : null;

  const stats = [
    {
      title: "Eligible jobs",
      value: jobs.length,
      change: "Strict-fit filtered",
      icon: Suitcase,
      accentClasses: "bg-indigo-50 text-indigo-600",
      to: "/jobs",
    },
    {
      title: "Applications",
      value: applications.length,
      change: "Total submitted",
      icon: PaperPlaneRight,
      accentClasses: "bg-sky-50 text-sky-600",
      to: "/applications",
    },
    {
      title: "In review",
      value: applications.filter((a) => a.status === "in review").length,
      change: "Being reviewed",
      icon: Chats,
      accentClasses: "bg-amber-50 text-amber-600",
      to: "/applications?status=in%20review",
    },
    {
      title: "Offers",
      value: applications.filter((a) => a.status === "offer").length,
      change: "View pipeline",
      icon: Trophy,
      accentClasses: "bg-green-50 text-green-600",
      to: "/applications?status=offer",
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">
      {/* ── Page header + Auto Apply status pill ── */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
              Welcome back, {firstName}
            </h1>
            <Link
              to="/auto-apply"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                autoActive
                  ? "bg-green-50 text-green-700 border-green-200"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${autoActive ? "bg-green-500 animate-pulse" : "bg-slate-400"}`} />
              Auto Apply: {autoActive ? "Active" : "Paused"}
            </Link>
          </div>
          <p className="text-slate-500 mt-1.5 text-sm">
            Actionable matches, pipeline health, and outreach in one place.
          </p>
        </div>
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
        >
          Browse all jobs <ArrowUpRight size={16} weight="bold" />
        </Link>
      </section>

      {/* ── Contextual setup banner (cold start) ── */}
      {!loading && !hasResume && !bannerDismissed && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-900 min-w-0">
            <Warning size={18} weight="fill" className="text-amber-600 shrink-0" />
            <span className="truncate">
              <strong>Setup incomplete:</strong>{" "}
              <Link to="/resume" className="underline font-semibold">Upload resume</Link> for real skill scoring, then set{" "}
              <Link to="/preferences" className="underline font-semibold">preferences</Link>.
            </span>
          </div>
          <button onClick={() => setBannerDismissed(true)} aria-label="Dismiss setup banner" className="p-1 text-amber-700 hover:bg-amber-100 rounded-lg">
            <X size={16} />
          </button>
        </div>
      )}

      {loadError && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {loadError}
        </div>
      )}

      {/* ── Actionable KPI row ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <StatCard key={s.title} {...s} loading={loading} />
        ))}
      </div>

      {/* ── Main panels ── */}
      <div className="grid lg:grid-cols-4 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-semibold text-base text-slate-800">Top eligible roles</h2>
            <Link to="/jobs" className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 transition-colors">
              View all <ArrowUpRight size={14} weight="bold" />
            </Link>
          </div>
          <div className="space-y-2">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => <JobRowSkeleton key={i} />)
              : topJobs.length === 0
                ? (
                  <div className="text-center py-8">
                    <p className="text-sm font-medium text-slate-600">No strict-fit jobs yet</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Check <Link to="/jobs" className="text-indigo-600 underline">all scraped jobs</Link> or <Link to="/companies" className="text-indigo-600 underline">Surat Companies</Link>.
                    </p>
                  </div>
                )
                : topJobs.map((job) => <JobRow key={job._id} job={job} />)
            }
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_1px_3px_rgba(15,23,42,0.06)] flex flex-col gap-5">
          <h2 className="font-semibold text-base text-slate-800">Your match score</h2>
          <div className="flex flex-col items-center justify-center flex-1">
            <MatchRing score={avgScore} loading={loading} hasResume={hasResume} />
          </div>
          <p className="text-xs text-slate-400 text-center leading-relaxed">
            {hasResume
              ? "Weighted across top eligible roles with hard-gate blockers applied."
              : "Upload a resume with parsed skills to unlock real match scoring."}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
          <h2 className="font-semibold text-base text-slate-800 mb-4">Application pipeline</h2>
          <div>
            {PIPELINE.map(({ label, statusKey, dot }) => (
              <PipelineItem
                key={label}
                label={label}
                statusKey={statusKey}
                count={applications.filter((a) => a.status === statusKey).length}
                dot={dot}
                loading={loading}
              />
            ))}
          </div>
          <Link to="/auto-apply" className="mt-4 block text-center text-xs font-medium text-indigo-600 hover:text-indigo-800">
            Needs manual action? Open Auto Apply →
          </Link>
        </div>
      </div>
    </div>
  );
}
