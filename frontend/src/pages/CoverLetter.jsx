import { useState, useEffect } from "react";
import { Copy, ArrowsClockwise, Spinner } from "@phosphor-icons/react";
import { getJobs } from "../services/jobService";
import { generateCoverLetter } from "../services/applicationService";

export default function CoverLetter() {
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState("");
  const [tone, setTone] = useState("Professional");
  const [coverLetter, setCoverLetter] = useState("");
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    getJobs()
      .then(data => {
        setJobs(data);
        if (data.length > 0) setSelectedJob(data[0]._id);
      })
      .catch(err => console.error(err))
      .finally(() => setLoadingJobs(false));
  }, []);

  const handleGenerate = async () => {
    if (!selectedJob) return alert("Please select a job first.");
    try {
      setGenerating(true);
      const res = await generateCoverLetter(selectedJob, tone);
      setCoverLetter(res.coverLetter);
    } catch (err) {
      alert("Failed to generate cover letter: " + err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = () => {
    if (!coverLetter) return;
    navigator.clipboard.writeText(coverLetter);
    alert("Copied to clipboard!");
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold">AI Cover Letter</h1>
      <p className="text-slate-500 mt-2">Generate a personalized cover letter for any job you're applying to.</p>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-7 mt-7">
        <div className="grid md:grid-cols-2 gap-5">
          <div>
            <label className="text-sm font-semibold text-slate-700">Select Job</label>
            {loadingJobs ? (
              <div className="w-full border border-slate-200 rounded-xl p-3 mt-2 text-slate-400 bg-slate-50">Loading jobs...</div>
            ) : (
              <select
                value={selectedJob}
                onChange={(e) => setSelectedJob(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all"
              >
                {jobs.map(job => (
                  <option key={job._id} value={job._id}>
                    {job.title} - {job.company}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700">Tone</label>
            <select 
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full border border-slate-200 rounded-xl p-3 mt-2 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all"
            >
              <option value="Professional">Professional</option>
              <option value="Friendly">Friendly</option>
              <option value="Confident">Confident</option>
              <option value="Formal">Formal</option>
            </select>
          </div>
        </div>

        <button 
          onClick={handleGenerate}
          disabled={loadingJobs || generating || !selectedJob}
          className="w-full bg-indigo-600 text-white py-3 rounded-xl font-medium mt-5 hover:bg-indigo-700 transition-all disabled:opacity-70 flex justify-center items-center gap-2"
        >
          {generating ? <Spinner className="animate-spin" size={20} /> : null}
          {generating ? "Generating..." : "Generate Cover Letter"}
        </button>

        <div className="mt-7">
          <label className="text-sm font-semibold text-slate-700">Generated Cover Letter</label>
          <textarea
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder="Your generated cover letter will appear here..."
            rows="12"
            className="w-full border border-slate-200 rounded-xl p-4 mt-2 outline-none leading-7 resize-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all"
          />
        </div>

        <div className="flex gap-3 mt-5">
          <button 
            onClick={handleGenerate}
            disabled={generating || !selectedJob}
            className="border border-slate-200 px-5 py-2.5 rounded-xl flex items-center gap-2 text-sm font-medium hover:bg-slate-50 transition disabled:opacity-50 text-slate-700"
          >
            <ArrowsClockwise size={16} weight="bold" /> Regenerate
          </button>
          <button 
            onClick={handleCopy}
            disabled={!coverLetter}
            className="border border-slate-200 px-5 py-2.5 rounded-xl flex items-center gap-2 text-sm font-medium hover:bg-slate-50 transition disabled:opacity-50 text-slate-700"
          >
            <Copy size={16} weight="bold" /> Copy
          </button>
        </div>
      </div>
    </div>
  );
}
