import { useState, useEffect } from "react";
import { Search, MapPin, SlidersHorizontal } from "lucide-react";
import JobCard from "../components/JobCard";
import { getJobs } from "../services/jobService";

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getJobs()
      .then((data) => {
        setJobs(data);
        setFiltered(data);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSearch = () => {
    const q = search.toLowerCase();
    const l = location.toLowerCase();
    setFiltered(
      jobs.filter(
        (job) =>
          (!q || job.title?.toLowerCase().includes(q) || job.company?.toLowerCase().includes(q) || job.skills?.some((s) => s.toLowerCase().includes(q))) &&
          (!l || job.location?.toLowerCase().includes(l))
      )
    );
  };

  return (
    <div className="max-w-7xl mx-auto">

      <div className="mb-7">
        <h1 className="text-3xl font-bold">Find Jobs</h1>
        <p className="text-slate-500 mt-2">Discover jobs ranked by your AI match score.</p>
      </div>

      <div className="bg-white border rounded-2xl p-4 flex flex-col md:flex-row gap-3">

        <div className="flex items-center gap-3 border rounded-xl px-4 flex-1">
          <Search size={19} className="text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Job title, skill or company"
            className="outline-none w-full py-3"
          />
        </div>

        <div className="flex items-center gap-3 border rounded-xl px-4">
          <MapPin size={19} className="text-slate-400" />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Location"
            className="outline-none py-3"
          />
        </div>

        <button
          onClick={handleSearch}
          className="bg-indigo-600 text-white px-5 py-3 rounded-xl flex items-center justify-center gap-2"
        >
          <SlidersHorizontal size={18} />
          Filter
        </button>

      </div>

      {loading && (
        <div className="mt-10 text-center text-slate-400">Loading jobs...</div>
      )}

      {error && (
        <div className="mt-10 text-center text-red-500">{error}</div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="mt-10 text-center text-slate-400">No jobs found.</div>
      )}

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5 mt-7">
        {filtered.map((job) => (
          <JobCard key={job._id} job={job} />
        ))}
      </div>

    </div>
  );
}