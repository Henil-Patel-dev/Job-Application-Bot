import { MapPin, Suitcase, CurrencyInr, ArrowUpRight, Clock, BookmarkSimple, EyeSlash } from "@phosphor-icons/react";
import { Link } from "react-router-dom";

function relativeAge(dateStr) {
  if (!dateStr) return "";
  const ms = Date.now() - new Date(dateStr).getTime();
  if (Number.isNaN(ms) || ms < 0) return "";
  const days = Math.floor(ms / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "1d ago";
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export default function JobCard({ job, onSave, onHide }) {
  const initials = job.company?.charAt(0)?.toUpperCase() || "?";
  const hasScore = typeof job.matchScore === "number";
  const score = hasScore ? job.matchScore : null;
  const blocked = job.strictEligible === false;
  const age = relativeAge(job.postedAt || job.scrapedAt);

  const scoreColor = !hasScore
    ? "bg-white text-slate-500 border-dashed border-slate-300"
    : blocked
      ? "bg-red-50 text-red-700 border-red-200"
      : score >= 80
        ? "bg-green-50 text-green-700 border-green-200"
        : score >= 50
          ? "bg-amber-50 text-amber-700 border-amber-200"
          : "bg-slate-100 text-slate-600 border-slate-200";

  const tooltip = !hasScore
    ? job.matchState === "cold_start"
      ? "Upload a resume to compute real skill match"
      : "No required skills extracted yet"
    : [
        job.matchedSkills?.length ? `Matched: ${job.matchedSkills.join(", ")}` : "",
        job.missingSkills?.length ? `Missing: ${job.missingSkills.join(", ")}` : "",
        job.fitReasons?.length ? `Blocker: ${job.fitReasons.join("; ")}` : "",
      ].filter(Boolean).join(" | ");

  return (
    <div
      className="
        bg-white border border-slate-200 rounded-2xl p-5
        shadow-[0_1px_3px_rgba(15,23,42,0.06)]
        hover:border-indigo-200 hover:shadow-[0_4px_12px_rgba(79,70,229,0.08)]
        transition-all duration-200
        flex flex-col gap-3.5
      "
    >
      {/* ── Header row ── */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex gap-3 min-w-0">
          <div className="w-10 h-10 shrink-0 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold text-sm">
            {initials}
          </div>
          <div className="min-w-0 pt-0.5">
            <div className="flex items-center gap-2">
              <p className="text-xs font-medium text-indigo-600 truncate">{job.company}</p>
              {job.source && (
                <span className={`shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full capitalize ${["greenhouse", "lever", "surat-it-db"].includes(job.source) ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-600"}`}>
                  {job.source}
                </span>
              )}
            </div>
            <h3 className="font-semibold text-sm text-slate-900 mt-0.5 truncate">{job.title}</h3>
          </div>
        </div>

        {/* Explainable match score */}
        <div className="shrink-0 text-right" title={tooltip}>
          <span
            className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full border ${scoreColor}`}
            style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
          >
            {hasScore ? `${score}%` : "Est."}
          </span>
          <p className="text-[10px] text-slate-400 mt-1">
            {!hasScore ? "No CV" : blocked ? "Filtered" : "Fit"}
          </p>
        </div>
      </div>

      {/* ── Compact metadata row ── */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        {job.location && (
          <span className="inline-flex items-center gap-1 min-w-0 truncate max-w-[180px]">
            <MapPin size={12} weight="fill" className="text-slate-400 shrink-0" />
            <span className="truncate">{job.location}</span>
          </span>
        )}
        {job.type && (
          <span className="inline-flex items-center gap-1">
            <Suitcase size={12} weight="fill" className="text-slate-400 shrink-0" />
            {job.type}
          </span>
        )}
        {age && (
          <span className="inline-flex items-center gap-1">
            <Clock size={12} className="text-slate-400 shrink-0" />
            {age}
          </span>
        )}
        {job.salary && (
          <span className="inline-flex items-center gap-1">
            <CurrencyInr size={12} weight="bold" className="text-slate-400 shrink-0" />
            {job.salary}
          </span>
        )}
      </div>

      {/* ── Eligibility blocker hint (if any) ── */}
      {blocked && job.fitReasons?.length > 0 && (
        <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1 truncate">
          {job.fitReasons.join(" · ")}
        </p>
      )}

      {/* ── Skills ── */}
      {job.skills?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {job.skills.slice(0, 4).map((skill) => {
            const matched = job.matchedSkills?.some((m) => m.toLowerCase() === skill.toLowerCase());
            return (
              <span
                key={skill}
                className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium ${
                  matched ? "bg-indigo-50 text-indigo-700 border border-indigo-200" : "bg-slate-100 text-slate-600"
                }`}
              >
                {skill}
              </span>
            );
          })}
          {job.skills.length > 4 && (
            <span className="text-[11px] text-slate-400 px-1.5 py-0.5">
              +{job.skills.length - 4}
            </span>
          )}
        </div>
      )}

      {/* ── Actions ── */}
      <div className="flex gap-2 mt-auto pt-1">
        <Link
          to={`/jobs/${job._id}`}
          className="flex-1 text-center bg-indigo-600 text-white py-2.5 rounded-xl text-xs font-semibold hover:bg-indigo-700 active:scale-[0.98] transition-all duration-150"
        >
          View job
        </Link>

        {onSave && (
          <button
            type="button"
            onClick={() => onSave(job._id)}
            aria-label={job.isSaved ? "Remove bookmark" : "Bookmark job"}
            title={job.isSaved ? "Saved" : "Save"}
            className={`px-2.5 border rounded-xl transition-all flex items-center ${
              job.isSaved
                ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                : "border-slate-200 text-slate-500 hover:bg-slate-50"
            }`}
          >
            <BookmarkSimple size={16} weight={job.isSaved ? "fill" : "regular"} />
          </button>
        )}

        {onHide && (
          <button
            type="button"
            onClick={() => onHide(job._id)}
            aria-label="Hide job"
            title="Dismiss / Hide"
            className="px-2.5 border border-slate-200 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-all flex items-center"
          >
            <EyeSlash size={16} />
          </button>
        )}

        {job.sourceUrl && (
          <a
            href={job.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open original posting"
            className="px-3 border border-slate-200 rounded-xl text-slate-500 hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all duration-150 flex items-center"
          >
            <ArrowUpRight size={16} weight="bold" />
          </a>
        )}
      </div>
    </div>
  );
}
