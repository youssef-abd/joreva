// GET /api/account/export: everything Joreva keeps about the signed-in user, as a JSON file (GDPR access and portability).
import { json, userId, allow, tooMany } from "../../../lib/session.js";

export async function onRequestGet({ request, env }) {
  const uid = await userId(request, env);
  if (!uid) return json({ error: "signed out" }, 401);
  if (!(await allow(env, "export:" + uid, 10))) return tooMany();
  const user = await env.DB.prepare("SELECT email, name, created_at, last_seen_at FROM users WHERE id = ?").bind(uid).first();
  if (!user) return json({ error: "signed out" }, 401);
  const marks = (await env.DB.prepare("SELECT job_id, s AS status, t AS marked_at, company, title, loc AS place FROM marks WHERE user_id = ? ORDER BY t").bind(uid).all()).results;
  const p = await env.DB.prepare("SELECT json FROM prefs WHERE user_id = ?").bind(uid).first();
  const al = await env.DB.prepare("SELECT created_at, last_sent FROM alerts WHERE user_id = ?").bind(uid).first();
  const events = (await env.DB.prepare("SELECT name, day FROM events WHERE user_id = ? ORDER BY created_at").bind(uid).all()).results;
  const iso = (ms) => (ms ? new Date(ms).toISOString() : null);
  const body = {
    exported_at: new Date().toISOString(),
    account: { email: user.email, name: user.name, created_at: iso(user.created_at), last_seen_at: iso(user.last_seen_at) },
    marks: marks.map((m) => ({ ...m, marked_at: iso(m.marked_at) })),
    weekly_email_alert: al ? { on: true, since: iso(al.created_at), last_sent: iso(al.last_sent) } : { on: false },
    region_choices: p ? JSON.parse(p.json) : null,
    usage_log: events,
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="joreva-my-data.json"', "cache-control": "no-store" },
  });
}
