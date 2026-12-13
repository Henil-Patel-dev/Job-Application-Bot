import { MapPin, Suitcase, CurrencyInr, ArrowUpRight } from "@phosphor-icons/react";
import { Link } from "react-router-dom";

export default function JobCard({ job }) {
  const initials = job.company?.charAt(0)?.toUpperCase() || "?";

  // Score colour — single accent family, never mixing green + blue + indigo
  const scoreColor =
    (job.matchScore ?? 0) >= 70
      ? "bg-green-50 text-green-700 border-green-200"
      : (job.matchScore ?? 0) >= 40
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-slate-100 text-slate-500 border-slate-200";

  return (
    <div
      className="
        bg-white border border-slate-200 rounded-2xl p-5
        shadow-[0_1px_3px_rgba(15,23,42,0.06)]
        hover:border-indigo-200 hover:shadow-[0_4px_12px_rgba(79,70,229,0.08)]
        transition-all duration-200
        flex flex-col gap-4
      "
    >
      {/* ── Header row ── */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-3 min-w-0">
          {/* Company avatar */}
          <div className="w-10 h-10 shrink-0 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold text-sm">
            {initials}
          </div>
          <div className="min-w-0 pt-0.5">
            <div className="flex items-center gap-2">
              <p className="text-xs font-medium text-indigo-600 truncate">{job.company}</p>
              {job.source && (
                <span className={`shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full capitalize ${['greenhouse', 'lever'].includes(job.source) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                  {job.source}
                </span>
              )}
            </div>
            <h3 className="font-semibold text-sm text-slate-800 mt-0.5 truncate">{job.title}</h3>
          </div>
        </div>

        {/* Match score */}
        <div className="shrink-0 text-right">
          <span
            className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full border ${scoreColor}`}
            style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
          >
            {job.matchScore ?? "--"}%
          </span>
          <p className="text-[10px] text-slate-400 mt-1">AI Match</p>
        </div>
      </div>

      {/* ── Meta row ── */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        {job.location && (
          <span className="flex items-center gap-1">
            <MapPin size={13} weight="fill" className="text-slate-400" />
            {job.location}
          </span>
        )}
        {job.type && (
          <span className="flex items-center gap-1">
            <Suitcase size={13} weight="fill" className="text-slate-400" />
            {job.type}
          </span>
        )}
        {job.salary && (
          <span className="flex items-center gap-1">
            <CurrencyInr size={13} weight="bold" className="text-slate-400" />
            {job.salary}
          </span>
        )}
      </div>

      {/* ── Skills ── */}
      {job.skills?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {job.skills.slice(0, 5).map((skill) => (
            <span
              key={skill}
              className="text-[11px] bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium"
            >
              {skill}
            </span>
          ))}
          {job.skills.length > 5 && (
            <span className="text-[11px] text-slate-400 px-2 py-1">
              +{job.skills.length - 5} more
            </span>
          )}
        </div>
      )}

      {/* ── Actions ── */}
      <div className="flex gap-2 mt-auto pt-1">
        <Link
          to={`/jobs/${job._id}`}
          className="
            flex-1 text-center
            bg-indigo-600 text-white py-2.5 rounded-xl text-xs font-semibold
            hover:bg-indigo-700
            active:scale-[0.98] active:bg-indigo-800
            transition-all duration-150
          "
        >
          View job
        </Link>

        {job.sourceUrl && (
          <a
            href={job.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open original posting"
            className="
              px-3 border border-slate-200 rounded-xl text-slate-500
              hover:bg-slate-50 hover:border-slate-300
              active:scale-[0.98]
              transition-all duration-150
              flex items-center
            "
          >
            <ArrowUpRight size={17} weight="bold" />
          </a>
        )}
      </div>
    </div>
  );
}