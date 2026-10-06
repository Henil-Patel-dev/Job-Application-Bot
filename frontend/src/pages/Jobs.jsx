import { useState, useEffect } from "react";
import { Search, MapPin, SlidersHorizontal } from "lucide-react";
import JobCard from "../components/JobCard";
import { getJobs } from "../services/jobService";

/* ── Skeleton for a single job card ──────────────────────────────────────── */
function JobCardSkeleton() {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-200 animate-pulse shrink-0" />
          <div className="space-y-2 pt-0.5">
            <div className="h-3 w-20 rounded bg-slate-200 animate-pulse" />
            <div className="h-4 w-36 rounded bg-slate-200 animate-pulse" />
          </div>
        </div>
        <div className="space-y-1.5 text-right">
          <div className="h-5 w-10 rounded-full bg-slate-200 animate-pulse ml-auto" />
          <div className="h-3 w-14 rounded bg-slate-200 animate-pulse" />
        </div>
      </div>
      <div className="flex gap-3">
        <div className="h-3.5 w-24 rounded bg-slate-200 animate-pulse" />
        <div className="h-3.5 w-20 rounded bg-slate-200 animate-pulse" />
      </div>
      <div className="flex gap-2">
        <div className="h-6 w-16 rounded-full bg-slate-200 animate-pulse" />
        <div className="h-6 w-20 rounded-full bg-slate-200 animate-pulse" />
        <div className="h-6 w-14 rounded-full bg-slate-200 animate-pulse" />
      </div>
      <div className="h-9 rounded-xl bg-slate-200 animate-pulse" />
    </div>
  );
}

/* ── Empty state ─────────────────────────────────────────────────────────── */
function EmptyState({ isFiltered }) {
  return (
    <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
        <Search size={24} className="text-slate-400" />
      </div>
      <p className="font-semibold text-slate-700">
        {isFiltered ? "No jobs match your search" : "No jobs yet"}
      </p>
      <p className="text-sm text-slate-400 mt-1 max-w-xs">
        {isFiltered
          ? "Try a different title, skill, or location."
          : "The scraper will populate jobs automatically. Check back soon."}
      </p>
    </div>
  );
}

/* ── Jobs page ───────────────────────────────────────────────────────────── */
export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getJobs()
      .then((data) => { setJobs(data); setFiltered(data); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSearch = () => {
    const q = search.toLowerCase();
    const l = location.toLowerCase();
    setFiltered(
      jobs.filter(
        (job) =>
          (!q ||
            job.title?.toLowerCase().includes(q) ||
            job.company?.toLowerCase().includes(q) ||
            job.skills?.some((s) => s.toLowerCase().includes(q))) &&
          (!l || job.location?.toLowerCase().includes(l))
      )
    );
  };

  const isFiltered = search.trim() !== "" || location.trim() !== "";

  return (
    <div className="max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="mb-7">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Find jobs</h1>
        <p className="text-slate-500 mt-1.5 text-sm">
          {loading
            ? "Loading your matches…"
            : `${filtered.length} job${filtered.length !== 1 ? "s" : ""} ranked by AI match score`}
        </p>
      </div>

      {/* ── Search bar ── */}
      <div
        className="
          bg-white border border-slate-200 rounded-2xl p-3
          flex flex-col md:flex-row gap-2
          shadow-[0_1px_3px_rgba(15,23,42,0.06)]
          mb-7
        "
      >
        {/* Title / skill search */}
        <label className="flex items-center gap-3 border border-slate-200 rounded-xl px-4 flex-1 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 transition-all">
          <Search size={17} className="text-slate-400 shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Job title, skill or company"
            className="outline-none w-full py-3 text-sm bg-transparent placeholder:text-slate-400"
            aria-label="Search by job title, skill or company"
          />
        </label>

        {/* Location search */}
        <label className="flex items-center gap-3 border border-slate-200 rounded-xl px-4 md:w-52 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 transition-all">
          <MapPin size={17} className="text-slate-400 shrink-0" />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Location"
            className="outline-none py-3 text-sm w-full bg-transparent placeholder:text-slate-400"
            aria-label="Filter by location"
          />
        </label>

        {/* Search button */}
        <button
          onClick={handleSearch}
          className="
            bg-indigo-600 text-white px-5 py-3 rounded-xl
            flex items-center justify-center gap-2 text-sm font-medium
            hover:bg-indigo-700
            active:scale-[0.98] active:bg-indigo-800
            transition-all duration-150
          "
        >
          <SlidersHorizontal size={17} />
          Filter
        </button>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="mb-7 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
          Failed to load jobs: {error}
        </div>
      )}

      {/* ── Job grid ── */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <JobCardSkeleton key={i} />)
          : filtered.length === 0
            ? <EmptyState isFiltered={isFiltered} />
            : filtered.map((job) => <JobCard key={job._id} job={job} />)
        }
      </div>

    </div>
  );
}