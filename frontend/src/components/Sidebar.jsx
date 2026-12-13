import { Link, NavLink, useNavigate } from "react-router-dom";
import { logout } from "../services/userService";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  FileText,
  SlidersHorizontal,
  Send,
  Bot,
  User,
  Settings,
  LogOut,
  X,
  Folder,
  Plug,
  Sparkles,
} from "lucide-react";

const menuItems = [
  {
    name: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Find Jobs",
    path: "/jobs",
    icon: BriefcaseBusiness,
  },
  {
    name: "Applications",
    path: "/applications",
    icon: Send,
  },
  {
    name: "Resume",
    path: "/resume",
    icon: FileText,
  },
  {
    name: "Vault",
    path: "/vault",
    icon: Folder,
  },
  {
    name: "Preferences",
    path: "/preferences",
    icon: SlidersHorizontal,
  },
  {
    name: "Connections",
    path: "/connections",
    icon: Plug,
  },
  {
    name: "Auto Apply",
    path: "/auto-apply",
    icon: Bot,
  },
  {
    name: "Cover Letter",
    path: "/cover-letter",
    icon: Sparkles,
  },
];

export default function Sidebar({ open, onClose }) {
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
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
        />
      )}

      <aside
        className={`
          fixed left-0 top-0 h-screen w-64 bg-[#10284b] text-white
          z-50 flex flex-col transition-transform duration-300
          ${open ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0
        `}
      >

        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <Link to="/" onClick={onClose} className="block group">
            <h1 className="text-base font-bold text-white group-hover:text-indigo-200 transition-colors">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] mr-1.5">A</span>
              AutoApply<span className="text-indigo-300"> Job</span>
            </h1>

            <p className="text-[9px] tracking-wide text-indigo-200/60 ml-6 -mt-0.5">
              SMART JOB MATCHING
            </p>
          </Link>

          <button
            onClick={onClose}
            className="lg:hidden p-2"
          >
            <X size={20} className="text-indigo-100" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">

          <p className="text-[10px] uppercase text-indigo-200/50 font-semibold px-3 mb-3">
            Main Menu
          </p>

          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/40"
                        : "text-slate-300/80 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon size={19} />
                {item.name}
              </NavLink>
            );
          })}

          <p className="text-[10px] uppercase text-indigo-200/50 font-semibold px-3 pt-7 mb-3">
            Account
          </p>

          <NavLink
            to="/profile"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition ${
                isActive
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/40"
                  : "text-slate-300/80 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <User size={19} />
            Profile
          </NavLink>

          <NavLink
            to="/settings"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition ${
                isActive
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/40"
                  : "text-slate-300/80 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <Settings size={19} />
            Settings
          </NavLink>

        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm text-slate-300/80 hover:bg-white/10 hover:text-white transition"
          >
            <LogOut size={19} />
            Logout
          </button>

          <div className="flex items-center justify-center gap-2 px-2 pb-1 text-[11px] text-indigo-200/60">
            <Link to="/privacy" onClick={onClose} className="hover:text-white transition-colors">Privacy</Link>
            <span>·</span>
            <Link to="/terms" onClick={onClose} className="hover:text-white transition-colors">Terms</Link>
            <span>·</span>
            <a href="mailto:support@autoapplyjob.app" className="hover:text-white transition-colors">Contact</a>
          </div>

        </div>

      </aside>
    </>
  );
}
