import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getMyApplications } from "../services/applicationService";
import { BuildingOffice } from "@phosphor-icons/react";

const STATUS_CONFIG = {
  applied:       { label: "Applied",      color: "bg-sky-400" },
  "in review":   { label: "Screening",    color: "bg-amber-400" },
  interviewing:  { label: "Interviewing", color: "bg-indigo-500" },
  offer:         { label: "Offer",        color: "bg-green-500" },
  rejected:      { label: "Rejected",     color: "bg-red-400" },
  "no response": { label: "No Response",  color: "bg-slate-400" },
};

const STATUS_ORDER = ["applied", "in review", "interviewing", "offer", "rejected", "no response"];

function ApplicationSkeleton() {
  return (
    <div className="bg-white rounded-xl p-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)] border border-slate-200 space-y-3">
      <div className="h-3 w-20 bg-slate-200 rounded animate-pulse" />
      <div className="h-4 w-32 bg-slate-200 rounded animate-pulse" />
      <div className="h-3 w-16 bg-slate-200 rounded animate-pulse" />
    </div>
  );
}

export default function Applications() {
  const [searchParams, setSearchParams] = useSearchParams();
  const statusFilter = searchParams.get("status") || "";
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyApplications()
      .then(setApplications)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const visibleApps = statusFilter
    ? applications.filter((a) => a.status === statusFilter)
    : applications;

  const grouped = STATUS_ORDER.reduce((acc, status) => {
    acc[status] = visibleApps.filter((a) => a.status === status);
    return acc;
  }, {});

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">
      
      {/* ── Header ── */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-7">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Applications</h1>
          <p className="text-slate-500 mt-1 text-sm">
            {statusFilter ? `Filtered by status: ${statusFilter}.` : "Track your entire job application pipeline."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {statusFilter && (
            <button
              onClick={() => setSearchParams({})}
              className="px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              Show all
            </button>
          )}
          <Link
            to="/auto-apply"
            className="px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
          >
            Needs Manual Action
          </Link>
        </div>
      </section>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
          Failed to load applications: {error}
        </div>
      )}

      {!loading && !error && applications.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-slate-800">No applications yet</p>
          <p className="text-sm text-slate-500 mt-1 mb-4">Browse matched jobs and apply to start tracking your pipeline.</p>
          <Link to="/jobs" className="inline-flex items-center px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition">
            Find Jobs
          </Link>
        </div>
      )}

      {/* ── Pipeline Columns ── */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        {STATUS_ORDER.map((status) => {
          const config = STATUS_CONFIG[status];
          const items = grouped[status] || [];
          return (
            <div key={status} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 min-h-[420px] flex flex-col gap-4">
              
              <div className="flex items-center gap-2 mb-2">
                <span className={`w-2.5 h-2.5 rounded-full ${config.color}`} />
                <h2 className="font-semibold text-sm text-slate-800">{config.label}</h2>
                <span className="ml-auto text-xs bg-slate-200 text-slate-600 px-2.5 py-0.5 rounded-full font-semibold" style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
                  {loading ? "-" : items.length}
                </span>
              </div>

              <div className="space-y-3 flex-1 flex flex-col">
                {loading ? (
                  Array.from({ length: 3 }).map((_, i) => <ApplicationSkeleton key={i} />)
                ) : items.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-10 opacity-50">
                    <p className="text-sm font-medium text-slate-500">No applications</p>
                  </div>
                ) : (
                  items.map((app) => (
                    <Link
                      key={app._id}
                      to={`/applications/${app._id}`}
                      className="
                        block bg-white rounded-xl p-4 
                        border border-slate-200
                        shadow-[0_1px_3px_rgba(15,23,42,0.06)]
                        hover:border-indigo-200 hover:shadow-[0_4px_12px_rgba(79,70,229,0.08)]
                        hover:bg-indigo-50/30
                        transition-all duration-200 group
                      "
                    >
                      <p className="text-xs font-medium text-indigo-600 truncate mb-1 flex items-center gap-1.5">
                        <BuildingOffice size={14} />
                        {app.job?.company || "Unknown Company"}
                      </p>
                      <h3 className="font-semibold text-sm text-slate-800 group-hover:text-indigo-700 transition-colors truncate">
                        {app.job?.title || "Job Removed"}
                      </h3>
                      <div className="flex items-center justify-between gap-2 mt-3">
                        <div className="flex items-center gap-1.5">
                          {app.matchScore != null && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded border border-green-200 bg-green-50 text-green-700" style={{ fontFamily: "var(--font-mono)" }}>
                              {app.matchScore}% match
                            </span>
                          )}
                          {["applied", "in review"].includes(app.status) &&
                            Date.now() - new Date(app.appliedAt).getTime() >= 10 * 86400000 && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-amber-200 bg-amber-50 text-amber-800">
                                Follow-up due
                              </span>
                            )}
                        </div>
                        <span className="text-xs text-slate-400">
                          {new Date(app.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                        </span>
                      </div>
                    </Link>
                  ))
                )}
              </div>

            </div>
          );
        })}
      </div>
    </div>
  );
}