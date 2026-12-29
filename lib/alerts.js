// Which roles go in one user's weekly e-mail. The same rules the page applies (profile.js: jorevaScore / jvVisible / jorevaShow, and the
// region filter of app.js), run on the server so the e-mail shows what the page would show as new.
export const MAX_ROLES = 10;
const junior = (j) => j.fit === "junior" || j.fit === "junior_fr";
const flagged = (j) => !!(j.closed || (j.applicants || 0) >= 100 || j.reposted || j.old_post || j.embedded || j.off_profile || j.german);  // hidden by default on the page too

function score(j, p) {  // 2 strong, 1 good, 0 none (no profile = 0)
  if (!p) return 0;
  const types = p.types || [], skills = p.skills || [];
  const kinds = (j.role_type || "").split(" / ").filter(Boolean);
  const kind = types.length > 0 && kinds.some((k) => types.includes(k));
  const skill = (j.tech || []).some((t) => skills.includes(t));
  if ((kind || !types.length) && (skill || !skills.length) && (types.length || skills.length)) return 2;
  return kind || skill ? 1 : 0;
}
function visible(j, p) {  // supply chain only for someone who chose it; someone who chose only supply chain never sees software
  const types = (p && p.types) || [];
  if (j.fit === "supply_chain") return types.includes("Supply chain");
  return !(types.length && types.every((t) => t === "Supply chain"));
}
const addedAt = (j) => Date.parse(j.added || (j.first_seen ? j.first_seen + "T00:00:00Z" : "")) || 0;

// jobs: the feed rows. prefs: the user's stored {hidden, profile}. marked: Set of role ids already Applied or Skipped.
// sinceMs: only roles the feed gained after this moment. -> {total, roles: the best MAX_ROLES, strong first then newest}
export function pickRoles(jobs, prefs, marked, sinceMs) {
  const p = (prefs && prefs.profile) || null, level = (p && p.level) || "intern";
  const hidden = new Set((prefs && prefs.hidden) || []);
  const picked = [];
  for (const j of jobs) {
    if (flagged(j) || marked.has(j.id) || addedAt(j) <= sinceMs) continue;
    if (hidden.has(j.place || "unknown")) continue;
    if (!visible(j, p)) continue;
    if (level === "intern" && junior(j)) continue;
    if (level === "junior" && !junior(j)) continue;
    const s = score(j, p);
    if (p && ((p.types || []).length || (p.skills || []).length) && s === 0) continue;  // a profile means "only what fits me"
    picked.push({ j, s });
  }
  picked.sort((a, b) => b.s - a.s || addedAt(b.j) - addedAt(a.j));
  return {
    total: picked.length,
    roles: picked.slice(0, MAX_ROLES).map(({ j, s }) => ({ id: j.id, title: j.title, company: j.company, place: j.place || j.location || "", fit: s === 2 ? "Forte" : s === 1 ? "Bonne" : "", tech: (j.tech || []).slice(0, 4) })),
  };
}
