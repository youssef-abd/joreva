"use strict";
(() => {
  const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const spaced = (s) => fold(s).replace(/\bst\b\.?-?/g, "saint ").replace(/\bste\b\.?-?/g, "sainte ").replace(/\bfull[ -]stack\b/g, "fullstack").replace(/[^a-z0-9+#]+/g, " ").replace(/\bgeneva\b/g, "geneve").replace(/\bgenf\b/g, "geneve").replace(/\bbern\b/g, "berne").replace(/\bbasel\b/g, "bale").replace(/\bluzern\b/g, "lucerne").replace(/\bbrussels\b/g, "bruxelles").trim();
  const GENERIC = /\b(group|groupe|sa|ag|sas|sarl|gmbh|en france|france|switzerland|suisse|systems|technologies|holding|international)\b/g;
  const memo = (f) => {
    const m = /* @__PURE__ */ new Map();
    return (k) => {
      let v = m.get(k);
      if (v === void 0) m.set(k, v = f(k));
      return v;
    };
  };
  const cnorm = memo((c) => fold(c).replace(GENERIC, " ").replace(/[^a-z0-9]/g, ""));
  const sameCompany = (a, b) => {
    a = cnorm(a);
    b = cnorm(b);
    if (a && a === b) return true;
    if (a.length < 4 || b.length < 4) return false;
    return a.startsWith(b) || b.startsWith(a) || Math.min(a.length, b.length) >= 8 && (a.includes(b) || b.includes(a));
  };
  const family = memo((c) => {
    const m = /^(capgemini|sogeti|sopra|thales|tcs|tataconsultancyservices)/.exec(cnorm(c));
    if (!m) return "";
    if (m[1] === "sogeti") return "capgemini";
    if (m[1] === "tataconsultancyservices") return "tcs";
    return m[1];
  });
  const sameGroup = (a, b) => !!family(a) && family(a) === family(b) || sameCompany(a, b);
  const reposter = memo((c) => /^talentsh/.test(cnorm(c)));
  const SYN = {
    internship: "stage",
    intern: "stage",
    stagiaire: "stage",
    trainee: "stage",
    ia: "ai",
    developpeur: "developer",
    developpeuse: "developer",
    ingenieur: "engineer",
    ingenieure: "engineer",
    logiciel: "software",
    logiciels: "software",
    donnees: "data",
    etudes: "studies",
    architecte: "architect",
    informatique: "it",
    reseau: "network",
    securite: "security",
    ingenierie: "engineering"
  };
  const DROP = new Set("mois month months nb se euse trice rice fin end de du des la le les en et pour dans au aux un une the of and for in to with on at fh hf hfx mf fm mfd wmd ans year".split(" "));
  const INTERN = /* @__PURE__ */ new Set(["stage", "stages", "stagiaire", "internship", "intern", "trainee"]);
  const VAGUE = /* @__PURE__ */ new Set([
    "",
    "france",
    "auvergne rhone alpes",
    "ile de france",
    "grand est",
    "occitanie",
    "provence alpes cote d azur",
    "nouvelle aquitaine",
    "hauts de france",
    "pays de la loire",
    "bretagne",
    "normandie",
    "bourgogne franche comte",
    "centre val de loire",
    "suisse",
    "switzerland",
    "remote",
    "teletravail",
    "hybride"
  ]);
  const cityOf = (loc) => {
    const c = spaced(String(loc || "").split(",")[0].replace(/\(.*?\)/g, " ")).replace(/\b\d+(e|er|eme)?\b/g, " ").replace(/^\s*greater (.+?) (metropolitan region|metropolitan area|area|region)\s*$/, "$1").replace(/\s+/g, " ").trim();
    return VAGUE.has(c) ? "" : c;
  };
  function read(title, loc, cities) {
    let t = " " + spaced(title) + " ";
    const named = /* @__PURE__ */ new Set();
    for (const c of cities) if (t.includes(" " + c + " ")) {
      named.add(c);
      t = t.split(" " + c + " ").join(" ");
    }
    const words = t.split(" ").filter((w) => w.length > 1 && !/^\d+(e|er|eme)?$/.test(w));
    const raw = [...new Set(words.filter((w) => !INTERN.has(w) && !DROP.has(w)))].sort();
    const canon = [...new Set(words.filter((w) => !DROP.has(w)).map((w) => SYN[w] || w).filter((w) => w !== "stage" && w !== "stages"))].sort();
    return { raw: raw.join(" "), n: raw.length, canon: canon.join(" "), named, city: cityOf(loc) };
  }
  const stem = (title, cities) => {
    const m = /^(.*\S)\s+[-–|]\s+[^-–|]+$/.exec(String(title || "").replace(/\s*\([^)]*\)\s*$/, ""));
    if (!m) return "";
    const r = read(m[1], "", cities);
    return r.n >= 4 ? r.canon : "";
  };
  const sameCity = (a, b) => {
    const of = (x) => x.named.size ? [...x.named] : x.city ? [x.city] : [], B = of(b);
    return of(a).some((c) => B.includes(c));
  };
  const idsOf = (j) => [j.id, ...j.alias || []];
  const byIds = (jobs) => {
    const m = /* @__PURE__ */ new Map();
    for (const j of jobs) for (const i of idsOf(j)) m.set(i, j);
    return m;
  };
  function answered(pipeline, marks, jobs) {
    const rows = (pipeline || []).slice(), have = new Set(rows.map((r) => r.id)), by = byIds(jobs);
    for (const [id, m] of Object.entries(marks || {})) {
      const j = by.get(id);
      if (!m || have.has(id) || m.s !== "applied" && m.s !== "skipped") continue;
      const company = m.company || j && j.company, role = m.title || j && j.title;
      if (company && role) rows.push({ id, company, role, loc: m.loc || j && j.location || "", status: m.s });
    }
    return rows;
  }
  function find(jobs, apps) {
    const by = byIds(jobs), cities = [...new Set(jobs.map((j) => cityOf(j.location)).concat(apps.map((a) => cityOf(a.loc))))].filter((c) => c.length > 2).sort((a, b) => b.length - a.length);
    const done = /* @__PURE__ */ new Set(), list = [];
    for (const a of apps) {
      if (!a.company || a.status === "drafted") continue;
      done.add(a.id);
      const own = by.get(a.id);
      if (own) idsOf(own).forEach((i) => done.add(i));
      let loc = a.loc || own && own.location || "";
      if (!a.loc && own && a.channel === "email" && jobs.some((j) => j !== own && sameGroup(j.company, own.company) && fold(j.title) === fold(own.title) && cityOf(j.location) !== cityOf(own.location))) loc = "";
      list.push({ a, loc, r: read(a.role, loc, cities) });
    }
    const out = /* @__PURE__ */ new Map(), stemOf = memo((title) => stem(title, cities));
    for (const j of jobs) {
      if (!j.company || idsOf(j).some((i) => done.has(i))) continue;
      let r = null;
      for (const { a, loc, r: b } of list) {
        const group = sameGroup(j.company, a.company), repost = !group && (reposter(j.company) || reposter(a.company));
        if (!group && !repost) continue;
        r = r || read(j.title, j.location, cities);
        const same = !!r.canon && (group ? r.canon === b.canon : r.raw === b.raw && r.n >= 2);
        if (!same) {
          const s = group ? stemOf(j.title) : "";
          if (!s || s !== stemOf(a.role)) continue;
        }
        const hide = same && sameCity(r, b);
        if (!hide && (a.status === "skipped" || repost && r.n < 4)) continue;
        if (hide || !out.has(j.id)) out.set(j.id, { hide, title: a.role, company: a.company, city: loc || [...b.named][0] || "", status: a.status, stem: !same, repost, jobCity: r.city });
        if (hide) break;
      }
    }
    return out;
  }
  const flagged = (j) => !!(j.closed || (j.applicants || 0) >= 100 || j.reposted || j.old_post || j.portal === "google-jobs" || j.embedded || j.off_profile || j.german);
  const recent = (j, now) => (j.first_seen || "") >= new Date(now - 864e5).toISOString().slice(0, 10);
  globalThis.DeskDup = { find, answered, flagged, recent };
})();
