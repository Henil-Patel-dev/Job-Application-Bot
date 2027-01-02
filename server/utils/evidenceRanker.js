// Ranks pinned projects (with fallback to read-only hackathon dataset) against a target job.

function tokenize(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9.+#/]+/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2)
  );
}

function rankProjectsForJob(projects = [], targetText = '', limit = 2) {
  const targetTokens = tokenize(targetText);
  if (!projects.length) return [];

  const scored = projects.map((p) => {
    const tags = Array.isArray(p.techTags)
      ? p.techTags
      : Array.isArray(p.tech_tags)
        ? p.tech_tags
        : [];
    const blob = `${p.title || ''} ${tags.join(' ')}`;
    const tokens = tokenize(blob);
    let hits = 0;
    for (const t of tokens) {
      if (targetTokens.has(t)) hits += 2;
    }
    return {
      title: String(p.title || ''),
      githubUrl: String(p.githubUrl || p.github_url || p.url || ''),
      liveUrl: String(p.liveUrl || p.live_url || p.demo_url || ''),
      techTags: tags.slice(0, 5),
      relevance: hits,
    };
  });

  scored.sort((a, b) => b.relevance - a.relevance);
  return scored.slice(0, limit);
}

module.exports = { rankProjectsForJob };
