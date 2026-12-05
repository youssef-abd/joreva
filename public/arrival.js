"use strict";
// First-visit arrival (his go 2026-12-05, mockup KfJn9TuPoSC18fXUVef7CD): headline, live proof figures and "Où cherches-tu ?"
// region chips. A chip hides every other region (same prefs path as the Regions box); then a scope line with "Changer".
// On a phone the filters fold behind one "Filtres" button. onboard.js waits on window.jorevaArrival before its tour.
(() => {
  const KEY = "jd-arrived";
  const NAMES = { "Ile-de-France": "Île-de-France", "Lyon et Rhone-Alpes": "Auvergne-Rhône-Alpes", "Provence-Côte d'Azur": "Provence-Alpes-Côte d'Azur", "Bretagne hors Rennes": "Bretagne (hors Rennes)" };
  const nameOf = (k) => NAMES[k] || k;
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
    panel.remove(); document.body.classList.remove("arriving");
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
    const list = Object.keys(sum).map((k) => ({ k, n: n[k], x: sum[k].x / sum[k].c, y: sum[k].y / sum[k].c, r: Math.max(24, Math.sqrt(n[k]) * 4.6) }));
    for (let it = 0; it < 60; it++) for (const a of list) for (const b of list) {  // push overlapping bubbles apart
      if (a === b) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, need = a.r + b.r + 6;
      if (d < need) { const m = (need - d) / 2 / d; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m; }
    }
    return list;
  }
  function drawMap(n, box) {
    if (!mapData) return;
    const svg = svgEl("svg", { viewBox: "0 0 " + mapData.w + " " + mapData.h, class: "arrive-map", "aria-hidden": "true" });
    [["o", "land-o"], ["fr", "land"], ["ch", "land-ch"], ["lu", "land-lu"]].forEach(([k, cls]) => svg.append(svgEl("path", { d: mapData.paths[k], class: cls })));
    spots(n).forEach((s) => {
      const g = svgEl("g", { class: "abub" + (picked.has(s.k) ? " on" : ""), "data-k": s.k });
      const t = svgEl("text", { x: s.x, y: s.y }); t.textContent = s.n;
      g.append(svgEl("circle", { cx: s.x, cy: s.y, r: s.r }), t);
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
    go.textContent = picked.size ? "Voir les " + sel + " stages" : "Touche une ou plusieurs régions";
    go.disabled = !picked.size;
  }

  const panel = el("section", "arrive");
  function draw() {
    const n = counts(), total = openJobs().length;
    const removed = state.jobs.filter((j) => !j.closed && (isCopy(j) || (window.DeskDup && DeskDup.flagged(j)))).length;
    const portals = new Set(state.jobs.map((j) => j.portal).filter(Boolean)).size;
    panel.textContent = "";
    const head = el("div", "arrive-head");
    head.append(el("h1", null, "Tous les stages en informatique, au même endroit."),
      el("p", "arrive-sub", "Pas besoin de fouiller 10 sites : Joreva les lit pour toi chaque jour et enlève ce qui fait perdre du temps."));
    const proof = el("ul", "arrive-proof");
    [[total, "stages ouverts en ce moment"], [portals + 91, "sources : LinkedIn, Indeed, WTTJ, HelloWork… et 91 pages carrière d'entreprises"], [removed, "doublons et annonces repostées retirés automatiquement"]]
      .forEach(([v, t]) => { const li = el("li"); li.append(el("b", "num", String(v)), el("span", null, t)); proof.append(li); });
    head.append(proof);
    const pick = el("div", "arrive-pick");
    pick.append(el("h2", null, "Où cherches-tu ?"));
    drawMap(n, pick);
    const chips = el("div", "arrive-chips");
    Object.keys(n).sort((a, b) => n[b] - n[a]).forEach((k) => {
      const b = el("button", "chip"); b.type = "button"; b.dataset.k = k; b.setAttribute("aria-pressed", "false");
      b.append(el("span", null, nameOf(k)), el("span", "n num", String(n[k])));
      b.addEventListener("click", () => toggle(k));
      chips.append(b);
    });
    const go = el("button", "arrive-go"); go.type = "button";
    go.addEventListener("click", () => choose(picked));
    const all = el("button", "arrive-all", "Voir toute la France et la Suisse"); all.type = "button";
    all.addEventListener("click", () => choose(null));
    pick.append(chips, go, all);
    picked.forEach((k) => { if (!n[k]) picked.delete(k); });
    panel.append(head, pick);
    refresh();
  }

  async function arrive() {
    await loadMap;
    const hid = new Set(state.prefs.hidden || []);  // "Changer": start from the regions already chosen
    picked.clear();
    if (hid.size) Object.keys(counts()).filter((k) => !hid.has(k)).forEach((k) => picked.add(k));
    draw();
    document.querySelector(".title-row").before(panel);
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
    if (!state.jobs || !state.jobs.length) return done();
    await new Promise((r) => setTimeout(r, 300));  // let load() sync prefs from the account first
    const p = state.prefs || {};
    if (store.get(KEY) || p.arrived || (p.hidden && p.hidden.length)) { store.set(KEY, "1"); scope(); return done(); }
    arrive();
  })();
})();
