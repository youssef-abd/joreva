// /api/marks: the signed-in user's Applied / Skipped marks and region choices, in D1. Same protocol as the private desk's
// /api/status, so the page code is shared: GET -> {marks: {id: {s, t, company?, title?, loc?}}, prefs, user};
// POST {id, s, t, company?, title?, loc?} (s = "new" removes the mark) or POST {prefs: {hidden, seen, t}}.
// Every query is filtered by the session's user id: a user can only ever read or change their own rows.
import { json, userId, sameOrigin, event, allow, tooMany, readBody } from "../../lib/session.js";

const STATES = new Set(["applied", "skipped", "new"]);
const MAX_MARKS = 5000;
const shortList = (a, max) => Array.isArray(a) && a.length <= max && a.every((x) => typeof x === "string" && x.length <= 40);

export async function onRequest({ request, env }) {
  const uid = await userId(request, env);
  if (!uid) return json({ error: "signed out" }, 401);
  const u = await env.DB.prepare("SELECT name FROM users WHERE id = ?").bind(uid).first();
  if (!u) return json({ error: "signed out" }, 401);  // a deleted account's cookie must not write orphan marks
  if (!(await allow(env, (request.method === "GET" ? "read:" : "write:") + uid, request.method === "GET" ? 60 : 120))) return tooMany();
  if (request.method === "GET") {
    const { results } = await env.DB.prepare("SELECT job_id, s, t, company, title, loc FROM marks WHERE user_id = ?").bind(uid).all();
    const marks = {};
    for (const r of results) {
      const m = { s: r.s, t: r.t };
      for (const k of ["company", "title", "loc"]) if (r[k]) m[k] = r[k];
      marks[r.job_id] = m;
    }
    const p = await env.DB.prepare("SELECT json FROM prefs WHERE user_id = ?").bind(uid).first();
    await env.DB.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(Date.now(), uid).run();
    const day = new Date().toISOString().slice(0, 10);  // one "visit" line per user per day: the active-users count
    await env.DB.prepare("INSERT INTO events (user_id, name, day, created_at) SELECT ?, 'visit', ?, ? WHERE NOT EXISTS (SELECT 1 FROM events WHERE user_id = ? AND name = 'visit' AND day = ?)")
      .bind(uid, day, Date.now(), uid, day).run();
    return json({ marks, prefs: p ? JSON.parse(p.json) : null, user: { id: uid, name: (u && u.name) || "", owner: false } });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const raw = await readBody(request, 8192);
  if (raw === null) return json({ error: "too large" }, 413);
  let b;
  try { b = JSON.parse(raw); } catch (e) { return json({ error: "bad json" }, 400); }
  if (!b || typeof b !== "object") return json({ error: "bad input" }, 400);

  if (b.prefs) {
    const p = b.prefs;
    if (!shortList(p.hidden, 40) || (p.seen !== undefined && !shortList(p.seen, 40)) || !Number.isFinite(p.t)) return json({ error: "bad prefs" }, 400);
    const pr = p.profile;  // phase 4: {types, skills, level}, optional
    if (pr !== undefined && pr !== null && !(typeof pr === "object" && shortList(pr.types, 20) && shortList(pr.skills, 50) && ["intern", "junior", "both"].includes(pr.level)))
      return json({ error: "bad profile" }, 400);
    if ((p.onboarded !== undefined && typeof p.onboarded !== "boolean") || (p.arrived !== undefined && typeof p.arrived !== "boolean")) return json({ error: "bad prefs" }, 400);
    const v = JSON.stringify({ hidden: p.hidden, seen: p.seen || [], t: p.t, ...(pr ? { profile: { types: pr.types, skills: pr.skills, level: pr.level } } : {}), ...(p.onboarded ? { onboarded: true } : {}), ...(p.arrived ? { arrived: true } : {}) });
    await env.DB.prepare("INSERT INTO prefs (user_id, json, t) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET json = excluded.json, t = excluded.t WHERE excluded.t >= prefs.t")
      .bind(uid, v, p.t).run();
    return json({ ok: true });
  }

  if (!/^[0-9a-f]{10}$/.test(b.id || "") || !STATES.has(b.s) || !Number.isFinite(b.t)) return json({ error: "bad input" }, 400);
  if (b.s === "new") {
    await env.DB.prepare("DELETE FROM marks WHERE user_id = ? AND job_id = ?").bind(uid, b.id).run();
    return json({ ok: true });
  }
  const what = {};
  for (const [k, max] of [["company", 80], ["title", 120], ["loc", 80]]) what[k] = typeof b[k] === "string" && b[k].trim() ? b[k].trim().slice(0, max) : null;
  const had = await env.DB.prepare("SELECT 1 FROM marks WHERE user_id = ? AND job_id = ?").bind(uid, b.id).first();
  if (!had) {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM marks WHERE user_id = ?").bind(uid).first();
    if (n && n.n >= MAX_MARKS) return json({ error: "too many marks" }, 429);
  }
  await env.DB.prepare(
    `INSERT INTO marks (user_id, job_id, s, t, company, title, loc) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, job_id) DO UPDATE SET s = excluded.s, t = excluded.t,
       company = COALESCE(excluded.company, marks.company), title = COALESCE(excluded.title, marks.title), loc = COALESCE(excluded.loc, marks.loc)
     WHERE excluded.t >= marks.t`
  ).bind(uid, b.id, b.s, Math.round(b.t), what.company, what.title, what.loc).run();
  await event(env, uid, b.s === "applied" ? "mark_applied" : "mark_skipped");
  return json({ ok: true });
}
