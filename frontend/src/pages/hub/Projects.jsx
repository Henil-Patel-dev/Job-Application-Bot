import { useCallback, useEffect, useState } from "react";
import { MagnifyingGlass, Trophy, GithubLogo, ArrowSquareOut, PushPin } from "@phosphor-icons/react";
import { hubApi } from "../../services/hubApi";

export default function Projects() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [pinnedCount, setPinnedCount] = useState(0);
  const [q, setQ] = useState("");
  const [tier, setTier] = useState("ALL");
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [shortlist, setShortlist] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await hubApi.projects({ q, tier, pinned_only: pinnedOnly, shortlist });
      setItems(res.items || []);
      setTotal(res.total || 0);
      setPinnedCount(res.pinnedCount || 0);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [q, tier, pinnedOnly, shortlist]);

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load]);

  const togglePin = async (p) => {
    await hubApi.pinProject({
      projectKey: p.projectKey,
      title: p.title,
      githubUrl: p.github_url || p.url || "",
      liveUrl: p.live_url || p.demo_url || "",
      techTags: p.tech_tags || [],
    });
    load();
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Hackathon Projects</h1>
        <p className="text-sm text-slate-500 mt-1">
          Winning &amp; nominated projects with GitHub and live links. Pin projects to include them in Cold Mail drafts.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
        <label className="relative flex-1">
          <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search winning projects, stack, award..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-sm focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none"
          />
        </label>
        <select
          value={tier}
          onChange={(e) => setTier(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
        >
          <option value="ALL">All tiers ({total})</option>
          <option value="winner">Winners</option>
          <option value="finalist">Finalists</option>
          <option value="major">Major tier</option>
        </select>
        <button
          onClick={() => setShortlist((v) => !v)}
          className={`px-3 py-2.5 rounded-xl text-xs font-semibold border whitespace-nowrap ${
            shortlist
              ? "bg-green-50 text-green-700 border-green-200"
              : "bg-white text-slate-700 border-slate-200"
          }`}
        >
          Full-Stack Shortlist
        </button>
        <button
          onClick={() => setPinnedOnly((v) => !v)}
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border whitespace-nowrap ${
            pinnedOnly
              ? "bg-indigo-600 text-white border-indigo-600"
              : "bg-white text-slate-700 border-slate-200"
          }`}
        >
          <PushPin size={14} weight={pinnedOnly ? "fill" : "regular"} />
          Pinned ({pinnedCount})
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-36 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-2">
          <Trophy size={32} className="mx-auto text-slate-400" />
          <p className="text-base font-semibold text-slate-900">No projects match</p>
          <p className="text-sm text-slate-500">Try clearing search or tier filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((p) => {
            const liveUrl = p.live_url || p.demo_url || p.deployment_url || "";
            return (
              <article
                key={p.projectKey}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3 shadow-[0_1px_3px_rgba(15,23,42,0.06)] hover:border-indigo-200 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-slate-900 truncate">{p.title}</h2>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {p.hackathon_name || p.hackathon_tier || "Hackathon"} · {p.year || ""}
                    </p>
                  </div>
                  <button
                    onClick={() => togglePin(p)}
                    aria-label={p.pinned ? "Unpin project" : "Pin project as evidence"}
                    className={`p-1.5 rounded-lg border transition-colors ${
                      p.pinned
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                        : "text-slate-400 border-transparent hover:bg-slate-100"
                    }`}
                  >
                    <PushPin size={15} weight={p.pinned ? "fill" : "regular"} />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1">
                  {p.award_text && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                      {p.award_text}
                    </span>
                  )}
                  {(p.tech_tags || [])
                    .filter((t) => !/^(hackathon|hackathon-winner|hackathon-project|hackathon\d+)$/i.test(t) && t.toLowerCase() !== (p.award_text || "").toLowerCase())
                    .slice(0, 4)
                    .map((t) => (
                      <span key={t} className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {t}
                      </span>
                    ))}
                </div>

                <div className="flex items-center gap-2 mt-auto pt-1">
                  {p.github_url && (
                    <a
                      href={p.github_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      <GithubLogo size={14} /> GitHub
                    </a>
                  )}
                  {liveUrl && (
                    <a
                      href={liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200"
                    >
                      Live <ArrowSquareOut size={13} />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
