// GET /api/admin/stats: usage figures for the owner only. The owner is the signed-in account whose Google id is listed in
// the ADMIN_SUBS secret (comma separated). Everyone else gets 403. Figures come from the users, marks, prefs and events tables.
import { json, userId, allow, tooMany } from "../../../lib/session.js";

const DAY = 864e5;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

export async function onRequestGet({ request, env }) {
  const uid = await userId(request, env);
  if (!uid) return json({ error: "signed out" }, 401);
  const me = await env.DB.prepare("SELECT google_sub FROM users WHERE id = ?").bind(uid).first();
  const admins = String(env.ADMIN_SUBS || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (!me || !admins.includes(me.google_sub)) return json({ error: "forbidden" }, 403);
  if (!(await allow(env, "admin:" + uid, 30))) return tooMany();

  const now = Date.now(), since30 = isoDay(now - 29 * DAY), since7 = isoDay(now - 6 * DAY), today = isoDay(now);
  const one = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).first()) || {};
  const all = async (sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;

  const users = (await one("SELECT COUNT(*) AS n FROM users")).n || 0;
  const signups = await all("SELECT day, COUNT(*) AS n FROM events WHERE name = 'signup' AND day >= ? GROUP BY day", since30);
  const active = await all("SELECT day, COUNT(DISTINCT user_id) AS n FROM events WHERE user_id IS NOT NULL AND day >= ? GROUP BY day", since30);
  const days = [];
  for (let t = now - 29 * DAY; t <= now + 1; t += DAY) {
    const d = isoDay(t);
    days.push({ day: d, signups: (signups.find((r) => r.day === d) || {}).n || 0, active: (active.find((r) => r.day === d) || {}).n || 0 });
  }
  const body = {
    generated: new Date(now).toISOString(),
    users,
    signups_today: (signups.find((r) => r.day === today) || {}).n || 0,
    new_today: (await one("SELECT COUNT(*) AS n FROM users WHERE created_at >= ?", Date.parse(today + "T00:00:00Z"))).n || 0,
    signups_total: (await one("SELECT COUNT(*) AS n FROM events WHERE name = 'signup'")).n || 0,
    active_today: (active.find((r) => r.day === today) || {}).n || 0,
    active_7: (await one("SELECT COUNT(DISTINCT user_id) AS n FROM events WHERE user_id IS NOT NULL AND day >= ?", since7)).n || 0,
    active_30: (await one("SELECT COUNT(DISTINCT user_id) AS n FROM events WHERE user_id IS NOT NULL AND day >= ?", since30)).n || 0,
    returned_week_later: (await one("SELECT COUNT(DISTINCT e.user_id) AS n FROM events e JOIN users u ON u.id = e.user_id WHERE e.created_at >= u.created_at + 7 * 86400000")).n || 0,
    returned_any: (await one("SELECT COUNT(*) AS n FROM (SELECT user_id FROM events WHERE user_id IS NOT NULL GROUP BY user_id HAVING COUNT(DISTINCT day) >= 2)")).n || 0,
    profiles: (await one("SELECT COUNT(*) AS n FROM prefs WHERE json LIKE '%\"profile\"%'")).n || 0,
    marks_applied: (await one("SELECT COUNT(*) AS n FROM marks WHERE s = 'applied'")).n || 0,
    marks_skipped: (await one("SELECT COUNT(*) AS n FROM marks WHERE s = 'skipped'")).n || 0,
    users_with_marks: (await one("SELECT COUNT(DISTINCT user_id) AS n FROM marks")).n || 0,
    days,
    people: await all(  // who signed up (owner only, same 403 as everything here): newest first
      "SELECT u.name, u.email, u.created_at, " +
      "(SELECT MAX(e.created_at) FROM events e WHERE e.user_id = u.id) AS last_seen, " +
      "(SELECT COUNT(DISTINCT e.day) FROM events e WHERE e.user_id = u.id) AS days_active, " +
      "(SELECT COUNT(*) FROM marks m WHERE m.user_id = u.id AND m.s = 'applied') AS applied, " +
      "(SELECT COUNT(*) FROM marks m WHERE m.user_id = u.id AND m.s = 'skipped') AS skipped " +
      "FROM users u ORDER BY u.created_at DESC LIMIT 200"),
    anon_7: await all("SELECT name, COUNT(*) AS n FROM events WHERE user_id IS NULL AND substr(name, 1, 2) = 'a_' AND day >= ? GROUP BY name", since7),
    anon_days: await all("SELECT day, name, COUNT(*) AS n FROM events WHERE user_id IS NULL AND substr(name, 1, 2) = 'a_' AND day >= ? GROUP BY day, name", since30),
    feed: null,
    errors_7: (await one("SELECT COUNT(*) AS n FROM errors WHERE day >= ?", since7)).n || 0,
    errors_recent: await all("SELECT source, path, message, created_at FROM errors ORDER BY created_at DESC LIMIT 10"),
    funnel_today: await funnel(all, one, today, today),
    funnel_7: await funnel(all, one, since7, today),
    regions: await regions(env),
  };
  try {
    const f = await fetch(env.FEED_URL);
    if (f.ok) { const d = await f.json(); body.feed = { generated: d.generated || "", roles: (d.jobs || []).length }; }
  } catch (e) { /* shown as unknown */ }
  return json(body);
}

// Anon visit -> arrive -> region picked -> signup -> applied, counted from events and marks, for one day range.
async function funnel(all, one, since, until) {
  const untilMs = Date.parse(until + "T23:59:59Z");
  const anon = async (name) => (await one("SELECT COUNT(*) AS n FROM events WHERE user_id IS NULL AND name = ? AND day >= ? AND day <= ?", name, since, until)).n || 0;
  const visits = await anon("a_visit"), arrived = await anon("a_arrive"), picked = (await anon("a_pick")) + (await anon("a_all"));
  const signups = (await one("SELECT COUNT(*) AS n FROM events WHERE name = 'signup' AND day >= ? AND day <= ?", since, until)).n || 0;
  const applied = (await one("SELECT COUNT(*) AS n FROM marks WHERE s = 'applied' AND t >= ? AND t <= ?", Date.parse(since + "T00:00:00Z"), untilMs)).n || 0;
  return { visits, arrived, picked, signups, applied };
}

// How many users kept each region visible (hidden = [] means "toutes les régions"). Small user count for now, so one pass over prefs is cheap.
const BASE_REGIONS = ["Lyon et Rhone-Alpes", "Grand Est", "Rennes", "Ile-de-France", "Occitanie", "Hauts-de-France", "Pays de la Loire", "Nouvelle-Aquitaine", "Provence-Côte d'Azur", "Clermont-Ferrand", "Bretagne hors Rennes", "Normandie", "Centre-Val de Loire", "Bourgogne-Franche-Comté"];
async function regions(env) {
  const rows = (await env.DB.prepare("SELECT json FROM prefs").all()).results;
  const counts = Object.fromEntries(BASE_REGIONS.map((r) => [r, 0]));
  let all_regions = 0, total = 0;
  for (const row of rows) {
    let p; try { p = JSON.parse(row.json); } catch (e) { continue; }
    const hidden = Array.isArray(p.hidden) ? p.hidden : [];
    total++;
    if (!hidden.length) { all_regions++; continue; }
    for (const r of BASE_REGIONS) if (!hidden.includes(r)) counts[r]++;
  }
  return { total, all_regions, picked: BASE_REGIONS.map((r) => ({ region: r, n: counts[r] })).sort((a, b) => b.n - a.n) };
}
