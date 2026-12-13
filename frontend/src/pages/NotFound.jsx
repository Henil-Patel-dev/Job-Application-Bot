import { Link } from "react-router-dom";

export default function NotFound() {
  const isLoggedIn = localStorage.getItem("isLoggedIn") === "true";

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center">
        <p className="text-sm font-semibold text-indigo-600 mb-2">404</p>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-3">
          Page not found
        </h1>
        <p className="text-slate-600 text-sm mb-6">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          to={isLoggedIn ? "/dashboard" : "/"}
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500 transition-colors"
        >
          {isLoggedIn ? "Back to Dashboard" : "Back to Home"}
        </Link>
      </div>
    </div>
  );
}
