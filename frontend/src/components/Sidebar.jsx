import { Link, NavLink, useNavigate } from "react-router-dom";
import { logout } from "../services/userService";
import {
  SquaresFour,
  Briefcase,
  PaperPlaneTilt,
  Robot,
  Buildings,
  Trophy,
  Sparkle,
  FileText,
  Folder,
  SlidersHorizontal,
  Plugs,
  UserCircle,
  Gear,
  SignOut,
  X,
  List,
} from "@phosphor-icons/react";

const GROUPS = [
  {
    label: "Core",
    items: [
      { name: "Dashboard", path: "/dashboard", icon: SquaresFour },
      { name: "Find Jobs", path: "/jobs", icon: Briefcase },
      { name: "Applications", path: "/applications", icon: PaperPlaneTilt },
      { name: "Auto Apply", path: "/auto-apply", icon: Robot },
    ],
  },
  {
    label: "Outreach",
    items: [
      { name: "Companies", path: "/companies", icon: Buildings },
      { name: "Projects", path: "/projects", icon: Trophy },
      { name: "Cover Letter", path: "/cover-letter", icon: Sparkle },
    ],
  },
  {
    label: "Workspace",
    items: [
      { name: "Resume", path: "/resume", icon: FileText },
      { name: "Vault", path: "/vault", icon: Folder },
      { name: "Preferences", path: "/preferences", icon: SlidersHorizontal },
      { name: "Connections", path: "/connections", icon: Plugs },
      { name: "Profile", path: "/profile", icon: UserCircle },
      { name: "Settings", path: "/settings", icon: Gear },
    ],
  },
];

const MOBILE_TABS = [
  { name: "Home", path: "/dashboard", icon: SquaresFour },
  { name: "Jobs", path: "/jobs", icon: Briefcase },
  { name: "Auto", path: "/auto-apply", icon: Robot },
  { name: "Companies", path: "/companies", icon: Buildings },
];

export default function Sidebar({ open, onClose, onOpenMenu }) {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Clear local state even if network fails
    }
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("userEmail");
    localStorage.removeItem("userName");
    navigate("/login");
  };

  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/35 z-40 lg:hidden"
        />
      )}

      <aside
        className={`
          fixed left-0 top-0 h-screen w-60 bg-white border-r border-slate-200
          z-50 flex flex-col transition-transform duration-200
          ${open ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0
        `}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
          <Link to="/dashboard" onClick={onClose} className="flex items-center gap-2.5 group">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white text-sm font-bold">
              A
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-slate-900">
              AutoApply Job
            </span>
          </Link>

          <button
            onClick={onClose}
            aria-label="Close menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-5" aria-label="Primary">
          {GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-3 text-xs font-medium text-slate-400">
                {group.label}
              </p>
              {group.items.map(({ name, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors duration-150 ${
                      isActive
                        ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent"
                    }`
                  }
                >
                  <Icon size={18} weight="regular" />
                  <span>{name}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <SignOut size={18} />
            Logout
          </button>
          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
            <Link to="/privacy" onClick={onClose} className="hover:text-indigo-700">Privacy</Link>
            <span>·</span>
            <Link to="/terms" onClick={onClose} className="hover:text-indigo-700">Terms</Link>
          </div>
        </div>
      </aside>

      {/* Mobile thumb-zone bottom bar */}
      <nav
        className="lg:hidden fixed inset-x-0 bottom-0 h-16 bg-white/95 backdrop-blur border-t border-slate-200 grid grid-cols-5 z-30 pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile navigation"
      >
        {MOBILE_TABS.map(({ name, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] ${
                isActive ? "text-indigo-600" : "text-slate-500"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={20} weight={isActive ? "bold" : "regular"} />
                <span>{name}</span>
              </>
            )}
          </NavLink>
        ))}
        <button
          onClick={onOpenMenu}
          aria-label="Open full navigation"
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 min-h-[44px]"
        >
          <List size={20} />
          <span>More</span>
        </button>
      </nav>
    </>
  );
}
