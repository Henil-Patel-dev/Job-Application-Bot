import { Bell, Search, Menu } from "lucide-react";

export default function Navbar({ onMenuClick }) {
  const name = localStorage.getItem("userName") || "User";
  const initial = name.charAt(0).toUpperCase();
  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 md:px-8 sticky top-0 z-30">

      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg hover:bg-slate-100"
        >
          <Menu size={22} />
        </button>

        <div className="hidden md:flex items-center gap-2 bg-[#f4f8fd] border border-slate-200 rounded-lg px-3 py-2 w-72">
          <Search size={18} className="text-slate-400" />
          <input
            type="text"
            placeholder="Search jobs..."
            className="bg-transparent outline-none w-full text-sm"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">

        <button className="relative p-2 rounded-lg hover:bg-slate-100">
          <Bell size={21} className="text-slate-600" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-semibold text-sm">
            {initial}
          </div>

          <div className="hidden md:block">
            <p className="text-sm font-semibold">
              {name}
            </p>
            <p className="text-xs text-slate-500">
              Job Seeker
            </p>
          </div>
        </div>

      </div>
    </header>
  );
}