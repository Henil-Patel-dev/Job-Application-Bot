import { MapPin, Briefcase, IndianRupee, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function JobCard({ job }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 hover:shadow-lg hover:border-blue-200 transition">

      <div className="flex justify-between gap-4">

        <div className="flex gap-4">

          <div className="w-10 h-10 shrink-0 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center font-bold">
            {job.company?.charAt(0) || "C"}
          </div>

          <div>
            <p className="text-xs text-blue-600 font-medium">
              {job.company}
            </p>

            <h3 className="font-semibold text-sm mt-1">
              {job.title}
            </h3>
          </div>

        </div>

        <div className="text-right">
          <p className="text-xl font-bold text-green-600">
            {job.matchScore ?? '--'}%
          </p>

          <p className="text-xs text-slate-400">
            AI Match
          </p>
        </div>

      </div>

      <div className="flex flex-wrap gap-4 mt-5 text-sm text-slate-500">

        <span className="flex items-center gap-1">
          <MapPin size={15} />
          {job.location}
        </span>

        <span className="flex items-center gap-1">
          <Briefcase size={15} />
          {job.type}
        </span>

        <span className="flex items-center gap-1">
          <IndianRupee size={15} />
          {job.salary}
        </span>

      </div>

      <div className="flex flex-wrap gap-2 mt-4">
        {job.skills?.map((skill) => (
          <span
            key={skill}
            className="text-xs bg-slate-100 px-3 py-1.5 rounded-full"
          >
            {skill}
          </span>
        ))}
      </div>

      <div className="flex gap-3 mt-5">

        <Link
          to={`/jobs/${job._id}`}
          className="flex-1 text-center bg-blue-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          View Job
        </Link>

        <button className="px-4 border border-slate-200 rounded-xl hover:bg-slate-50">
          <ArrowUpRight size={18} />
        </button>

      </div>

    </div>
  );
}