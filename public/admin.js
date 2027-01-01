"use strict";
const $ = (id) => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const NS = "http://www.w3.org/2000/svg";
const svgEl = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
function tile(k, v, sub, goal) {
  const d = el("div", "tile"); d.append(el("div", "k", k), el("div", "v", String(v)));
  if (sub) d.append(el("div", "s", sub));
  if (goal) { const g = el("div", "bar-goal"), i = el("i"); i.style.width = Math.min(100, (100 * v) / goal) + "%"; g.append(i); d.append(g); }
  return d;
}
function bars(box, days, key, label) {  /* one series, one hue: day bars on a zero baseline, hover shows the value */
  const W = 520, H = 160, L = 28, B = 22, T = 8, n = days.length, max = Math.max(1, ...days.map((d) => d[key])), step = Math.ceil(max / 4);
  const top = step * 4, s = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label });
  for (let v = 0; v <= top; v += step) { const y = T + (H - T - B) * (1 - v / top); s.append(svgEl("line", { x1: L, x2: W, y1: y, y2: y, class: "grid" })); const t = svgEl("text", { x: L - 6, y: y + 3, "text-anchor": "end", class: "axis" }); t.textContent = v; s.append(t); }
  const bw = (W - L) / n;
  days.forEach((d, i) => {
    const h = ((H - T - B) * d[key]) / top, x = L + i * bw + 1, y = H - B - h;
    if (d[key] > 0) { const r = svgEl("path", { class: "barm", d: `M${x},${H - B} V${y + Math.min(4, h)} q0,-${Math.min(4, h)} ${Math.min(4, bw / 2)},-${Math.min(4, h)} H${x + bw - 2 - Math.min(4, bw / 2)} q${Math.min(4, bw / 2)},0 ${Math.min(4, bw / 2)},${Math.min(4, h)} V${H - B} Z` }); s.append(r); }
    const hit = svgEl("rect", { x: L + i * bw, y: T, width: bw, height: H - T - B, fill: "transparent" });
    hit.addEventListener("pointermove", (e) => { const tp = $("tip"); tp.hidden = false; tp.textContent = d.day + ": " + d[key]; tp.style.left = e.clientX + 12 + "px"; tp.style.top = e.clientY - 28 + "px"; });
    hit.addEventListener("pointerleave", () => ($("tip").hidden = true));
    s.append(hit);
    if ((i % 7 === 0 && n - 1 - i >= 4) || i === n - 1) { const t = svgEl("text", { x: L + i * bw + bw / 2, y: H - 6, "text-anchor": "middle", class: "axis" }); t.textContent = d.day.slice(5); s.append(t); }
  });
  box.textContent = ""; box.append(s);
}
async function load() {
  let r;
  try { r = await fetch("/api/admin/stats", { cache: "no-store" }); } catch (e) { $("msg").textContent = "Could not reach the server."; return; }
  if (r.status === 401) { $("msg").textContent = "Sign in on Joreva first, then come back to this page."; return; }
  if (r.status === 403) { $("msg").textContent = "This page is for the owner of Joreva only."; return; }
  if (!r.ok) { $("msg").textContent = "The figures could not be loaded (HTTP " + r.status + ")."; return; }
  const d = await r.json();
  $("msg").hidden = true; $("out").hidden = false;
  $("when").textContent = "Figures of " + d.generated.replace("T", " ").slice(0, 16) + " UTC";
  const T = $("tiles");
  T.append(
    tile("Users", d.users, d.new_today + " new today"),
    tile("Active, last 7 days", d.active_7, d.active_today + " today · " + d.active_30 + " in 30 days"),
    tile("Came back a week later", d.returned_week_later, "goal 20 before the paid plan", 20),
    tile("Sign-ups so far", d.signups_total, "deleted accounts included · goal 100 before the paid plan", 100),
    tile("Came back on another day", d.returned_any, "users active on 2 days or more"),
    tile("Profiles set", d.profiles, d.users ? Math.round((100 * d.profiles) / d.users) + "% of users" : ""),
    tile("Marks", d.marks_applied + d.marks_skipped, d.marks_applied + " applied · " + d.marks_skipped + " skipped · " + d.users_with_marks + " people"),
    tile("Errors, last 7 days", d.errors_7, d.errors_7 ? "latest listed below" : "nothing broke"),
    tile("Roles in the feed", d.feed ? d.feed.roles : "?", d.feed ? "feed of " + d.feed.generated.replace("T", " ") : "feed unreachable")
  );
  bars($("c-active"), d.days, "active", "People active per day, last 30 days");
  bars($("c-signups"), d.days, "signups", "Sign-ups per day, last 30 days");
  const pt = $("people"), utc = (ms) => (ms ? new Date(ms).toISOString().replace("T", " ").slice(0, 16) : "never");  // textContent only: names are user-controlled
  pt.append(Object.assign(el("tr"), { innerHTML: "<th>Name</th><th>Email</th><th>Signed up (UTC)</th><th>Last seen (UTC)</th><th>Days active</th><th>Applied</th><th>Skipped</th>" }));
  (d.people || []).forEach((p) => { const tr = el("tr"); tr.append(el("td", null, p.name || ""), el("td", null, p.email || ""), el("td", null, utc(p.created_at)), el("td", null, utc(p.last_seen)), el("td", null, String(p.days_active || 0)), el("td", null, String(p.applied || 0)), el("td", null, String(p.skipped || 0))); pt.append(tr); });
  const ft = $("funnel"); ft.append(Object.assign(el("tr"), { innerHTML: "<th>Étape</th><th>Aujourd'hui</th><th>7 jours</th>" }));
  const FSTEPS = [["visits", "Visite (sans compte)"], ["arrived", "A vu la question région"], ["picked", "A choisi une région"], ["signups", "Inscription"], ["applied", "Clic Postulé"]];
  FSTEPS.forEach(([k, label]) => {
    const t = d.funnel_today[k], w = d.funnel_7[k], base7 = d.funnel_7.visits || 1;
    const tr = el("tr");
    tr.append(el("td", null, label), el("td", null, String(t)), el("td", null, w + (k !== "visits" ? " (" + Math.round((100 * w) / base7) + "%)" : "")));
    ft.append(tr);
  });
  const rt = $("regions"); rt.append(Object.assign(el("tr"), { innerHTML: "<th>Région choisie</th><th>Utilisateurs</th>" }));
  rt.append(Object.assign(el("tr"), { innerHTML: "<td>Toutes les régions</td><td>" + d.regions.all_regions + "</td>" }));
  (d.regions.picked || []).filter((r) => r.n > 0).forEach((r) => { const tr = el("tr"); tr.append(el("td", null, r.region), el("td", null, String(r.n))); rt.append(tr); });
  const tb = $("tbl"); tb.append(Object.assign(el("tr"), { innerHTML: "<th>Day</th><th>Active</th><th>Sign-ups</th>" }));
  const et = $("errs"); et.append(Object.assign(el("tr"), { innerHTML: "<th>When (UTC)</th><th>Where</th><th>What</th>" }));
  (d.errors_recent || []).forEach((x) => { const tr = el("tr"); tr.append(el("td", null, new Date(x.created_at).toISOString().replace("T", " ").slice(0, 16)), el("td", null, x.source + " " + x.path), el("td", null, x.message.split("\n")[0].slice(0, 160))); et.append(tr); });
  if (d.errors_7) $("errbox").open = true;
  d.days.slice().reverse().forEach((x) => { const tr = el("tr"); tr.append(el("td", null, x.day), el("td", null, String(x.active)), el("td", null, String(x.signups))); tb.append(tr); });
  const AN = ["a_visit", "a_return", "a_arrive", "a_pick", "a_all", "a_open", "a_applied", "a_map"], AL = ["Visits", "Came back", "Saw regions", "Picked region", "Picked all", "Opened offer", "Postulé", "Opened map"];
  const pct = (ret, vis) => (vis ? Math.round((100 * ret) / vis) + "%" : "—");  // a_return / a_visit: no account needed, per browser (see arrival.js)
  const a7 = Object.fromEntries((d.anon_7 || []).map((x) => [x.name, x.n]));
  $("anon").append(Object.assign(el("tr"), { innerHTML: AL.map((x) => "<th>" + x + "</th>").join("") + "<th>Return rate</th>" }));
  const ar = el("tr"); AN.forEach((k) => ar.append(el("td", null, String(a7[k] || 0)))); ar.append(el("td", null, pct(a7.a_return || 0, a7.a_visit || 0))); $("anon").append(ar);
  $("anond").append(Object.assign(el("tr"), { innerHTML: "<th>Day</th>" + AL.map((x) => "<th>" + x + "</th>").join("") + "<th>Return rate</th>" }));
  [...new Set((d.anon_days || []).map((x) => x.day))].sort().reverse().forEach((day) => {
    const tr = el("tr"); tr.append(el("td", null, day));
    const byName = {};
    AN.forEach((k) => { const x = d.anon_days.find((y) => y.day === day && y.name === k); byName[k] = x ? x.n : 0; tr.append(el("td", null, String(byName[k]))); });
    tr.append(el("td", null, pct(byName.a_return, byName.a_visit)));
    $("anond").append(tr);
  });
}
load();
