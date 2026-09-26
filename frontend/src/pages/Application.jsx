import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { getMyApplications } from "../services/applicationService";

const STATUS_CONFIG = {
  applied:   { label: "Applied",    color: "bg-blue-500" },
  "in review": { label: "Screening", color: "bg-yellow-500" },
  rejected:  { label: "Rejected",   color: "bg-red-500" },
  offer:     { label: "Offer",      color: "bg-green-500" },
};

const STATUS_ORDER = ["applied", "in review", "rejected", "offer"];

export default function Applications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyApplications()
      .then(setApplications)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const grouped = STATUS_ORDER.reduce((acc, status) => {
    acc[status] = applications.filter((a) => a.status === status);
    return acc;
  }, {});

  if (loading) return <div className="text-center text-slate-400 mt-20">Loading...</div>;
  if (error)   return <div className="text-center text-red-500 mt-20">{error}</div>;

  return (
    <div className="max-w-7xl mx-auto">

      <h1 className="text-3xl font-bold">Applications</h1>
      <p className="text-slate-500 mt-2">Track your entire job application pipeline.</p>

      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5 mt-8">

        {STATUS_ORDER.map((status) => {
          const config = STATUS_CONFIG[status];
          const items = grouped[status];
          return (
            <div key={status} className="bg-slate-100 rounded-2xl p-4 min-h-[420px]">

              <div className="flex items-center gap-2 mb-5">
                <span className={`w-2.5 h-2.5 rounded-full ${config.color}`} />
                <h2 className="font-semibold">{config.label}</h2>
                <span className="ml-auto text-xs bg-white px-2 py-1 rounded-full">{items.length}</span>
              </div>

              <div className="space-y-3">
                {items.length === 0 && (
                  <p className="text-xs text-slate-400 text-center pt-4">No applications</p>
                )}
                {items.map((app) => (
                  <Link
                    key={app._id}
                    to={`/applications/${app._id}`}
                    className="block bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition"
                  >
                    <p className="text-xs text-indigo-600">{app.job?.company}</p>
                    <h3 className="font-semibold mt-1">{app.job?.title}</h3>
                    {app.matchScore != null && (
                      <p className="text-xs text-green-600 mt-1">{app.matchScore}% match</p>
                    )}
                    <p className="text-xs text-slate-400 mt-2">
                      {new Date(app.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </p>
                  </Link>
                ))}
              </div>

            </div>
          );
        })}

      </div>

    </div>
  );
}