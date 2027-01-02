import { useCallback, useEffect, useState } from "react";
import { MagnifyingGlass, PaperPlaneTilt, Plus, ArrowSquareOut, Buildings, Check } from "@phosphor-icons/react";
import { hubApi } from "../../services/hubApi";
import OutreachDrawer from "../../components/OutreachDrawer";

export default function Companies() {
  const [items, setItems] = useState([]);
  const [localities, setLocalities] = useState([]);
  const [meta, setMeta] = useState({ total: 0, hiringCount: 0 });
  const [hiringOnly, setHiringOnly] = useState(true);
  const [locality, setLocality] = useState("");
  const [q, setQ] = useState("");
  const [tracked, setTracked] = useState({});
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drawerTarget, setDrawerTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await hubApi.companies({ hiring_only: hiringOnly, locality, q });
      setItems(res.items || []);
      setLocalities(res.localities || []);
      setMeta({ total: res.total || 0, hiringCount: res.hiringCount || 0 });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [hiringOnly, locality, q]);

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load]);

  const handleTrack = async (c) => {
    await hubApi.trackCompany(c._id);
    setTracked((prev) => ({ ...prev, [c._id]: true }));
  };

  const handleListToggle = async (c, list) => {
    const res = await hubApi.toggleCompanyList(c.name, list);
    setItems((prev) =>
      prev.map((row) =>
        row._id !== c._id
          ? row
          : list === "follow"
            ? { ...row, isFollowed: res.active, isBlocked: res.active ? false : row.isBlocked }
            : { ...row, isBlocked: res.active, isFollowed: res.active ? false : row.isFollowed }
      )
    );
  };

  const toggleSelect = (id) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleBatchTrack = async () => {
    for (const id of selectedIds) {
      await hubApi.trackCompany(id);
      setTracked((prev) => ({ ...prev, [id]: true }));
    }
    setSelectedIds([]);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Companies</h1>
        <p className="text-sm text-slate-500 mt-1">
          {meta.total} Surat IT companies · {meta.hiringCount} active hiring signals. Track adds straight to Find Jobs.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col sm:flex-row gap-2 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
        <label className="relative flex-1">
          <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search company, tech stack, domain..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-sm focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none"
          />
        </label>
        <select
          value={locality}
          onChange={(e) => setLocality(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
        >
          <option value="">All localities</option>
          {localities.map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
        <button
          onClick={() => setHiringOnly((v) => !v)}
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold border whitespace-nowrap ${
            hiringOnly
              ? "bg-green-50 text-green-700 border-green-200"
              : "bg-white text-slate-600 border-slate-200"
          }`}
        >
          Hiring Active Only
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200/70 animate-pulse" />
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-2">
          <Buildings size={32} className="mx-auto text-slate-400" />
          <p className="text-base font-semibold text-slate-900">No matching companies</p>
          <p className="text-sm text-slate-500">Toggle off Hiring Active Only or clear search.</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-200">
          {items.map((c) => (
            <div key={c._id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70">
              <div className="flex items-start gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(c._id)}
                  onChange={() => toggleSelect(c._id)}
                  aria-label={`Select ${c.name}`}
                  className="mt-1 accent-indigo-600"
                />
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-slate-900 truncate">{c.name}</p>
                    {c.hiringActive && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">
                        Hiring
                      </span>
                    )}
                    {c.isFollowed && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Followed
                      </span>
                    )}
                    {c.isBlocked && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                        Blocked
                      </span>
                    )}
                    {c.locality && <span className="text-xs text-slate-500">{c.locality}</span>}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(c.techStack || []).slice(0, 6).map((t) => (
                      <span key={t} className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {t}
                      </span>
                    ))}
                    {(!c.techStack || c.techStack.length === 0) && (
                      <span className="text-xs text-slate-500">{c.rootDomain}</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  onClick={() => handleListToggle(c, "follow")}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium border ${
                    c.isFollowed
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {c.isFollowed ? "Following" : "Follow"}
                </button>
                <button
                  onClick={() => handleListToggle(c, "block")}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium border ${
                    c.isBlocked
                      ? "bg-red-50 text-red-700 border-red-200"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-red-50 hover:text-red-700"
                  }`}
                >
                  {c.isBlocked ? "Blocked" : "Block"}
                </button>
                <button
                  onClick={() => handleTrack(c)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  {tracked[c._id] ? <Check size={14} className="text-green-600" /> : <Plus size={14} />}
                  {tracked[c._id] ? "In Jobs" : "Track"}
                </button>
                <button
                  onClick={() =>
                    setDrawerTarget({
                      companyId: c._id,
                      companyName: c.name,
                      techStack: (c.techStack || []).join(", "),
                      genericEmail: c.genericEmail,
                      linkedinUrl: c.linkedinUrl,
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200"
                >
                  <PaperPlaneTilt size={14} /> Cold Mail
                </button>
                {c.websiteUrl && (
                  <a
                    href={c.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${c.name}`}
                    className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-indigo-700"
                  >
                    <ArrowSquareOut size={15} />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-3 text-xs">
          <span className="font-mono tabular-nums">{selectedIds.length} selected</span>
          <button
            onClick={handleBatchTrack}
            className="px-3 py-1 rounded-lg bg-indigo-500 text-white font-semibold hover:bg-indigo-400"
          >
            Track → Find Jobs
          </button>
          <button onClick={() => setSelectedIds([])} className="text-slate-300 hover:text-white">
            Clear
          </button>
        </div>
      )}

      <OutreachDrawer target={drawerTarget} onClose={() => setDrawerTarget(null)} />
    </div>
  );
}
