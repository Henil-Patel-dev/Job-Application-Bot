import { useState, useEffect } from "react";
import { MagnifyingGlass, MapPin, FadersHorizontal, Plus, X, Spinner } from "@phosphor-icons/react";
import JobCard from "../components/JobCard";
import { getJobs, createJob } from "../services/jobService";
import { hubApi } from "../services/hubApi";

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
        <MagnifyingGlass size={24} className="text-slate-400" />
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

/* ── Add Job Modal ───────────────────────────────────────────────────────── */
function AddJobModal({ isOpen, onClose, onJobAdded }) {
  const [formData, setFormData] = useState({ title: '', company: '', location: '', type: 'Full-time', description: '', sourceUrl: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const newJob = await createJob({
        ...formData,
        description: formData.description || "Added manually",
        sourceUrl: formData.sourceUrl || ""
      });
      onJobAdded({ ...newJob, matchScore: newJob.matchScore ?? 0 });
      setFormData({ title: '', company: '', location: '', type: 'Full-time', description: '', sourceUrl: '' });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center p-5 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">Add Job Manually</h2>
          <button onClick={onClose} className="p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 rounded-full transition-colors">
            <X size={20} weight="bold" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <div className="p-3 bg-red-50 text-red-600 text-sm rounded-xl">{error}</div>}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700">Job Title <span className="text-red-500">*</span></label>
            <input required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" placeholder="e.g. Senior Frontend Engineer" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Company <span className="text-red-500">*</span></label>
              <input required value={formData.company} onChange={e => setFormData({...formData, company: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" placeholder="e.g. Acme Corp" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Location <span className="text-red-500">*</span></label>
              <input required value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" placeholder="e.g. Remote, NY" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Job Type <span className="text-red-500">*</span></label>
              <select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all">
                <option value="Full-time">Full-time</option>
                <option value="Internship">Internship</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Application URL</label>
              <input type="url" value={formData.sourceUrl} onChange={e => setFormData({...formData, sourceUrl: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all" placeholder="https://..." />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700">Description</label>
            <textarea rows={4} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none transition-all resize-none" placeholder="Paste the job description here..." />
          </div>
          <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
            <button type="button" onClick={onClose} className="px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors">Cancel</button>
            <button type="submit" disabled={loading} className="px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors flex items-center gap-2 disabled:opacity-70">
              {loading && <Spinner size={16} className="animate-spin" />}
              {loading ? "Adding..." : "Add Job"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Jobs page ───────────────────────────────────────────────────────────── */
export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [strictFit, setStrictFit] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const applySourceFilter = (list, src) =>
    src === "all" ? list : list.filter((j) => (j.source || "").toLowerCase() === src);

  const handleJobAdded = (newJob) => {
    setJobs(prev => {
      const next = [newJob, ...prev];
      setFiltered(applySourceFilter(next, sourceFilter));
      return next;
    });
  };

  useEffect(() => {
    getJobs()
      .then((data) => { setJobs(data); setFiltered(applySourceFilter(data, sourceFilter)); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSearch = async (nextStrict = strictFit, nextSaved = savedOnly) => {
    setLoading(true);
    setError("");
    try {
      const data = await getJobs({ q: search.trim(), location: location.trim(), strict: nextStrict, saved: nextSaved });
      setJobs(data);
      setFiltered(applySourceFilter(data, sourceFilter));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveJob = async (id) => {
    const res = await hubApi.saveJob(id);
    setJobs((prev) => prev.map((j) => (j._id === id ? { ...j, isSaved: res.saved } : j)));
    setFiltered((prev) =>
      savedOnly && !res.saved
        ? prev.filter((j) => j._id !== id)
        : prev.map((j) => (j._id === id ? { ...j, isSaved: res.saved } : j))
    );
  };

  const handleHideJob = async (id) => {
    await hubApi.hideJob(id);
    setJobs((prev) => prev.filter((j) => j._id !== id));
    setFiltered((prev) => prev.filter((j) => j._id !== id));
  };

  const handleSourceChange = (src) => {
    setSourceFilter(src);
    setFiltered(applySourceFilter(jobs, src));
  };

  const isFiltered = search.trim() !== "" || location.trim() !== "" || sourceFilter !== "all";

  return (
    <div className="max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Find jobs</h1>
          <p className="text-slate-500 mt-1.5 text-sm">
            {loading
              ? "Loading your matches…"
              : `${filtered.length} job${filtered.length !== 1 ? "s" : ""} ranked by AI match score`}
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm font-medium hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-600/20"
        >
          <Plus size={16} weight="bold" />
          Add Job Manually
        </button>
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
          <MagnifyingGlass size={17} weight="bold" className="text-slate-400 shrink-0" />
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
          <MapPin size={17} weight="fill" className="text-slate-400 shrink-0" />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Location"
            className="outline-none py-3 text-sm w-full bg-transparent placeholder:text-slate-400"
            aria-label="Filter by location"
          />
        </label>

        {/* Source filter */}
        <select
          value={sourceFilter}
          onChange={(e) => handleSourceChange(e.target.value)}
          aria-label="Filter by source"
          className="border border-slate-200 rounded-xl px-3 py-3 text-sm text-slate-700 bg-transparent outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        >
          <option value="all">All Sources</option>
          <option value="surat-it-db">Surat IT DB</option>
          <option value="active-jobs-db">Active Jobs DB</option>
          <option value="greenhouse">Greenhouse</option>
          <option value="lever">Lever</option>
          <option value="arbeitnow">Arbeitnow</option>
          <option value="linkedin">LinkedIn</option>
        </select>

        {/* Strict eligibility filter */}
        <button
          type="button"
          onClick={() => {
            const next = !strictFit;
            setStrictFit(next);
            handleSearch(next, savedOnly);
          }}
          className={`px-3.5 py-3 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors ${
            strictFit
              ? "bg-green-50 text-green-700 border-green-200"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
          title="Hide senior titles, off-target roles, blocked companies, and foreign region locks"
        >
          Strict Fit
        </button>

        <button
          type="button"
          onClick={() => {
            const next = !savedOnly;
            setSavedOnly(next);
            handleSearch(strictFit, next);
          }}
          className={`px-3.5 py-3 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors ${
            savedOnly
              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          Saved
        </button>

        {/* Search button */}
        <button
          onClick={() => handleSearch()}
          className="
            bg-indigo-600 text-white px-5 py-3 rounded-xl
            flex items-center justify-center gap-2 text-sm font-medium
            hover:bg-indigo-700
            active:scale-[0.98] active:bg-indigo-800
            transition-all duration-150
          "
        >
          <FadersHorizontal size={17} weight="bold" />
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
            : filtered.map((job) => (
                <JobCard key={job._id} job={job} onSave={handleSaveJob} onHide={handleHideJob} />
              ))
        }
      </div>

      <AddJobModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onJobAdded={handleJobAdded} 
      />
    </div>
  );
}