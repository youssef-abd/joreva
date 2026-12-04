"use strict";
// Joreva profile and matching (phase 4). A 30-second profile (kinds of role, stack, internship or junior job) is kept in the
// region preferences (state.prefs.profile): in this browser, and in the account when signed in (synced by app.js like the regions).
// Matching runs in the browser: "Strong" = a kind you chose AND a skill you have; "Good" = one of the two. No profile = no label.
const JV_TYPES = ["Backend", "Fullstack", "Frontend", "Mobile", "Software", "Data engineering", "Data analytics", "AI", "DevOps & cloud", "Embedded", "Test & QA", "Security", "Consulting", "Business apps", "Game & 3D"];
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
function jorevaFit(j) { const s = jorevaScore(j); return s === 2 ? "Strong" : s === 1 ? "Good" : ""; }
function jorevaMine(t) { const p = jvProfile(); return !!(p && p.skills && p.skills.includes(t)); }  // which of a role's chips belong to THIS user's own stack, replacing the desk's hardcoded Java/Spring highlight
function jorevaShow(j) {  // replaces the desk's Fort / Moyen filter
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
  dlg.innerHTML = '<h2>What are you looking for?</h2><p class="muted">30 seconds. Joreva then marks the roles that fit you as Strong or Good. You can change it any time.</p>' +
    '<h3>Kind of role</h3><div class="chips" id="pf-types"></div>' +
    '<h3>Your stack</h3><div class="chips" id="pf-skills"></div>' +
    '<h3>Looking for</h3><div class="chips" id="pf-level"></div>' +
    '<div class="foot"><button class="btn text" type="button" id="pf-clear">Clear</button><button class="btn" type="button" id="pf-cancel">Cancel</button><button class="btn primary" type="button" id="pf-save">Save</button></div>';
  document.body.append(dlg);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  const LEVELS = [["intern", "Internship"], ["junior", "Junior job"], ["both", "Both"]];
  let draft = null;

  function chip(label, on, click) {
    const b = el("button", "chip-t" + (on ? " on" : ""), label); b.type = "button"; b.setAttribute("aria-pressed", String(on));
    b.addEventListener("click", click); return b;
  }
  function draw() {
    const T = $("pf-types"), S = $("pf-skills"), L = $("pf-level");
    T.textContent = ""; S.textContent = ""; L.textContent = "";
    JV_TYPES.forEach((t) => T.append(chip(t, draft.types.includes(t), () => { draft.types = draft.types.includes(t) ? draft.types.filter((x) => x !== t) : [...draft.types, t]; draw(); })));
    JV_SKILLS.forEach((t) => S.append(chip(t, draft.skills.includes(t), () => { draft.skills = draft.skills.includes(t) ? draft.skills.filter((x) => x !== t) : [...draft.skills, t]; draw(); })));
    LEVELS.forEach(([v, l]) => L.append(chip(l, draft.level === v, () => { draft.level = v; draw(); })));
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
  const txt = el("span", null, "Tell Joreva what you are looking for, and it marks the roles that fit you.");
  const go = el("button", "btn", "Set up in 30 seconds"); go.type = "button"; go.addEventListener("click", open);
  ask.append(txt, go);
  $("list").before(ask);
  function banner() { ask.hidden = !!jvProfile() || state.tab !== "new"; }
  const pageRender = render;  /* the profile can arrive from another device (prefs sync): keep the prompt in step with every redraw */
  render = function () { pageRender(); banner(); };
  banner();
})();
