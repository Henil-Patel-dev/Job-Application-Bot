import { Link, useLocation } from "react-router-dom";
import { Menu } from "lucide-react";

const PAGE_TITLES = {
  "/dashboard":    "Dashboard",
  "/jobs":         "Find Jobs",
  "/applications": "Applications",
  "/resume":       "Resume Vault",
  "/vault":        "Document Vault",
  "/preferences":  "Preferences",
  "/connections":  "Connections",
  "/auto-apply":   "Auto Apply",
  "/cover-letter": "Cover Letter",
  "/profile":      "Profile",
  "/settings":     "Settings",
};

export default function Navbar({ onMenuClick }) {
  const location = useLocation();
  const name    = localStorage.getItem("userName") || "User";
  const initial = name.charAt(0).toUpperCase();

  // Match dynamic routes like /jobs/:id, /applications/:id
  const baseSegment = "/" + (location.pathname.split("/")[1] || "");
  const pageTitle   = PAGE_TITLES[location.pathname] ?? PAGE_TITLES[baseSegment] ?? "";

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 md:px-8 sticky top-0 z-30">

      <div className="flex items-center gap-3">
        {/* Mobile hamburger */}
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg hover:bg-slate-100 transition-colors"
          aria-label="Open menu"
        >
          <Menu size={22} className="text-slate-600" />
        </button>

        {/* Dynamic page title — replaces the dead search bar */}
        {pageTitle && (
          <h2 className="text-base font-semibold text-slate-800 tracking-tight">
            {pageTitle}
          </h2>
        )}
      </div>

      {/* Right side: clickable profile only */}
      <Link
        to="/profile"
        className="flex items-center gap-3 group rounded-xl px-2 py-1.5 hover:bg-slate-50 transition-colors"
        aria-label="Go to profile"
      >
        <div className="w-8 h-8 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center font-semibold text-sm ring-2 ring-transparent group-hover:ring-indigo-200 transition-all">
          {initial}
        </div>

        <div className="hidden md:block leading-tight">
          <p className="text-sm font-semibold text-slate-800 group-hover:text-indigo-700 transition-colors">
            {name}
          </p>
          <p className="text-[11px] text-slate-400">
            Job Seeker
          </p>
        </div>
      </Link>

    </header>
  );
}