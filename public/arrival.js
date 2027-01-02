"use strict";
// First-visit arrival (his go 2026-12-05, mockup KfJn9TuPoSC18fXUVef7CD): headline, live proof figures and "Où cherches-tu ?"
// region chips. A chip hides every other region (same prefs path as the Regions box); then a scope line with "Changer".
// On a phone the filters fold behind one "Filtres" button. onboard.js waits on window.jorevaArrival before its tour.
(() => {
  const KEY = "jd-arrived";
  // index.html hides the page on a first visit before it paints (class arrive-wait); show it once the welcome screen is up or not needed. 8 s safety net.
  const reveal = () => document.documentElement.classList.remove("arrive-wait");
  setTimeout(reveal, 8000);
  const NAMES = { "Ile-de-France": "Île-de-France", "Lyon et Rhone-Alpes": "Auvergne-Rhône-Alpes", "Provence-Côte d'Azur": "Provence-Alpes-Côte d'Azur", "Bretagne hors Rennes": "Bretagne (hors Rennes)" };
  const nameOf = (k) => NAMES[k] || k;
  // "Où on regarde" disclosure under the proof line (his request 2026-12-20): same real logos as the per-role badge (app.js's portalLogo).
  // COMPANY_PAGES: update when .agents/skills/company-boards-search/companies.json's company count changes materially (99 on 2026-12-20).
  const COMPANY_PAGES = 120;
  const WHERE_LOOK = { linkedin: "LinkedIn", indeed: "Indeed", hellowork: "HelloWork", wttj: "Welcome to the Jungle", jobteaser: "JobTeaser", quirecrute: "QuiRecrute", freehire: "Freehire", polytech: "Polytech career", jooble: "Jooble", moovijob: "Moovijob", jobup: "Jobup", swissdevjobs: "SwissDevJobs", iagora: "iAgora", talent: "talent.com", monpremierposte: "MonPremierPoste", "jobs-ch": "jobs.ch", wejob: "WeJob", nexthink: "Nexthink", freework: "Free-Work", taleez: "Taleez", spaceindividuals: "Space Individuals", meteojob: "Meteojob", nostalents: "Nos Talents Nos Emplois", jobijoba: "Jobijoba", bebee: "bebee", walt: "Walt", chooseyourboss: "Chooseyourboss", jobroom: "Job-Room", ictcareer: "ictcareer.ch", jobslu: "jobs.lu", darwin: "Darwin Recruitment", azerit: "Azerit Stages", metaintro: "Metaintro", wizbii: "Wizbii", stagefr: "Stage.fr", cailloo: "Cailloo", lesjeudis: "LesJeudis", efc: "eFinancialCareers", aeom: "All Eyes On Me", workinlux: "Work in Luxembourg", jobfinder: "Jobfinder", studentlu: "Student.lu", letudiant: "L'Étudiant", helvejobs: "HelveJobs", welovedevs: "WeLoveDevs", inria: "Inria" };
  let done;
  window.jorevaArrival = new Promise((r) => (done = r));

  // Anonymous counts (/api/ev): each name at most once a day per browser, nothing that identifies the visitor is sent.
  const today = new Date().toISOString().slice(0, 10);
  function track(name) {
    let e; try { e = JSON.parse(store.get("jd-ev") || "null"); } catch (x) { e = null; }
    if (!e || e.day !== today) e = { day: today, sent: [] };
    if (e.sent.includes(name)) return;
    e.sent.push(name); store.set("jd-ev", JSON.stringify(e));
    try { navigator.sendBeacon("/api/ev", JSON.stringify({ name })); } catch (x) { /* counting is best effort */ }
  }
  const first = store.get("jd-first") || today;
  store.set("jd-first", first);
  track("a_visit");
  if (first < today) track("a_return");
  document.addEventListener("click", (ev) => {
    if (ev.target.closest && ev.target.closest("#mapbtn")) track("a_map");  // the full-screen map (D) opened: is the map used after the first screen?
    const b = ev.target.closest && ev.target.closest(".row .btn");
    if (!b) return;
    if (b.tagName === "A") track("a_open");
    else if (b.textContent.trim() === "Postulé") track("a_applied");
  }, true);

  const openJobs = () => state.jobs.filter((j) => !j.closed && !isCopy(j) && (typeof jorevaShow !== "function" || jorevaShow(j)) && !(window.DeskDup && DeskDup.flagged(j)));
  function counts() {
    const n = {};
    openJobs().forEach((j) => { const k = j.place || "unknown"; if (k !== "unknown" && k !== "Autre") n[k] = (n[k] || 0) + 1; });
    return n;
  }

  function savePrefs(hidden) {
    state.prefs = { ...state.prefs, hidden, arrived: true, t: Date.now() };
    store.set("jd-prefs", JSON.stringify(state.prefs));
    store.set(KEY, "1");
    buildPlaces(); render();
    if (state.token) api("POST", { prefs: state.prefs }).catch(() => {});
  }

  function choose(keys) {  // keys = null or empty: everywhere
    const all = Object.keys(counts()), some = keys && keys.size;
    track(some ? "a_pick" : "a_all");
    panel.remove(); document.body.classList.remove("arriving"); reveal();
    savePrefs(some ? [...new Set([...(state.prefs.hidden || []), ...all])].filter((x) => !keys.has(x)) : []);
    scrollTo(0, 0); done();
  }

  // Map of the region picker (2026-12-05): one bubble per region, at the average place of its roles; bubbles and chips select together.
  const picked = new Set();
  let mapData = null;
  const loadMap = fetch("map.json").then((r) => (r.ok ? r.json() : null)).then((m) => { mapData = m; }).catch(() => {});
  function spots(n) {
    const sum = {};
    openJobs().forEach((j) => {
      const k = j.place, c = mapData.cities[cityKey(j.location)];
      if (!c || !n[k]) return;
      const s = sum[k] || (sum[k] = { x: 0, y: 0, c: 0 }); s.x += c.x; s.y += c.y; s.c++;
    });
    const list = Object.keys(sum).filter((k) => n[k] >= 3).map((k) => ({ k, n: n[k], x: sum[k].x / sum[k].c, y: sum[k].y / sum[k].c, r: Math.max(26, Math.sqrt(n[k]) * 5.6) }));  // regions under 3 roles: chips only
    for (let it = 0; it < 60; it++) for (const a of list) for (const b of list) {  // push overlapping bubbles apart
      if (a === b) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, need = a.r + b.r + 6;
      if (d < need) { const m = (need - d) / 2 / d; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m; }
    }
    return list;
  }
  function drawMap(n, box) {
    if (!mapData) return;
    const svg = svgEl("svg", { viewBox: "0 0 " + mapData.w + " " + mapData.h, class: "arrive-map", "aria-hidden": "true", preserveAspectRatio: "xMidYMid meet" });
    [["o", "land-o"], ["fr", "land"]].forEach(([k, cls]) => svg.append(svgEl("path", { d: mapData.paths[k], class: cls })));
    const list = spots(n), boxes = [];  // a name goes below its bubble, else above, else it is left out (the chips still name every region)
    const onCircle = (b, c) => Math.hypot(Math.max(b.x1, Math.min(c.x, b.x2)) - c.x, Math.max(b.y1, Math.min(c.y, b.y2)) - c.y) < c.r + 4;  // nearest point of the box is inside the bubble
    const hits = (b) => boxes.some((o) => b.x1 < o.x2 && b.x2 > o.x1 && b.y1 < o.y2 && b.y2 > o.y1) || list.some((c) => onCircle(b, c));
    [...list].sort((a, b) => b.n - a.n).forEach((s) => {
      const w = shortName(s.k).length * 10.5, below = { x1: s.x - w / 2, x2: s.x + w / 2, y1: s.y + s.r + 4, y2: s.y + s.r + 28 }, above = { x1: below.x1, x2: below.x2, y1: s.y - s.r - 30, y2: s.y - s.r - 6 };
      s.label = !hits(below) ? (boxes.push(below), s.y + s.r + 22) : !hits(above) ? (boxes.push(above), s.y - s.r - 12) : null;
    });
    list.forEach((s) => {
      const g = svgEl("g", { class: "abub" + (picked.has(s.k) ? " on" : ""), "data-k": s.k });
      const t = svgEl("text", { x: s.x, y: s.y }); t.textContent = s.n;
      g.append(svgEl("circle", { cx: s.x, cy: s.y, r: s.r }), t);
      if (s.label !== null) { const nm = svgEl("text", { x: s.x, y: s.label, class: "nm big" }); nm.textContent = shortName(s.k); g.append(nm); }
      g.addEventListener("click", () => toggle(s.k));
      svg.append(g);
    });
    box.append(svg);
  }
  function toggle(k) { picked.has(k) ? picked.delete(k) : picked.add(k); refresh(); }
  function refresh() {
    const n = counts(), sel = [...picked].reduce((s, x) => s + (n[x] || 0), 0);
    panel.querySelectorAll("[data-k]").forEach((e) => { const on = picked.has(e.dataset.k); e.classList.toggle("on", on); if (e.tagName === "BUTTON") e.setAttribute("aria-pressed", String(on)); });
    const go = panel.querySelector(".arrive-go");
    go.textContent = picked.size ? "Voir les " + sel + " stages" : "Choisis ta région pour voir tes stages";
    go.disabled = !picked.size;
  }

  const SHORT = { "Provence-Alpes-Côte d'Azur": "PACA", "Auvergne-Rhône-Alpes": "Auvergne-Rhône-A.", "Bretagne (hors Rennes)": "Bretagne" };
  const shortName = (k) => SHORT[nameOf(k)] || nameOf(k);

  // Full-screen first screen, as in the mockup (2026-12-06): the map fills the page; a glass card on the left (desktop) or a sheet at the bottom (phone).
  const panel = el("section", "arrive");
  panel.setAttribute("aria-label", "Choisis tes régions");
  function draw() {
    const n = counts(), total = openJobs().length;
    const removed = state.jobs.filter((j) => !j.closed && (isCopy(j) || (window.DeskDup && DeskDup.flagged(j)))).length;
    const portals = new Set(state.jobs.map((j) => j.portal).filter(Boolean)).size;
    const hot = openJobs().filter((j) => (j.applicants || 0) >= 100).length;  // real count, same field as app.js's "100+ candidats" badge
    panel.textContent = "";
    panel.append(el("div", "arrive-glow a"), el("div", "arrive-glow b"));
    const stage = el("div", "arrive-stage");
    drawMap(n, stage);
    const card = el("div", "arrive-card");
    const top = el("div", "arrive-top");
    // Hook copy (marketing-skills copywriting + psychology pass, his go 2026-12-20): pain-relief headline with the live count as
    // proof, "Gratuit" stated plainly (zero-price effect), not a feature description.
    const brand = el("div", "arrive-brand"); brand.append(document.createTextNode("Joreva"), el("span", "arrive-free", "Gratuit"));
    top.append(brand, el("h1", null, "Arrête de chercher. " + total + " stages t'attendent déjà."),
      el("p", "arrive-sub", "Joreva lit " + (portals + COMPANY_PAGES) + " sources chaque jour : LinkedIn, Welcome to the Jungle, HelloWork, Indeed, JobTeaser, Stage.fr, LesJeudis et " + COMPANY_PAGES + " pages carrière d'entreprises. Il retire les doublons avant que tu les voies."));
    const sheet = el("div", "arrive-sheet");
    const proof = el("ul", "arrive-proof");
    const proofItems = [[total, "stages ouverts en ce moment"], [portals + COMPANY_PAGES, "sources : LinkedIn, Indeed, WTTJ, HelloWork, JobTeaser… et " + COMPANY_PAGES + " pages carrière"], [removed, "doublons et reposts retirés automatiquement : des heures de tri en moins"]];
    if (hot) proofItems.push([hot, "stages ont déjà 100+ candidatures : vois les nouvelles avant d'en arriver là"]);  // loss aversion, only shown when genuinely true
    proofItems.forEach(([v, t]) => { const li = el("li"); li.append(el("b", "num", String(v)), el("span", null, t)); proof.append(li); });

    // Trust strip (his request 2026-12-20, backed by the CRO skill's "recognizable logos, placed near the benefit claim" rule):
    // real logos shown right away, no click needed -- the full per-source breakdown stays behind the toggle below, only the strip is always-on.
    const byPortal = {};
    openJobs().forEach((j) => { if (j.portal) byPortal[j.portal] = (byPortal[j.portal] || 0) + 1; });
    const stripKeys = Object.keys(byPortal).filter((k) => WHERE_LOOK[k]).sort((a, b) => byPortal[b] - byPortal[a]).slice(0, 7);  // career pages left out: no real logo, only a letter (his request 2027-01-01)
    const strip = el("div", "arrive-strip");
    stripKeys.forEach((k) => {
      const logo = k === "company-boards"
        ? portalLogo({ portal: "company-boards", company: "Pages carrière" })
        : portalLogo({ portal: k, company: WHERE_LOOK[k] });
      logo.title = k === "company-boards" ? "Pages carrière d'entreprises" : WHERE_LOOK[k];
      strip.append(logo);
    });

    const whereToggle = el("button", "arrive-where-toggle"); whereToggle.type = "button";
    whereToggle.setAttribute("aria-expanded", "false"); whereToggle.setAttribute("aria-controls", "arriveWhere");
    whereToggle.append(svgEl("svg", { class: "chev", viewBox: "0 0 24 24", fill: "none" }), document.createTextNode("Voir toutes les sources"));
    whereToggle.firstChild.append(svgEl("path", { d: "M9 6l6 6-6 6", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }));
    const wherePanel = el("div", "arrive-where"); wherePanel.id = "arriveWhere";
    const whereInner = el("div", "arrive-where-inner");
    if (byPortal["company-boards"]) {
      const cat = el("div", "where-cat"); cat.append(el("h3", null, "Directement chez l'entreprise"));
      const grid = el("div", "where-grid");
      const chip = el("span", "where-chip big");
      chip.append(document.createTextNode(COMPANY_PAGES + "+ pages carrière"));
      grid.append(chip); cat.append(grid); whereInner.append(cat);
    }
    const boards = Object.keys(byPortal).filter((k) => k !== "company-boards" && WHERE_LOOK[k]).sort((a, b) => byPortal[b] - byPortal[a]);
    if (boards.length) {
      const cat = el("div", "where-cat"); cat.append(el("h3", null, "Sites d'offres"));
      const grid = el("div", "where-grid");
      boards.forEach((k) => {
        const chip = el("span", "where-chip");
        chip.append(portalLogo({ portal: k, company: WHERE_LOOK[k] }), document.createTextNode(WHERE_LOOK[k]));
        grid.append(chip);
      });
      cat.append(grid); whereInner.append(cat);
    }
    whereInner.append(el("div", "where-foot", (boards.length + (byPortal["company-boards"] ? 1 : 0)) + " sources vérifiées à chaque passage · stages, tes régions."));
    wherePanel.append(whereInner);
    whereToggle.addEventListener("click", () => {
      const open = whereToggle.getAttribute("aria-expanded") === "true";
      whereToggle.setAttribute("aria-expanded", String(!open));
      wherePanel.classList.toggle("open", !open);
      track(open ? "a_where_close" : "a_where_open");
    });
    const ask = el("div", "arrive-ask");
    ask.append(el("h2", null, "Où cherches-tu ?"), el("span", null, "Touche une ou plusieurs régions sur la carte."));    const chips = el("div", "arrive-chips");
    const keys = Object.keys(n).sort((a, b) => n[b] - n[a]);
    keys.forEach((k, i) => {
      const b = el("button", "chip" + (i >= 8 ? " more" : "")); b.type = "button"; b.dataset.k = k; b.setAttribute("aria-pressed", "false");
      b.append(el("span", null, nameOf(k)), el("span", "n num", String(n[k])));
      b.addEventListener("click", () => toggle(k));
      chips.append(b);
    });
    const more = el("button", "arrive-more"); more.type = "button";
    const setMore = () => { const open = chips.classList.contains("all"); more.textContent = open ? "Moins de régions" : "Toutes les régions (" + keys.length + ")"; more.setAttribute("aria-expanded", String(open)); };
    more.addEventListener("click", () => { chips.classList.toggle("all"); setMore(); });
    setMore();
    const go = el("button", "arrive-go"); go.type = "button";
    go.addEventListener("click", () => choose(picked));
    const all = el("button", "arrive-all", "Voir les " + total + " stages, partout en France"); all.type = "button";
    all.addEventListener("click", () => choose(null));
    top.append(proof, strip, whereToggle, wherePanel);
    const swipe = el("p", "arrive-swipe", "Ou glisse pour voir toutes les régions →");  // phone only: the chips are one sideways row there
    chips.addEventListener("scroll", () => swipe.classList.add("seen"), { once: true, passive: true });
    sheet.append(ask, swipe, chips, more, go, all);
    card.append(top, sheet);
    picked.forEach((k) => { if (!n[k]) picked.delete(k); });
    panel.append(stage, card);
    refresh();
  }

  async function arrive() {
    await loadMap;
    const hid = new Set(state.prefs.hidden || []);  // "Changer": start from the regions already chosen
    picked.clear();
    if (hid.size) Object.keys(counts()).filter((k) => !hid.has(k)).forEach((k) => picked.add(k));
    draw();
    document.body.append(panel);
    document.body.classList.add("arriving");
    track("a_arrive");
  }

  // Scope line under the title once a region is picked: "116 stages · Auvergne-Rhône-Alpes · Changer".
  const line = el("p", "arrive-scope");
  function scope() {
    const hid = new Set(state.prefs.hidden || []), n = counts(), shown = Object.keys(n).filter((k) => !hid.has(k));
    line.textContent = "";
    if (!shown.length || shown.length === Object.keys(n).length) { line.remove(); return; }
    const total = shown.reduce((s, k) => s + n[k], 0);
    line.append(el("span", null, total + " stages · " + (shown.length === 1 ? nameOf(shown[0]) : shown.length + " régions") + " · "));
    const ch = el("button", "linkbtn", "Changer"); ch.type = "button";
    ch.addEventListener("click", () => { window.jorevaArrival = new Promise((r) => (done = r)); arrive(); scrollTo(0, 0); });
    line.append(ch);
    if (!line.isConnected) document.querySelector(".title-row h1").after(line);
  }

  // Phone: one "Filtres" button folds Carte, Régions, Lieux, Type and Match; the search box stays visible.
  function foldFilters() {
    const f = document.querySelector(".filters"), b = el("button", "field filtbtn", "Filtres");
    b.type = "button"; b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", () => { const o = f.classList.toggle("open"); b.setAttribute("aria-expanded", String(o)); });
    f.append(b);
  }

  const baseBuild = buildPlaces;
  buildPlaces = function () { baseBuild(); if (!document.body.classList.contains("arriving")) scope(); };

  (async () => {
    foldFilters();
    for (let k = 0; k < 200 && !(state.jobs && state.jobs.length); k++) await new Promise((r) => setTimeout(r, 100));
    if (!state.jobs || !state.jobs.length) { reveal(); return done(); }
    await new Promise((r) => setTimeout(r, 300));  // let load() sync prefs from the account first
    const p = state.prefs || {};
    if (store.get(KEY) || p.arrived || (p.hidden && p.hidden.length)) { store.set(KEY, "1"); scope(); reveal(); return done(); }
    arrive();
  })();
})();
