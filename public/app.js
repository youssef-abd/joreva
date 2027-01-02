"use strict";
const $ = (id) => document.getElementById(id);
const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    } catch (e) {
    }
  }
};
store.set("jd-opened", null);
const HIDDEN_PLACES = /* @__PURE__ */ new Set(["Suisse romande", "Luxembourg"]); // hidden on Joreva, onboarding and desk alike (his decision 2026-12-23)
const state = { cur: "", openDays: /* @__PURE__ */ new Set(), dup: /* @__PURE__ */ new Map(), opened: /* @__PURE__ */ new Set(), askedOpen: /* @__PURE__ */ new Set(), last: "", jobs: [], run: {}, generated: "", marks: {}, tab: "new", fit: "all", place: "all", rtype: /* @__PURE__ */ new Set(), city: "", cityKeys: [], mapdata: null, q: "", prefs: { hidden: [], t: 0 }, fresh: /* @__PURE__ */ new Set(), tracker: null, user: null, trackerApplied: /* @__PURE__ */ new Set(), trackerRejected: /* @__PURE__ */ new Set(), token: "", sync: "off", closedStages: /* @__PURE__ */ new Set(["rejected"]), openPipeMore: /* @__PURE__ */ new Set(), openPipeMonths: /* @__PURE__ */ new Set() };
if (state.token && store.get("jd-ident") !== state.token) {
  store.set("jd-marks", null);
  store.set("jd-prefs", null);
  store.set("jd-ident", state.token);
}
try {
  state.marks = JSON.parse(store.get("jd-marks") || "{}");
} catch (e) {
  state.marks = {};
}
const RENAMED = { PACA: "Provence-Côte d'Azur", Bretagne: "Rennes" };
const renamePrefs = (p) => ({ ...p, hidden: (p.hidden || []).map((x) => RENAMED[x] || x), ...p.seen ? { seen: p.seen.map((x) => RENAMED[x] || x) } : {} });
try {
  const p = JSON.parse(store.get("jd-prefs") || "null");
  if (p && Array.isArray(p.hidden)) state.prefs = renamePrefs(p);
} catch (e) {
}
const OWNER_HIDDEN = ["Ile-de-France", "Occitanie", "Hauts-de-France", "Pays de la Loire", "Nouvelle-Aquitaine", "Provence-Côte d'Azur", "Clermont-Ferrand", "Bretagne hors Rennes", "Normandie", "Centre-Val de Loire", "Bourgogne-Franche-Comté"];
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const PORTAL_LOGO = { linkedin: 1, indeed: 1, hellowork: 1, wttj: 1, jobteaser: 1, quirecrute: 1, freehire: 1, polytech: 1, jooble: 1, moovijob: 1, jobup: 1, swissdevjobs: 1, freework: 1, taleez: 1, spaceindividuals: 1, iagora: 1, talent: 1, jobwatcher: 1, monpremierposte: 1, "jobs-ch": 1, wejob: 1, nexthink: 1, meteojob: 1, jobroom: 1, ictcareer: 1, jobslu: 1, darwin: 1, azerit: 1, metaintro: 1, wizbii: 1, stagefr: 1, cailloo: 1, lesjeudis: 1, efc: 1, nostalents: 1, jobijoba: 1, bebee: 1, walt: 1, chooseyourboss: 1, aeom: 1, workinlux: 1, jobfinder: 1, studentlu: 1, letudiant: 1, helvejobs: 1, welovedevs: 1, inria: 1 };
// Company-board rows (portal "company-boards") show the employer's own favicon, file = icons/companies/<companySlug>.png; no file = company initial.
// The list is generated from the folder by ai-job-search/scripts/fetch_company_logos.py (COMCYBER and Devoteam have none).
const COMPANY_LOGO = new Set("accenturesuisse adnovum aelertechnologies alohi alten altersolutionsactdigital april artefact assystem atos aubay audemarspiguet aveniq banquedeluxembourg bcf bcfbanquecantonaledefribourg bcv bdbectondickinsoneysins bergerlevrault betomorrow braccomedicaltechnologies caceis caindosuezwealthmanagement capco capgemini capgeminiengineering capgeminiinvent capgeminisogetiengineeringinvent cegedim cern cirilgroup comcyber consulteer creditagricolecib creditagricoletechnologiesetservices dcsgroup dedalusfrance devoteam distalmotion doctolib ekimetrics engie evooqsa ferringpharmaceuticals finastra finologee flyability flybotix fnzgroup forvismazars frog galderma gmelius gunvor hughopitauxuniversitairesdegeneve icrc indy intersystems ippontechnologies iqvia itecor itu juliusbaer kenora keyrock labeyriefinefoods logitech lombardodier lumapps medtronic mirabaudgroup murexsas neosoft neuralconcept nexton objectway octotechnology opengroup orangebusiness payconiq pigment pix4d postluxembourg proctergamblegeneva proton qualcomm richemont roederer rolandberger sfeir siapartners sicpa siegfried skeepers smileopensourcesolutions softwaymedical sogeti sonarsource sophiagenetics soprasteria spartacommodities specitec sqli stmicroelectronics swissborg swisscom swissquote swordgroup swordservicessuisse synechron talan temenos teoxane thales theodo trafigura unit8 valtech veepeeveepeetech veevasystems visium vitol worldline zenika zurichinsurance".split(" "));
const companySlug = (n) => (n || "").normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
function portalLogo(j) {
  const initial = (j.company || j.portal || "?").trim().slice(0, 1).toUpperCase();
  const own = j.portal === "company-boards" && COMPANY_LOGO.has(companySlug(j.company)) ? companySlug(j.company) : "";
  if (!PORTAL_LOGO[j.portal] && !own) return el("span", "who-logo fallback", initial);
  const img = document.createElement("img");
  img.className = "who-logo";
  img.alt = "";
  img.loading = "lazy";
  img.width = 28;
  img.height = 28;
  img.src = own ? "icons/companies/" + own + ".png" : "icons/sources/" + j.portal + ".png";
  img.addEventListener("error", () => img.replaceWith(el("span", "who-logo fallback", initial)));
  return img;
}
const fixGoogle = (j) => (j.portal === "google-jobs" && /[?&]q(=)?(?=&|$)/.test(j.url || "")) ? j.url.replace(/([?&])q(=)?(?=&|$)/, "$1q=" + encodeURIComponent(((j.title || "") + " " + (j.company || "")).trim())) : j.url;  /* a Google Jobs share link with an empty q opens a bare search page: fill the query so the job shows (2026-12-30) */
const safeUrl = (u) => {
  try {
    const x = new URL(u);
    return /^https?:$/.test(x.protocol) ? x.href : "";
  } catch (e) {
    return "";
  }
};
const fmtDay = (iso) => iso === (/* @__PURE__ */ new Date()).toLocaleDateString("en-CA") ? "Aujourd'hui" : (/* @__PURE__ */ new Date(iso + "T12:00:00")).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const fmtMonth = (ym) => (/* @__PURE__ */ new Date(ym + "-15T12:00:00")).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const statusOf = (id, alias) => {
  for (const k of [id, ...alias || []]) {
    if (state.marks[k] && state.marks[k].s) return state.marks[k].s;
  }
  return [id, ...alias || []].some((k) => state.trackerApplied.has(k)) ? "applied" : "new";
};
const CORE = /^(Java|Spring|Kafka)$/;
function saveMarks() {
  store.set("jd-marks", JSON.stringify(state.marks));
}
async function api(method, body) {
  const r = await fetch("/api/marks", { method, headers: { "content-type": "application/json", "x-token": state.token }, body: body ? JSON.stringify(body) : void 0 });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
function setSync(s) {
  state.sync = s;
  if ($("syncbtn")) $("syncbtn").textContent = { off: "Sign in", on: "Account", err: "Sync failed, retry" }[s];
  const w = $("whoami");
  w.hidden = !(s === "on" && state.user);
  if (!w.hidden) {
    w.textContent = state.user.name;
    w.title = "Signed in as " + state.user.name;
  }
}
async function pullAndPush() {
  if (!state.token) return setSync("off");
  try {
    const got = await api("GET"), remote = got.marks || {};
    state.user = got.user || null;
    const isOwner = !state.user || state.user.owner;
    if (got.prefs && got.prefs.t >= state.prefs.t) {
      state.prefs = renamePrefs(got.prefs);
      store.set("jd-prefs", JSON.stringify(state.prefs));
    } else if (!got.prefs && !state.prefs.t) {
      state.prefs = { hidden: isOwner ? OWNER_HIDDEN : [], seen: isOwner ? OWNER_HIDDEN : [], t: Date.now() };
      store.set("jd-prefs", JSON.stringify(state.prefs));
      await api("POST", { prefs: state.prefs });
    } else if (state.prefs.t > ((got.prefs || {}).t || 0)) await api("POST", { prefs: state.prefs });
    const newHidden = !isOwner ? [] : OWNER_HIDDEN.filter((r) => !(state.prefs.seen || ["Ile-de-France", "Occitanie"]).includes(r));
    if (newHidden.length) {
      state.prefs = { ...state.prefs, hidden: [.../* @__PURE__ */ new Set([...state.prefs.hidden, ...newHidden])], seen: [.../* @__PURE__ */ new Set([...state.prefs.seen || ["Ile-de-France", "Occitanie"], ...OWNER_HIDDEN])], t: Date.now() };
      store.set("jd-prefs", JSON.stringify(state.prefs));
      await api("POST", { prefs: state.prefs });
    }
    const push = [];
    for (const id of /* @__PURE__ */ new Set([...Object.keys(remote), ...Object.keys(state.marks)])) {
      const a = remote[id], b = state.marks[id];
      if (a && (!b || a.t > b.t)) state.marks[id] = a;
      else if (b && (!a || b.t > a.t)) push.push([id, b]);
    }
    for (const [id, m] of push) await api("POST", { id, ...m });
    saveMarks();
    setSync("on");
    buildPlaces();
    render();
    loadTracker();
    loadSaved();
  } catch (e) {
    setSync("err");
  }
}
async function loadTracker() {
}
function setCur(id) {
  state.cur = id;
  document.querySelectorAll(".row.cur").forEach((r) => r.classList.remove("cur"));
  if (id) document.querySelectorAll('.row[data-id="' + id + '"]').forEach((r) => r.classList.add("cur"));
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.cur) setCur("");
});
function setOpened(id) {
  state.opened.add(id);
  state.last = id;
  store.set("jd-opened", id);
  const r = document.querySelector('.row[data-id="' + id + '"]');
  if (r) {
    r.classList.add("opened");
    const b = r.querySelector(".btn:not(a):not(.text)");
    if (b) b.classList.add("nudge");
  }
}
function showOpened() {
  const r = state.last && document.querySelector('.row.opened[data-id="' + state.last + '"]');
  if (!r) return;
  r.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const b = r.querySelector(".nudge");
  if (b) {
    b.classList.remove("pulse");
    void b.offsetWidth;
    b.classList.add("pulse");
  }
  const id = state.last;
  if (id && state.opened.has(id) && !state.askedOpen.has(id)) {
    state.askedOpen.add(id);
    const j = state.jobs.find((x) => x.id === id || (x.alias || []).includes(id));
    showToast("Did you apply to " + (j && j.company || "this role") + "?", () => answer(id, "applied"), "Applied");
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") showOpened();
});
function focusRole(id) {
  const j = id && state.jobs.find((x) => x.id === id || (x.alias || []).includes(id));
  if (!j) {
    $("finding").textContent = "Role " + id + " is not on the desk any more (closed or older than 30 days).";
    return;
  }
  state.tab = statusOf(j.id, j.alias);
  state.q = "";
  state.place = "all";
  state.rtype = /* @__PURE__ */ new Set();
  state.city = "";
  state.cityKeys = [];
  state.fit = j.fit === "junior_fr" || j.fit === "alternance" ? j.fit : "all";
  $("q").value = "";
  $("place").value = "all";
  $("fit").value = state.fit;
  if (j.first_seen) state.openDays.add(j.first_seen);
  state.cur = j.id;
  render();
  const r = document.querySelector('.row[data-id="' + j.id + '"]');
  if (!r) {
    $("finding").textContent = "Role " + id + " is on the desk but hidden: " + (j.closed ? "it is closed." : new Set(state.prefs.hidden).has(j.place || "unknown") ? "its region is unticked in Regions." : "it is " + ([j.reposted && "reposted", (j.applicants || 0) >= 100 && "at 100+ applicants", j.old_post && "an old posting", j.embedded && "embedded / C++", j.off_profile && "off profile", j.german && "in German"].filter(Boolean).join(", ") || "a copy of a role you already answered") + " (hidden while unmarked).");
    return;
  }
  r.scrollIntoView({ block: "center", behavior: "auto" });
}
const ROLE_LINK = new URLSearchParams(location.search).get("role") || "";
function mark(id, s) {
  state.opened.delete(id);
  state.askedOpen.delete(id);
  if (state.last === id) {
    state.last = "";
    store.set("jd-opened", null);
  }
  if (s === "new") (state.saved || []).filter((o) => (o.applied || o.skipped) && savedIdsOf(o).includes(id)).forEach(savedClear);
  const t = Date.now();
  const j = s === "skipped" && state.jobs.find((x) => x.id === id || (x.alias || []).includes(id));
  const what = j ? { company: (j.company || "").slice(0, 80), title: (j.title || "").slice(0, 120), loc: (j.location || "").slice(0, 80) } : {};
  if (s === "new") delete state.marks[id];
  else state.marks[id] = { s, t, ...what };
  saveMarks();
  render();
  if (state.token) api("POST", { id, s, t, ...what }).then(() => setSync("on")).catch(() => setSync("err"));
  stageSync(id, s === "applied" ? "applied" : "none");
}
const isFriend = () => !!(state.token && state.user && !state.user.owner);
const ownerMode = () => !!(state.token && state.user && state.user.owner);
const STAGE_LABEL = { applied: "Applied", test: "Online test", interview: "Interview", offer: "Offer", rejected: "Rejected" };
function stageOf(j) {
  const rows = state.tracker && state.tracker.pipeline || [];
  const ids = [j.id, ...j.alias || []];
  const r = rows.find((x) => ids.includes(x.id));
  return r ? r.status : "applied";
}
function stageSync() {
}
const cityKey = (loc) => String(loc || "").split(",")[0].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\(.*?\)/g, " ").replace(/\bst\b\.?-?/g, "saint ").replace(/[^a-z]+/g, " ").replace(/\b(e|eme|er)\b/g, " ").replace(/\s+/g, " ").trim();
function visible(ignoreCity) {
  const q = state.q.trim().toLowerCase();
  const hid = new Set(state.prefs.hidden);
  return state.jobs.filter((j) => !isRejected(j) && !isCopy(j) && !(DeskDup.flagged(j) && statusOf(j.id, j.alias) === "new") && !hid.has(j.place || "unknown") && jorevaShow(j) && (state.place === "all" || (j.place || "unknown") === state.place) && (!state.rtype.size || (j.role_type || "").split(" / ").some((t) => state.rtype.has(t))) && (!q || (j.title + " " + j.company).toLowerCase().includes(q) || [j.id, ...j.alias || []].includes(q)) && (ignoreCity || !state.city || state.cityKeys.includes(cityKey(j.location))));
}
const isRejected = (j) => [j.id, ...j.alias || []].some((k) => state.trackerRejected.has(k));
function findCopies() {
  if (!globalThis.DeskDup) return;
  const apps = DeskDup.answered(state.tracker && state.tracker.pipeline, state.marks, state.jobs);
  const sig = state.generated + "|" + state.jobs.length + "|" + apps.map((a) => a.id + a.status + (a.loc || "") + a.role).join();
  if (sig !== state.dupSig) {
    state.dupSig = sig;
    state.dup = DeskDup.find(state.jobs, apps);
  }
}
const isCopy = (j) => !!(state.dup.get(j.id) || {}).hide && statusOf(j.id, j.alias) === "new";
function dupNote(copy) {
  const lead = copy.repost ? "Republiée ailleurs" : copy.stem ? "Peut-être le même rôle" : "Même rôle";
  if (!copy.city) return lead + ", ville inconnue";
  const here = copy.jobCity && copy.jobCity !== copy.city ? " (celle-ci : " + copy.jobCity.replace(/^./, (c) => c.toUpperCase()) + ")" : "";
  return lead + ", autre ville : " + copy.city + here;
}
function twinOf(j) {
  const list = (j.twins || []).map((id) => state.jobs.find((x) => x.id === id || (x.alias || []).includes(id))).filter((x) => x && x !== j).map((row) => ({ row, status: statusOf(row.id, row.alias) }));
  return list.find((t) => t.status !== "new") || list.find((t) => !t.row.closed) || null;
}
const INTERN_TITLE = /\bstages?\b|stagiaire|\bintern\b|internship|trainee|praktik|alternan|apprenti|working student|summer student|\bpfe\b|fin d.[eé]tudes/i;
function postedLabel(p, portal) {
  if (!p) return portal === "wttj" ? "date inconnue" : "";
  const d = /* @__PURE__ */ new Date(p + "T00:00:00"), now = /* @__PURE__ */ new Date(), days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - d) / 864e5);
  if (isNaN(days)) return "";
  if (days <= 0) return "publiée aujourd'hui";
  if (days < 14) return "publiée il y a " + days + "j";
  return "publiée le " + d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
function expBadge(x) {
  if (!x) return null;
  if (x === "ok") return el("span", "exp-badge ok", "Débutant OK");
  if (x === "junior") return el("span", "exp-badge ok", "Junior");
  if (x === "exp") return el("span", "exp-badge req", "Expérimenté");
  if (/^\d+$/.test(x)) return el("span", "exp-badge req", x + "+ ans d'exp.");
  return null;
}
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const daysSince = (iso) => Math.max(0, Math.floor((Date.now() - /* @__PURE__ */ new Date(iso + "T12:00:00")) / 864e5));
const agoDays = (n) => n === 0 ? "aujourd'hui" : n === 1 ? "hier" : "il y a " + n + " jours";
const trackerRow = (j) => {
  const ids = [j.id, ...j.alias || []];
  return (state.tracker && state.tracker.pipeline || []).find((x) => ids.includes(x.id));
};
function doneDay(j) {
  const m = [j.id, ...j.alias || []].map((k) => state.marks[k]).find(Boolean);
  if (m) return isoDay(m.t);
  const r = trackerRow(j);
  return r && r.date ? r.date : "";
}
const markTime = (j) => Math.max(0, ...[j.id, ...j.alias || []].map((k) => (state.marks[k] || {}).t || 0));
const hasStages = () => !!(state.tracker && state.tracker.pipeline);
function doneCol(j, st) {
  const iso = doneDay(j), n = iso ? daysSince(iso) : null, box = el("div", "doneinfo");
  if (st === "skipped") {
    box.append(el("span", "sub num", n == null ? "Ignorée" : "Ignorée " + agoDays(n)));
    return box;
  }
  const stage = stageOf(j), waiting = stage === "applied" && n != null && n >= 7 && hasStages();
  box.append(el("span", "num", n == null ? "Candidature" : "Candidature " + agoDays(n)));
  const sub = el("span", "sub num");
  if (iso) sub.append(iso);
  if (stage !== "applied") sub.append(" ", el("span", "stagechip " + stage, STAGE_LABEL[stage] || stage));
  if (waiting) sub.append(" ", el("span", "wait", "no reply for " + n + " days"));
  box.append(sub);
  return box;
}
function tally(cells) {
  const t = el("div", "tally");
  cells.forEach((c, i) => {
    const d = el("div", "cell" + (i === 0 ? " lead" : ""));
    d.append(el("div", "k", c[0]), el("div", "v num" + (c[2] ? " warn" : ""), String(c[1])));
    t.append(d);
  });
  return t;
}
let toastTimer = 0, undoFn = null;
function showToast(msg, actionFn, label) {
  $("tmsg").textContent = msg;
  undoFn = actionFn;
  $("tundo").hidden = !actionFn;
  $("tundo").textContent = label || "Undo";
  const t = $("toast");
  t.classList.remove("out");
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 6e3);
}
function hideToast() {
  const t = $("toast");
  t.classList.add("out");
  undoFn = null;
  setTimeout(() => {
    if (t.classList.contains("out")) t.hidden = true;
  }, 260);
}
$("tundo").addEventListener("click", () => {
  const f = undoFn;
  hideToast();
  if (f) f();
});
function answer(id, s) {
  const j = state.jobs.find((x) => x.id === id || (x.alias || []).includes(id)), ids = j ? [j.id, ...j.alias || []] : [id];
  mark(id, s);
  showToast((s === "applied" ? "Candidature envoyée" : "Ignorée") + " · " + (j && j.company || "ce rôle"), () => ids.forEach((k) => {
    if (state.marks[k]) mark(k, "new");
  }));
}
function moveStage(id, to) {
  const row = () => (state.tracker && state.tracker.pipeline || []).find((x) => x.id === id), r = row();
  if (!r) return;
  const from = r.status, company = r.company;
  r.status = to;
  render();
  stageSync(id, to);
  showToast((to === "rejected" ? "Marked rejected" : "Moved to " + STAGE_LABEL[to].toLowerCase()) + " · " + company, () => {
    const x = row();
    if (x) x.status = from;
    render();
    stageSync(id, from);
  });
}
function typeCol(j) {
  const col = el("div", "tcol");
  col.append(el("div", j.role_type ? "ttype" : "ttype none", j.role_type || (j.described ? "Type unknown" : "No posting text")));
  if (j.tech && j.tech.length) {
    const line = el("div", "tech");
    j.tech.forEach((t) => line.append(el("span", "tk" + (typeof jorevaMine === "function" && jorevaMine(t) ? " mine" : ""), t)));
    col.append(line);
  }
  return col;
}
function rowFor(j) {
  const st = j.savedState || statusOf(j.id, j.alias), done = st !== "new";
  const row = el("div", "row" + (done ? " done" : "") + (st === "skipped" ? " compact" : "") + (!done && state.opened.has(j.id) ? " opened" : ""));
  row.dataset.id = j.id;
  const who = el("div", "who"), t = el("span", "t");
  {
    const f = jorevaFit(j);
    if (f) t.append(el("span", "fit" + (f === "Forte" ? " strong" : ""), f));
  }
  if (!done && state.fresh.has(j.id)) t.append(el("span", "new-badge", "Nouveau"));
  if (j.german) t.append(el("span", "crowd-badge", "Allemand"));
  if (j.closed && !done) t.append(el("span", "closed-badge", "Candidatures fermées"));
  if ((j.applicants || 0) >= 100) t.append(el("span", "crowd-badge", "100+ candidats"));
  if (j.reposted) t.append(el("span", "crowd-badge", "Republiée"));
  if (j.embedded) t.append(el("span", "crowd-badge", "Embarqué / C++"));
  if (j.old_post && !j.reposted) t.append(el("span", "crowd-badge", "Annonce ancienne"));
  if (j.off_profile) t.append(el("span", "crowd-badge", "Hors profil"));
  if (j.apply === "easy") t.append(el("span", "easy-badge", "Candidature simplifiée"));
  if (j.salary) t.append(el("span", "sal-badge" + (j.salary === "Non rémunéré" ? " unpaid" : ""), j.salary));
  const xb = INTERN_TITLE.test(j.title || "") || j.fit === "junior" || j.fit === "junior_fr" || j.fit === "alternance" ? null : expBadge(j.exp);
  if (xb) t.append(xb);
  t.append(document.createTextNode(j.title));
  const pl = j.posted ? postedLabel(j.posted, j.portal) : j.li_posted ? postedLabel(j.li_posted, j.portal).replace("publiée ", "publiée ~") : postedLabel("", j.portal);
  const meta = el("span", "m");
  meta.append(document.createTextNode([j.company, j.location, pl, j.portal + (j.also && j.also.length ? " +" + j.also.join(" +") : ""), !done && j.start ? "début " + j.start.replace(/^début /, "") : ""].filter(Boolean).join(" · ")));
  who.append(t, meta);
  const copy = !done && state.dup.get(j.id);
  if (copy) who.append(el("span", "m dupnote", dupNote(copy)));
  const twin = !done && !copy && twinOf(j);
  if (twin) who.append(el("span", "m dupnote", "Même texte que " + (twin.status === "new" ? "" : twin.status + " : ") + [twin.row.company || "entreprise inconnue", twin.row.title, twin.row.location].filter(Boolean).join(" · ")));
  const acts = el("div", "acts");
  const url = safeUrl(fixGoogle(j));
  if (done) {
    if (url) {
      const a = el("a", "btn", "Ouvrir");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      acts.append(a);
    }
    const m = [j.id, ...j.alias || []].map((k) => state.marks[k]).find(Boolean);
    if (j.offer) {
      const moved = savedLines(j.offer).some((r) => r.status !== "applied" && r.status !== "drafted");
      if (!moved) {
        const u = el("button", "btn text", "Annuler");
        u.type = "button";
        u.onclick = () => {
          u.disabled = true;
          savedUndo(j.offer);
        };
        acts.append(u);
      }
    } else if (m) {
      const undo = el("button", "btn text", "Annuler");
      undo.type = "button";
      undo.onclick = () => [j.id, ...j.alias || []].forEach((k) => {
        if (state.marks[k]) mark(k, "new");
      });
      acts.append(undo);
    }
  } else {
    if (url) {
      const a = el("a", "btn", "Ouvrir");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.addEventListener("click", () => setOpened(j.id));
      acts.append(a);
    }
    const ap = el("button", "btn" + (state.opened.has(j.id) ? " nudge" : ""), "Postulé");
    ap.type = "button";
    ap.onclick = () => answer(j.id, "applied");
    const sk = el("button", "btn text", "Ignorer");
    sk.type = "button";
    sk.onclick = () => answer(j.id, "skipped");
    acts.append(ap, sk);
  }
  if (state.cur === j.id) row.classList.add("cur");
  row.addEventListener("click", (e) => {
    if (matchMedia("(hover: hover) and (pointer: fine)").matches && !e.target.closest("a, button, select, input")) setCur(state.cur === j.id ? "" : j.id);
  });
  const wtext = el("div", "who-text");
  while (who.firstChild) wtext.append(who.firstChild);
  who.append(portalLogo(j), wtext);
  row.append(who, done ? doneCol(j, st) : typeCol(j), acts);
  return row;
}
const SVGNS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs) => {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
};
const MAP = { svg: null, layer: null, panel: null, foot: null, btns: {}, view: null, target: null, raf: 0, last: 0, pts: /* @__PURE__ */ new Map(), g: null, pinch: null, moved: false, counts: {}, off: 0, clusters: [] };
const mapScale = () => (MAP.svg.getBoundingClientRect().width || 800) / MAP.view.w;
const mapClampW = (w) => Math.max(state.mapdata.w / 14, Math.min(state.mapdata.w, w));
function mapClamp(v) {
  const m = state.mapdata, w = mapClampW(v.w), h = w * m.h / m.w;
  return { x: Math.max(0, Math.min(m.w - w, v.x)), y: Math.max(0, Math.min(m.h - h, v.y)), w, h };
}
function mapSet(v) {
  MAP.view = mapClamp(v);
  const b = MAP.view, m = state.mapdata;
  MAP.svg.setAttribute("viewBox", b.x + " " + b.y + " " + b.w + " " + b.h);
  MAP.btns.in.disabled = b.w <= m.w / 14 + 0.5;
  MAP.btns.out.disabled = b.w >= m.w - 0.5;
  drawBubbles();
}
function mapStop() {
  if (MAP.raf) cancelAnimationFrame(MAP.raf);
  MAP.raf = 0;
  MAP.target = null;
}
function mapGo(t) {
  MAP.target = mapClamp(t);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    mapSet(MAP.target);
    MAP.target = null;
    return;
  }
  if (!MAP.raf) {
    MAP.last = 0;
    MAP.raf = requestAnimationFrame(mapStep);
  }
}
function mapStep(now) {
  const t = MAP.target, v = MAP.view;
  if (!t) {
    MAP.raf = 0;
    return;
  }
  if (!MAP.last) MAP.last = now;
  const k = 1 - Math.exp(-Math.max(0, Math.min(0.05, (now - MAP.last) / 1e3)) / 0.08);
  MAP.last = now;
  const n = { x: v.x + (t.x - v.x) * k, y: v.y + (t.y - v.y) * k, w: v.w + (t.w - v.w) * k };
  if (Math.abs(t.x - n.x) < 0.1 && Math.abs(t.y - n.y) < 0.1 && Math.abs(t.w - n.w) < 0.1) {
    mapSet(t);
    MAP.target = null;
    MAP.raf = 0;
    return;
  }
  mapSet(n);
  MAP.raf = requestAnimationFrame(mapStep);
}
function mapZoom(f, cx, cy) {
  const r = MAP.svg.getBoundingClientRect(), v = MAP.view, base = MAP.target || v, m = state.mapdata;
  const fx = cx == null ? 0.5 : (cx - r.left) / r.width, fy = cy == null ? 0.5 : (cy - r.top) / r.height;
  const w = mapClampW(base.w / f), h = w * m.h / m.w;
  mapGo({ x: v.x + fx * v.w - fx * w, y: v.y + fy * v.h - fy * h, w });
}
function mapPointers(svg) {
  const pts = MAP.pts;
  svg.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    MAP.moved = false;
    mapStop();
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    MAP.g = pts.size === 1 ? { x: e.clientX, y: e.clientY, v: { ...MAP.view }, on: false, hist: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }] } : null;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      MAP.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, v: { ...MAP.view }, s: mapScale(), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    }
  });
  svg.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = svg.getBoundingClientRect();
    if (pts.size >= 2 && MAP.pinch) {
      const [a, b] = [...pts.values()], P = MAP.pinch, d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const w = mapClampW(P.v.w * P.d / d), s1 = r.width / w;
      MAP.moved = true;
      mapSet({ x: P.v.x + (P.mx - r.left) / P.s - (mx - r.left) / s1, y: P.v.y + (P.my - r.top) / P.s - (my - r.top) / s1, w });
      return;
    }
    const g = MAP.g;
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.on && Math.hypot(dx, dy) > 6) {
      g.on = true;
      MAP.moved = true;
      try {
        svg.setPointerCapture(e.pointerId);
      } catch (err) {
      }
      svg.classList.add("drag");
    }
    if (g.on) {
      const s = r.width / g.v.w;
      mapSet({ x: g.v.x - dx / s, y: g.v.y - dy / s, w: g.v.w });
      g.hist.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
      if (g.hist.length > 5) g.hist.shift();
    }
  });
  const end = (e) => {
    if (!pts.delete(e.pointerId)) return;
    svg.classList.remove("drag");
    if (pts.size < 2) MAP.pinch = null;
    const g = MAP.g;
    if (g && g.on && pts.size === 0 && g.hist.length > 1 && e.timeStamp - g.hist[g.hist.length - 1].t < 80) {
      const a = g.hist[0], b = g.hist[g.hist.length - 1], dt = (b.t - a.t) / 1e3;
      if (dt > 0) {
        const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
        if (Math.hypot(vx, vy) > 300) {
          const s = mapScale(), v = MAP.view;
          mapGo({ x: v.x - vx * 0.499 / s, y: v.y - vy * 0.499 / s, w: v.w });
        }
      }
    }
    MAP.g = null;
  };
  svg.addEventListener("pointerup", end);
  svg.addEventListener("pointercancel", end);
  svg.addEventListener("wheel", (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    mapZoom(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
  }, { passive: false });
  svg.addEventListener("click", (e) => {
    if (MAP.moved) {
      e.stopPropagation();
      e.preventDefault();
      MAP.moved = false;
    }
  }, true);
  svg.addEventListener("dblclick", (e) => {
    if (!e.target.closest(".bub")) mapZoom(2, e.clientX, e.clientY);
  });
}
const mapR = (n) => Math.min(40, 9 + 3.3 * Math.sqrt(n));
function mapClusters(s) {
  const m = state.mapdata, out = [];
  Object.keys(MAP.counts).sort((a, b) => MAP.counts[b].n - MAP.counts[a].n).forEach((k) => {
    const c = m.cities[k], q = MAP.counts[k], hit = out.find((p) => Math.hypot(p.c.x - c.x, p.c.y - c.y) * s < 0.8 * (mapR(p.n) + mapR(q.n)));
    if (hit) {
      hit.n += q.n;
      hit.f += q.f;
      hit.keys.push(k);
    } else out.push({ c, n: q.n, f: q.f, keys: [k] });
  });
  return out;
}
function pickCity(keys, c) {
  const m = state.mapdata, same = state.city === keys[0];
  state.city = same ? "" : keys[0];
  state.cityKeys = state.city ? keys : [];
  if (state.city) {
    const w = Math.min(MAP.view.w, m.w / 2.6);
    mapGo({ x: c.x - w / 2, y: c.y - w * m.h / m.w / 2, w });
  }
  render();
}
function drawBubbles() {
  const m = state.mapdata, v = MAP.view, s = mapScale(), z = m.w / v.w, pad = 40 / s;
  MAP.clusters = mapClusters(s);
  const nodes = [], labels = [], boxes = [];
  const circ = MAP.clusters.map((q) => ({ p: q, x: (q.c.x - v.x) * s, y: (q.c.y - v.y) * s, r: mapR(q.n) }));
  const hitsBubble = (b, p) => circ.some((q) => {
    if (q.p === p) return false;
    const dx = Math.max(b[0] - q.x, 0, q.x - b[2]), dy = Math.max(b[1] - q.y, 0, q.y - b[3]);
    return dx * dx + dy * dy < q.r * q.r;
  });
  MAP.clusters.forEach((p) => {
    if (p.c.x < v.x - pad || p.c.x > v.x + v.w + pad || p.c.y < v.y - pad || p.c.y > v.y + v.h + pad) return;
    const on = p.keys.some((k) => state.cityKeys.includes(k)), R = mapR(p.n);
    const g = svgEl("g", { class: "bub" + (on ? " on" : ""), transform: "translate(" + p.c.x + " " + p.c.y + ") scale(" + 1 / s + ")", tabindex: "0", role: "button", "aria-label": p.c.name + (p.keys.length > 1 ? " and around" : "") + ": " + p.n + (p.n === 1 ? " role" : " roles") });
    const dot = svgEl("circle", { r: R, class: "dot" });
    if (!on) dot.setAttribute("fill-opacity", (0.6 + 0.4 * (p.f / p.n)).toFixed(2));
    const tt = svgEl("title", {});
    tt.textContent = p.c.name + (p.keys.length > 1 ? " and around" : "") + ": " + p.n + (p.n === 1 ? " role" : " roles") + (p.f ? ", " + p.f + " Fort" : "");
    const cnt = svgEl("text", { class: "cnt" });
    cnt.textContent = p.n;
    g.append(dot, cnt, tt);
    if ((p.n >= 8 || on || z >= 2.2) && p.c.x >= v.x && p.c.x <= v.x + v.w && p.c.y >= v.y && p.c.y <= v.y + v.h) {
      const cx = (p.c.x - v.x) * s, cy = (p.c.y - v.y) * s, bw = 6.4 * p.c.name.length;
      const free = (bx) => {
        const box = [bx, cy - 8, bx + bw, cy + 8];
        return !hitsBubble(box, p) && !boxes.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]) ? box : null;
      };
      const right = free(cx + R + 5), left = free(cx - R - 5 - bw), pick1 = right || left || (on ? [cx + R + 5, cy - 8, cx + R + 5 + bw, cy + 8] : null);
      if (pick1) {
        boxes.push(pick1);
        const lab = svgEl("text", { class: "lab", transform: "translate(" + p.c.x + " " + p.c.y + ") scale(" + 1 / s + ")", x: right || !left ? R + 5 : -(R + 5), y: 4 });
        if (!right && left) lab.setAttribute("text-anchor", "end");
        lab.textContent = p.c.name;
        labels.push(lab);
      }
    }
    const pick = () => pickCity(p.keys, p.c);
    g.addEventListener("click", pick);
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick();
      }
    });
    nodes.push(g);
  });
  MAP.layer.replaceChildren(...nodes, ...labels);
}
function renderPanel() {
  const p = MAP.panel, m = state.mapdata, keep = p.scrollTop, head = el("div", "phead"), body = el("div", "pbody");
  if (state.city) {
    const rows = visible(true).filter((x) => state.cityKeys.includes(cityKey(x.location)) && (state.tab === "pipeline" || statusOf(x.id, x.alias) === state.tab)).sort((a, b2) => (b2.fit === "high") - (a.fit === "high") || (b2.pos || 0) - (a.pos || 0));
    const fort = rows.filter((x) => x.fit === "high").length, name = (m.cities[state.city] || {}).name || "";
    const t = el("div");
    t.append(el("h3", null, name + (state.cityKeys.length > 1 ? " et ses environs" : "")), el("div", "sub", rows.length + (rows.length === 1 ? " offre" : " offres") + (fort ? " · " + fort + " Fort" : "")));
    const b = el("button", "btn", "Toutes les villes");
    b.type = "button";
    b.addEventListener("click", () => {
      state.city = "";
      state.cityKeys = [];
      render();
    });
    head.append(t, b);
    rows.slice(0, 30).forEach((j) => body.append(rowFor(j)));
    if (!rows.length) body.append(el("div", "pmore", "Rien ici avec les filtres actuels."));
    if (rows.length > 30) body.append(el("div", "pmore", "Les 30 meilleures sur " + rows.length + ". Elles sont toutes dans la liste sous la carte."));
  } else {
    const top = mapClusters((MAP.svg.getBoundingClientRect().width || 640) / m.w).sort((a, b) => b.n - a.n), total = top.reduce((a, c) => a + c.n, 0), max = top.length ? top[0].n : 1;
    const t = el("div");
    t.append(el("h3", null, "Offres par ville"), el("div", "sub", total + " offres sur la carte. Choisis une ville pour les voir ici."));
    head.append(t);
    top.slice(0, 14).forEach((c) => {
      const r = el("button", "crow");
      r.type = "button";
      const nm = el("span", "nm", c.c.name);
      if (c.f) nm.append(el("span", "ft", c.f + " Fort"));
      const bar = el("span", "bar"), fill = el("i");
      fill.style.width = Math.max(4, c.n / max * 100) + "%";
      bar.append(fill);
      r.append(nm, bar, el("span", "num", String(c.n)));
      r.addEventListener("click", () => pickCity(c.keys, c.c));
      body.append(r);
    });
    if (top.length > 14) body.append(el("div", "pmore", top.length - 14 + " smaller places: zoom in or search the list."));
  }
  p.replaceChildren(head, body);
  p.scrollTop = keep;
}
function buildMap() {
  const m = state.mapdata, wrap = el("div", "mapwrap"), stage = el("div", "mapstage");
  const svg = svgEl("svg", { viewBox: "0 0 " + m.w + " " + m.h, role: "group", "aria-label": "Map of roles by city" });
  svg.style.setProperty("--ar", m.w / m.h);
  const land = svgEl("g", {});
  [["o", "land-o"], ["fr", "land"]].forEach(([k, cls]) => land.append(svgEl("path", { d: m.paths[k], class: cls })));
  const layer = svgEl("g", {});
  svg.append(land, layer);
  const ctl = el("div", "mapctl"), mk = (label, aria, fn) => {
    const b = el("button", null, label);
    b.type = "button";
    b.setAttribute("aria-label", aria);
    b.addEventListener("click", fn);
    ctl.append(b);
    return b;
  };
  MAP.btns.in = mk("+", "Zoom in", () => mapZoom(1.6));
  MAP.btns.out = mk("−", "Zoom out", () => mapZoom(1 / 1.6));
  mk("⌂", "Show the whole map", () => mapGo({ x: 0, y: 0, w: m.w }));
  const close = el("button", "btn mapclose", "Fermer");
  close.type = "button";
  close.addEventListener("click", () => {
    $("mapbox").dataset.open = "0";
    renderMap();
  });
  stage.append(svg, ctl, close);
  MAP.svg = svg;
  MAP.layer = layer;
  MAP.panel = el("div", "mappanel");
  MAP.foot = el("div", "mapfoot");
  MAP.view = { x: 0, y: 0, w: m.w, h: m.h };
  wrap.append(stage, MAP.panel);
  $("map").replaceChildren(wrap, MAP.foot);
  mapPointers(svg);
  new ResizeObserver(() => {
    const h = svg.getBoundingClientRect().height;
    if (h < 50) return;
    wrap.style.setProperty("--ph", Math.round(h) + "px");
    drawBubbles();
  }).observe(svg);
}
async function renderMap() {
  const box = $("mapbox"), on = box.dataset.open === "1" && state.tab !== "pipeline";
  box.hidden = !on;
  document.body.classList.toggle("mapopen", on);
  $("mapbtn").setAttribute("aria-expanded", String(on));
  $("maplab").textContent = state.city && state.mapdata ? "Carte : " + ((state.mapdata.cities[state.city] || {}).name || "") : "Carte";
  if (!on) return;
  if (!state.mapdata) {
    try {
      const r = await fetch("map.json");
      if (!r.ok) throw new Error();
      state.mapdata = await r.json();
    } catch (e) {
      $("map").textContent = "The map data could not be loaded.";
      return;
    }
  }
  const m = state.mapdata;
  if (!MAP.svg) buildMap();
  MAP.counts = {};
  MAP.off = 0;
  visible(true).filter((x) => state.tab === "pipeline" || statusOf(x.id, x.alias) === state.tab).forEach((x) => {
    const k = cityKey(x.location);
    if (m.cities[k]) {
      const q = MAP.counts[k] || (MAP.counts[k] = { n: 0, f: 0 });
      q.n++;
      if (x.fit === "high") q.f++;
    } else MAP.off++;
  });
  drawBubbles();
  renderPanel();
  MAP.foot.textContent = "Number = roles in that city, darker = more Fort. Drag to move, Ctrl + scroll, pinch or + / − to zoom." + (MAP.off ? " " + MAP.off + " roles have no usable city (in the list, not on the map)." : "");
}
const FOLD_AFTER = 3;
const ageInDays = (iso) => Math.round((Date.parse((/* @__PURE__ */ new Date()).toLocaleDateString("en-CA")) - Date.parse(iso)) / 864e5);
function render() {
  findCopies();
  const v = visible();
  renderMap();
  const counts = { new: 0, applied: 0, skipped: 0 };
  v.forEach((j) => counts[statusOf(j.id, j.alias)]++);
  const extra = savedRows();
  const extraVisible = state.place === "all" && !state.city ? extra : [];
  extraVisible.forEach((j) => counts[j.savedState]++);
  for (const k of Object.keys(counts)) $("n-" + k).textContent = counts[k];
  $("n-saved").textContent = (state.saved || []).filter((o) => savedState(o) === "new").length;
  document.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === state.tab)));
  document.querySelector(".filters").classList.toggle("pipe-only", state.tab === "pipeline" || state.tab === "saved" || state.tab === "sources");
  const hid = new Set(state.prefs.hidden);
  const all = state.jobs.filter((j) => statusOf(j.id, j.alias) === "new" && !j.closed && !isCopy(j) && jvVisible(j) && !hid.has(j.place || "unknown"));
  const core = all.filter((j) => (j.good || []).some((g) => CORE.test(g))).length;
  $("finding").textContent = all.length ? all.length + " à examiner, " + (core ? core + " mentionne" + (core === 1 ? "" : "nt") + " Java, Spring ou Kafka." : "aucune ne mentionne Java, Spring ou Kafka.") : "Rien à examiner. La prochaine mise à jour ajoutera des offres.";
  const nClosed = state.jobs.filter((j) => j.closed && jvVisible(j) && statusOf(j.id, j.alias) === "new" && !hid.has(j.place || "unknown")).length;
  if (state.tab === "new" && nClosed) $("finding").textContent += " " + nClosed + (nClosed === 1 ? " offre fermée est masquée." : " offres fermées sont masquées.");
  const nCopy = state.jobs.filter((j) => isCopy(j) && !j.closed && jvVisible(j) && !hid.has(j.place || "unknown")).length;
  if (state.tab === "new" && nCopy) $("finding").textContent += " " + nCopy + (nCopy === 1 ? " doublon d'une offre déjà répondue est masqué." : " doublons d'offres déjà répondues sont masqués.");
  const r = state.run, nf = all.filter((j) => state.fresh.has(j.id)).length;
  state.runNf = nf;
  renderRunLine();
  const list = $("list");
  list.textContent = "";
  const T = { new: "Nouvelles offres", applied: "Candidatures", skipped: "Ignorées", pipeline: "Suivi", saved: "Offres enregistrées", sources: "Sources" };
  $("title").textContent = T[state.tab] || "Nouvelles offres";
  document.title = state.tab === "new" ? "Joreva" : T[state.tab] + " · Joreva";
  if (state.tab === "pipeline") return renderPipeline(list);
  if (state.tab === "saved") return renderSaved(list);
  if (state.tab === "sources") {
    $("finding").textContent = "";
    return renderSourcesTab(list);
  }
  const rows = v.filter((j) => statusOf(j.id, j.alias) === state.tab).concat(extraVisible.filter((j) => j.savedState === state.tab));
  if (state.tab !== "new") {
    const wait = state.tab === "applied" && hasStages() ? rows.filter((j) => stageOf(j) === "applied" && doneDay(j) && daysSince(doneDay(j)) >= 7).length : 0;
    $("finding").textContent = state.tab === "applied" ? rows.length ? rows.length + " candidature" + (rows.length === 1 ? "" : "s") + "." : "Aucune candidature pour l'instant." : rows.length ? rows.length + " ignorée" + (rows.length === 1 ? "" : "s") + ". Elles restent hors de ta liste ; Annuler permet de les remettre." : "Rien d'ignoré.";
    if (state.tab === "applied" && rows.length) {
      const wk = rows.filter((j) => doneDay(j) && daysSince(doneDay(j)) < 7).length;
      const cells = hasStages() ? [["Applied", rows.length], ["Interviews", rows.filter((j) => stageOf(j) === "interview").length], ["Offers", rows.filter((j) => stageOf(j) === "offer").length]] : [["Candidatures", rows.length], ["Ces 7 derniers jours", wk]];
      list.append(tally(cells));
    }
  }
  if (!rows.length) {
    list.append(el("div", "empty", { new: "Rien à examiner ici.", applied: "Aucune candidature pour l'instant.", skipped: "Rien d'ignoré." }[state.tab]));
    return;
  }
  const dayOf = (j) => state.tab === "new" ? j.first_seen : doneDay(j);
  const days = [...new Set(rows.map(dayOf))].sort().reverse();
  if (days.includes("")) days.push(days.splice(days.indexOf(""), 1)[0]);
  const group = (label, g, d) => {
    const folds = state.tab === "new" && d && ageInDays(d) >= FOLD_AFTER && !state.q.trim() && !state.city && state.place === "all", open = !folds || state.openDays.has(d);
    const head = el(folds ? "button" : "div", "group" + (folds ? " fold" : ""));
    head.append(el("span", "num", label), el("span", "num", g.length + (g.length === 1 ? " offre" : " offres")));
    if (folds) {
      head.type = "button";
      head.dataset.day = d;
      head.setAttribute("aria-expanded", String(open));
      head.onclick = () => {
        if (state.openDays.has(d)) state.openDays.delete(d);
        else state.openDays.add(d);
        render();
        const again = document.querySelector('.group.fold[data-day="' + d + '"]');
        if (again) again.focus({ preventScroll: true });
      };
    }
    list.append(head);
    if (!open) return;
    const card = el("div", "card");
    g.forEach((j) => card.append(rowFor(j)));
    list.append(card);
  };
  for (const d of days) {
    const g = jorevaSort(rows.filter((j) => dayOf(j) === d));
    if (state.tab !== "new") g.sort((a, b) => markTime(b) - markTime(a));
    group(d ? fmtDay(d) : "Plus tôt", g, d);
  }
}
function buildPlaces() {
  const names = { unknown: "Lieu inconnu", "Ile-de-France": "Île-de-France", "Lyon et Rhone-Alpes": "Auvergne-Rhône-Alpes", "Provence-Côte d'Azur": "Provence-Alpes-Côte d'Azur", "Bretagne hors Rennes": "Bretagne (hors Rennes)" };
  const n = {};
  state.jobs.forEach((j) => {
    const k = j.place || "unknown";
    n[k] = (n[k] || 0) + 1;
  });
  const base = ["Lyon et Rhone-Alpes", "Grand Est", "Rennes", "Ile-de-France", "Occitanie", "Hauts-de-France", "Pays de la Loire", "Nouvelle-Aquitaine", "Provence-Côte d'Azur", "Clermont-Ferrand", "Bretagne hors Rennes", "Normandie", "Centre-Val de Loire", "Bourgogne-Franche-Comté"], tail = ["Autre", "unknown"];
  const order = [...base, ...Object.keys(n).filter((k) => !base.includes(k) && !tail.includes(k)).sort(), ...tail];
  const box = $("regions-list");
  box.textContent = "";
  const hid = new Set(state.prefs.hidden);
  order.filter((k) => (n[k] || hid.has(k) || base.includes(k)) && k !== "Autre" && k !== "unknown").forEach((k) => {
    const lab = el("label"), cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !hid.has(k);
    cb.addEventListener("change", () => setRegion(k, cb.checked));
    lab.append(cb, el("span", null, names[k] || (k === "Autre" ? "Autres lieux" : k)), el("span", "n", String(n[k] || 0)));
    box.append(lab);
  });
  const rs = $("regions").querySelector("summary"), lbl = el("span", "lbl", "Régions");
  rs.textContent = "";
  rs.append(lbl);
  if (hid.size) {
    lbl.append(el("span", "long", " (" + hid.size + " masquées)"), el("span", "short", " · " + hid.size));
    rs.title = hid.size + " masquées";
  } else rs.removeAttribute("title");
  const sel = $("place");
  sel.length = 1;
  order.filter((k) => n[k] && k !== "Autre" && k !== "unknown").forEach((k) => {
    const o = document.createElement("option");
    o.value = k;
    o.textContent = (names[k] || (k === "Autre" ? "Autres lieux" : k)) + " (" + n[k] + ")";
    sel.append(o);
  });
  buildTypes();
}
const ORDER = ["offer", "interview", "test", "applied", "drafted", "rejected"];
const STAGE_WORD = { offer: "Offers", interview: "Interviews", test: "Online tests and questionnaires", applied: "Waiting for a reply", drafted: "Drafted, not sent", rejected: "Rejected" };
const MOVE = ["applied", "test", "interview", "offer"];
const PIPE_CAP = 10;
function pipeRow(r, k, canMove) {
  const n = r.date ? daysSince(r.date) : null, ci = MOVE.indexOf(k);
  const row = el("div", "row pipe"), who = el("div", "who");
  who.append(el("span", "t", r.company), el("span", "m", r.role));
  if (/^https?:/.test(r.url || "")) {
    const link = el("a", "m", "Open the offer");
    link.href = r.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    who.append(link);
  }
  const mid = el("div", "doneinfo");
  mid.append(el("span", "stagechip " + k, STAGE_LABEL[k] || (k === "drafted" ? "Drafted" : k)));
  const acts = el("div", "acts datecol");
  const old = k === "applied" && n != null && n >= 14;
  const sub = el("span", "sub num" + (old ? " calmdot" : ""), n == null ? "" : k === "applied" ? (old ? "● " : "") + agoDays(n) : "");
  acts.append(el("span", "num", r.date || "—"), sub);
  row.append(who, mid, acts);
  if (canMove) {
    const a = el("div", "bact");
    if (/^https?:/.test(r.url || "")) {
      const o = el("a", "btn text", "Open");
      o.href = r.url;
      o.target = "_blank";
      o.rel = "noopener noreferrer";
      a.append(o);
    }
    if (ci > 0) {
      const pv = MOVE[ci - 1], label = k === "test" ? "Mark test done" : "← " + STAGE_LABEL[pv];
      const bk = el("button", "btn text", label);
      bk.type = "button";
      bk.onclick = () => moveStage(r.id, pv);
      a.append(bk);
    }
    if (ci >= 0 && ci < MOVE.length - 1 && k !== "applied") {
      const nx = MOVE[ci + 1], b = el("button", "btn", "→ " + STAGE_LABEL[nx]);
      b.type = "button";
      b.onclick = () => moveStage(r.id, nx);
      a.append(b);
    }
    if (k !== "rejected") {
      const rj = el("button", "btn text", "Rejected");
      rj.type = "button";
      rj.onclick = () => moveStage(r.id, "rejected");
      a.append(rj);
    }
    if (a.childNodes.length) row.append(a);
  }
  return row;
}
function renderPipeline() {
}
const savedRows = () => [];
const savedIdsOf = (o) => [o.id];
const savedAsRow = () => null;
const savedLines = () => [];
const savedState = () => "new";
function savedClear() {
}
function renderSaved() {
}
async function loadSaved() {
}
function initVisit() {
  const now = Date.now(), cur = state.jobs.map((j) => j.id);
  let v = null;
  try {
    v = JSON.parse(store.get("jd-visit") || "null");
  } catch (e) {
    v = null;
  }
  if (!v || !Array.isArray(v.seen)) v = { t: now, seen: cur, fresh: [] };
  else if (now - v.t > 30 * 60 * 1e3) {
    const had = new Set(v.seen);
    v = { t: now, seen: cur, fresh: cur.filter((id) => !had.has(id)) };
  } else {
    v.t = now;
    v.seen = [.../* @__PURE__ */ new Set([...v.seen, ...cur])];
  }
  store.set("jd-visit", JSON.stringify(v));
  state.fresh = new Set(v.fresh);
}
function applyTheme(mode) {
  const root = document.documentElement;
  if (mode === "dark" || mode === "light") root.dataset.theme = mode;
  else delete root.dataset.theme;
  $("theme").textContent = "Thème : " + ({ auto: "auto", dark: "sombre", light: "clair" }[mode] || mode);
}
function setRegion(name, shown) {
  const h = new Set(state.prefs.hidden);
  shown ? h.delete(name) : h.add(name);
  state.prefs = { ...state.prefs, hidden: [...h], t: Date.now() };
  store.set("jd-prefs", JSON.stringify(state.prefs));
  buildPlaces();
  render();
  if (state.token) api("POST", { prefs: state.prefs }).then(() => setSync("on")).catch(() => setSync("err"));
}
function skeleton() {
  const card = el("div", "card skel");
  for (let i = 0; i < 4; i++) {
    const r = el("div", "row");
    const a = el("div");
    a.append(el("span", "bone"), el("span", "bone s"));
    r.append(a, el("div"), el("div"));
    card.append(r);
  }
  $("list").textContent = "";
  $("list").append(card);
}
function dataAge() {
  if (!state.generated) return null;
  const d = new Date(/(Z|[+-][0-9]{2}:?[0-9]{2})$/.test(state.generated) ? state.generated : state.generated + "Z");
  return isNaN(d) ? null : { d, m: Math.round((Date.now() - d) / 6e4) };
}
function renderRunLine() {
  const r = state.run || {}, nf = state.runNf || 0, a = dataAge();
  $("run").textContent = (nf ? nf + " nouvelle" + (nf === 1 ? "" : "s") + " depuis ta dernière visite. " : "") + (r.total ? "Last run: " + r.total.toLocaleString("en-GB") + " results, " + (r.seen || 0).toLocaleString("en-GB") + " already seen, " + (r.area || 0) + " outside the area" + (a ? ", finished " + (a.m < 2 ? "just now" : a.m < 60 ? a.m + " min ago" : a.m < 1440 ? Math.round(a.m / 60) + " h ago" : Math.round(a.m / 1440) + " d ago") : "") + "." : "");
}
function showUpdated() {
  const a = dataAge(), el2 = $("updated");
  if (!a) {
    el2.textContent = "";
    return;
  }
  const m = a.m;
  el2.textContent = m < 2 ? "Mis à jour à l'instant" : "Mis à jour il y a " + (m < 60 ? m + " min" : m < 1440 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + " j");
  el2.title = a.d.toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
  el2.classList.toggle("stale", m > 26 * 60);
  const el22 = $("updated2");
  if (el22) {
    el22.textContent = el2.textContent;
    el22.title = el2.title;
    el22.classList.toggle("stale", m > 26 * 60);
  }
  renderRunLine();
}
setInterval(showUpdated, 6e4);
async function load() {
  skeleton();
  try {
    const r = await fetch("/api/feed", { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const d = await r.json();
    state.jobs = (d.jobs || []).filter((j) => !HIDDEN_PLACES.has(j.place));
    state.run = d.run || {};
    state.generated = d.generated || "";
    showUpdated();
    initVisit();
    buildPlaces();
    render();
    if (ROLE_LINK) focusRole(ROLE_LINK);
    pullAndPush();
  } catch (e) {
    const box = el("div", "card err");
    box.append(el("span", null, "Impossible de charger les offres. Les dernières données ne sont pas disponibles."));
    const b = el("button", "btn", "Réessayer");
    b.type = "button";
    b.onclick = load;
    box.append(b);
    $("list").textContent = "";
    $("list").append(box);
    $("finding").textContent = "Les dernières données n'ont pas pu être chargées.";
  }
}
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
  state.tab = b.dataset.tab;
  render();
}));
$("fit").addEventListener("change", (e) => {
  state.fit = e.target.value;
  render();
});
$("mapbtn").addEventListener("click", () => {
  const b = $("mapbox");
  b.dataset.open = b.dataset.open === "1" ? "0" : "1";
  renderMap();
});
function buildTypes() {
  const n = {};
  for (const j of state.jobs) for (const t of (j.role_type || "").split(" / ")) if (t) n[t] = (n[t] || 0) + 1;
  const box = $("types-list");
  box.textContent = "";
  for (const t of Object.keys(n).sort((a, b) => n[b] - n[a])) {
    const lab = el("label"), cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = state.rtype.has(t);
    cb.addEventListener("change", () => {
      cb.checked ? state.rtype.add(t) : state.rtype.delete(t);
      render();
    });
    lab.append(cb, el("span", null, t), el("span", "n", String(n[t])));
    box.append(lab);
  }
  const rs = $("types").querySelector("summary");
  rs.textContent = state.rtype.size ? "Type (" + state.rtype.size + ")" : "Type";
}
$("place").addEventListener("change", (e) => {
  state.place = e.target.value;
  render();
});
document.addEventListener("pointerdown", (e) => {
  for (const id of ["regions", "types"]) {
    const r = $(id);
    if (r.open && !r.contains(e.target)) r.open = false;
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    $("regions").open = false;
    $("types").open = false;
  }
});
$("q").addEventListener("input", (e) => {
  state.q = e.target.value;
  render();
});
let theme = store.get("jd-theme") || "auto";
applyTheme(theme);
$("theme").addEventListener("click", () => {
  theme = { auto: "dark", dark: "light", light: "auto" }[theme];
  store.set("jd-theme", theme === "auto" ? null : theme);
  applyTheme(theme);
});
load();
const PULL = { box: null, y: 0, x: 0, d: 0, on: false, busy: false, need: 70 };
function pullShow(d, text, cls) {
  if (!PULL.box) {
    PULL.box = el("div", "ptr");
    PULL.box.setAttribute("role", "status");
    PULL.box.append(el("span", "spin"), el("span", "txt"));
    document.body.append(PULL.box);
  }
  PULL.box.className = "ptr show" + (cls ? " " + cls : "");
  PULL.box.style.setProperty("--pull", Math.round(Math.min(d, 96)) + "px");
  PULL.box.lastChild.textContent = text;
}
const pullHide = () => {
  if (PULL.box) PULL.box.className = "ptr";
};
async function refreshData() {
  const r = await fetch("/api/feed", { cache: "no-store" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const d = await r.json();
  state.jobs = (d.jobs || []).filter((j) => !HIDDEN_PLACES.has(j.place));
  state.run = d.run || {};
  state.generated = d.generated || "";
  showUpdated();
  initVisit();
  buildPlaces();
  $("place").value = state.place;
  render();
  await pullAndPush();
}
async function pullRefresh() {
  PULL.busy = true;
  pullShow(PULL.need, "Actualisation", "busy");
  let text = "Mis à jour";
  try {
    if (navigator.onLine === false) throw new Error("offline");
    await refreshData();
    if (state.sync === "err") text = "Offres à jour, synchro échouée";
  } catch (e) {
    text = navigator.onLine === false ? "Hors ligne" : "Échec de l'actualisation";
  }
  pullShow(PULL.need, text, "done");
  setTimeout(() => {
    PULL.busy = false;
    pullHide();
  }, 900);
}
function pullMove(e) {
  const t = e.touches[0], dy = t.clientY - PULL.y, dx = t.clientX - PULL.x;
  if (!PULL.on) {
    if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
    if (dy <= 0 || Math.abs(dx) > dy || window.scrollY > 0 || e.touches.length > 1) return pullEnd(true);
    PULL.on = true;
  }
  if (e.cancelable) e.preventDefault();
  PULL.d = Math.max(0, dy) * 0.5;
  pullShow(PULL.d, PULL.d >= PULL.need ? "Relâche pour actualiser" : "Tire pour actualiser", PULL.d >= PULL.need ? "ready" : "");
}
function pullEnd(cancel) {
  document.removeEventListener("touchmove", pullMove);
  const go = PULL.on && cancel !== true && PULL.d >= PULL.need;
  PULL.on = false;
  PULL.d = 0;
  if (go) pullRefresh();
  else if (!PULL.busy) pullHide();
}
document.addEventListener("touchstart", (e) => {
  if (PULL.busy || e.touches.length !== 1 || window.scrollY > 0 || document.querySelector("dialog[open]") || e.target.closest("#mapbox, .regions-list, input, select, textarea")) return;
  PULL.y = e.touches[0].clientY;
  PULL.x = e.touches[0].clientX;
  PULL.on = false;
  document.addEventListener("touchmove", pullMove, { passive: false });
}, { passive: true });
document.addEventListener("touchend", () => pullEnd(false));
document.addEventListener("touchcancel", () => pullEnd(true));
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {
}));
