"use strict";
// Joreva profile and matching (phase 4). A 30-second profile (kinds of role, stack, internship or junior job) is kept in the
// region preferences (state.prefs.profile): in this browser, and in the account when signed in (synced by app.js like the regions).
// Matching runs in the browser: "Strong" = a kind you chose AND a skill you have; "Good" = one of the two. No profile = no label.
const JV_TYPES = ["Backend", "Fullstack", "Frontend", "Mobile", "Software", "Data engineering", "Data analytics", "AI", "DevOps & cloud", "Embedded", "Test & QA", "Security", "Consulting", "Business apps", "Game & 3D", "Supply chain"];
const JV_SKILLS = ["Java", "Spring", "Kafka", "Python", "C#/.NET", "PHP", "TypeScript", "React", "Angular", "Vue", "C++", "Kotlin", "Go", "Rust", "Ruby", "SQL", "Docker", "Kubernetes",
  "AWS", "Azure", "GCP", "Terraform", "Spark", "Power BI", "Tableau", "LLM", "PyTorch", "SAP", "VBA", "Android", "Swift", "Matlab", "Linux"];
const jvProfile = () => (state.prefs && state.prefs.profile) || null;
const jvJunior = (j) => j.fit === "junior" || j.fit === "junior_fr";

function jorevaScore(j) {  // 2 strong, 1 good, 0 none
  const p = jvProfile();
  if (!p) return 0;
  const kinds = (j.role_type || "").split(" / ").filter(Boolean);
  const kind = p.types.length > 0 && kinds.some((k) => p.types.includes(k));
  const skill = (j.tech || []).some((t) => p.skills.includes(t));
  if ((kind || !p.types.length) && (skill || !p.skills.length) && (p.types.length || p.skills.length)) return 2;
  return kind || skill ? 1 : 0;
}
function jorevaFit(j) { const s = jorevaScore(j); return s === 2 ? "Forte" : s === 1 ? "Bonne" : ""; }  // "Forte"/"Bonne": the displayed French word IS the CSS-class trigger too (see port_joreva.py)
function jorevaMine(t) { const p = jvProfile(); return !!(p && p.skills && p.skills.includes(t)); }  // which of a role's chips belong to THIS user's own stack, replacing the desk's hardcoded Java/Spring highlight
// Supply chain is OPT-IN (2026-12-28): its rows (fit "supply_chain", role type "Supply chain") show only to someone who chose that type in the profile
// (or ticked it in the Type filter); a user whose ONLY chosen type is Supply chain sees only those rows, never the software ones.
function jvVisible(j) {
  const types = (jvProfile() || {}).types || [];
  if (j.fit === "supply_chain") return types.includes("Supply chain") || state.rtype.has("Supply chain");
  return !(types.length && types.every((t) => t === "Supply chain"));
}
function jorevaShow(j) {  // replaces the desk's Fort / Moyen filter
  if (!jvVisible(j)) return false;
  const p = jvProfile(), level = (p && p.level) || "intern";
  if (level === "intern" && jvJunior(j)) return false;
  if (level === "junior" && !jvJunior(j)) return false;
  if (state.fit === "strong") return jorevaScore(j) === 2;
  if (state.fit === "sorted") return true;
  if (state.fit === "good") return jorevaScore(j) >= 1;
  return true;
}

function jorevaSort(rows) {  // "Strong first": inside each day, Strong then Good then the rest; otherwise the desk order is kept
  if (state.fit !== "sorted") return rows;
  return rows.map((j, i) => [j, i]).sort((a, b) => jorevaScore(b[0]) - jorevaScore(a[0]) || a[1] - b[1]).map((x) => x[0]);
}

(() => {
  const dlg = document.createElement("dialog");
  dlg.className = "profile";
  dlg.innerHTML = '<h2>Que cherches-tu ?</h2><p class="muted">30 secondes. Joreva marque ensuite les offres qui te correspondent, Forte ou Bonne. Tu peux changer ça à tout moment.</p>' +
    '<h3>Type de poste</h3><div class="chips" id="pf-types"></div>' +
    '<h3>Ta stack</h3><div class="chips" id="pf-skills"></div>' +
    '<h3>Tu cherches</h3><div class="chips" id="pf-level"></div>' +
    '<div class="foot"><button class="btn text" type="button" id="pf-clear">Effacer</button><button class="btn" type="button" id="pf-cancel">Annuler</button><button class="btn primary" type="button" id="pf-save">Enregistrer</button></div>';
  document.body.append(dlg);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  const LEVELS = [["intern", "Stage"], ["junior", "Premier emploi (CDI) — bientôt", true], ["both", "Les deux"]];
  let draft = null;

  function chip(label, on, click, disabled) {
    const b = el("button", "chip-t" + (on ? " on" : "") + (disabled ? " off" : ""), label); b.type = "button"; b.setAttribute("aria-pressed", String(on));
    if (disabled) b.disabled = true; else b.addEventListener("click", click);
    return b;
  }
  function draw() {
    const T = $("pf-types"), S = $("pf-skills"), L = $("pf-level");
    T.textContent = ""; S.textContent = ""; L.textContent = "";
    JV_TYPES.forEach((t) => T.append(chip(t, draft.types.includes(t), () => { draft.types = draft.types.includes(t) ? draft.types.filter((x) => x !== t) : [...draft.types, t]; draw(); })));
    JV_SKILLS.forEach((t) => S.append(chip(t, draft.skills.includes(t), () => { draft.skills = draft.skills.includes(t) ? draft.skills.filter((x) => x !== t) : [...draft.skills, t]; draw(); })));
    LEVELS.forEach(([v, l, soon]) => L.append(chip(l, draft.level === v, () => { draft.level = v; draw(); }, soon)));
  }
  function save(profile) {
    state.prefs = { ...state.prefs, profile, t: Date.now() };
    if (!profile) delete state.prefs.profile;
    store.set("jd-prefs", JSON.stringify(state.prefs));
    if (state.token) api("POST", { prefs: state.prefs }).catch(() => setSync("err"));
    banner(); render();
  }
  function open() {
    const p = jvProfile();
    draft = { types: p ? [...p.types] : [], skills: p ? [...p.skills] : [], level: (p && p.level) || "intern" };
    draw(); dlg.showModal();
  }
  $("pf-cancel").addEventListener("click", () => dlg.close());
  $("pf-clear").addEventListener("click", () => { dlg.close(); save(null); });
  $("pf-save").addEventListener("click", () => { dlg.close(); save({ types: draft.types, skills: draft.skills, level: draft.level }); });
  $("profilebtn").addEventListener("click", open);
  window.jorevaOpenProfile = open;

  const ask = el("div", "pf-ask");
  const txt = el("span", null, "Dis à Joreva ce que tu cherches, et il marque les offres qui te correspondent.");
  const go = el("button", "btn", "Réglage en 30 secondes"); go.type = "button"; go.addEventListener("click", open);
  ask.append(txt, go);
  $("list").before(ask);
  function banner() { ask.hidden = !!jvProfile() || state.tab !== "new"; }
  const pageRender = render;  /* the profile can arrive from another device (prefs sync): keep the prompt in step with every redraw */
  render = function () { pageRender(); banner(); };
  banner();
})();
