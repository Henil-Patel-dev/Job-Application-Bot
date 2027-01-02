import { Link, useLocation } from "react-router-dom";
import { List } from "@phosphor-icons/react";

const PAGE_TITLES = {
  "/dashboard":    "Dashboard",
  "/jobs":         "Find Jobs",
  "/applications": "Applications",
  "/auto-apply":   "Auto Apply",
  "/companies":    "Companies",
  "/projects":     "Hackathon Projects",
  "/cover-letter": "Cover Letter",
  "/resume":       "Resume Vault",
  "/vault":        "Document Vault",
  "/preferences":  "Preferences",
  "/connections":  "Connections",
  "/profile":      "Profile",
  "/settings":     "Settings",
};

export default function Navbar({ onMenuClick }) {
  const location = useLocation();
  const name = localStorage.getItem("userName") || "User";
  const initial = name.charAt(0).toUpperCase();

  const baseSegment = "/" + (location.pathname.split("/")[1] || "");
  const pageTitle = PAGE_TITLES[location.pathname] ?? PAGE_TITLES[baseSegment] ?? "";

  return (
    <header className="h-16 bg-white/95 backdrop-blur border-b border-slate-200 flex items-center justify-between px-4 md:px-8 sticky top-0 z-20">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label="Open menu"
        >
          <List size={20} weight="bold" />
        </button>
        {pageTitle && (
          <h2 className="text-base font-semibold text-slate-900 tracking-tight truncate">
            {pageTitle}
          </h2>
        )}
      </div>

      <Link
        to="/profile"
        className="flex items-center gap-2.5 group rounded-xl px-2 py-1.5 hover:bg-slate-50 transition-colors"
        aria-label="Go to profile"
      >
        <div className="w-8 h-8 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-full flex items-center justify-center font-semibold text-sm">
          {initial}
        </div>
        <div className="hidden md:block leading-tight">
          <p className="text-sm font-semibold text-slate-800 group-hover:text-indigo-700 transition-colors">
            {name}
          </p>
          <p className="text-[11px] text-slate-400">Job Seeker</p>
        </div>
      </Link>
    </header>
  );
}
