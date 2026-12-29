// /api/alerts: the signed-in user's weekly e-mail switch. GET -> {on}; POST {on: true|false}. A row in `alerts` = subscribed.
import { json, userId, sameOrigin, allow, tooMany, readBody, event } from "../../lib/session.js";

export async function onRequest({ request, env }) {
  const uid = await userId(request, env);
  if (!uid) return json({ error: "signed out" }, 401);
  if (!(await allow(env, "alerts:" + uid, 30))) return tooMany();
  if (request.method === "GET") {
    const r = await env.DB.prepare("SELECT 1 AS x FROM alerts WHERE user_id = ?").bind(uid).first();
    return json({ on: !!r });
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const raw = await readBody(request, 256);
  if (raw === null) return json({ error: "too large" }, 413);
  let b;
  try { b = JSON.parse(raw); } catch (e) { return json({ error: "bad json" }, 400); }
  if (!b || typeof b.on !== "boolean") return json({ error: "bad input" }, 400);
  const u = await env.DB.prepare("SELECT email FROM users WHERE id = ?").bind(uid).first();
  if (!u) return json({ error: "signed out" }, 401);
  if (b.on) {
    if (!u.email) return json({ error: "no e-mail on this account" }, 400);
    const tok = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
    await env.DB.prepare("INSERT INTO alerts (user_id, token, created_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO NOTHING").bind(uid, tok, Date.now()).run();
    await event(env, uid, "alert_on");
  } else {
    await env.DB.prepare("DELETE FROM alerts WHERE user_id = ?").bind(uid).run();
    await event(env, uid, "alert_off");
  }
  return json({ on: b.on });
}
