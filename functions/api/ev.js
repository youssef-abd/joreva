// POST /api/ev {name}: an anonymous usage count from a visitor's browser (public/arrival.js). No id, no cookie, no IP stored:
// only the event name and the day. Each browser sends each name at most once a day, so a day's count ~ distinct browsers.
import { json, sameOrigin, allow, ipOf, tooMany } from "../../lib/session.js";

const NAMES = new Set(["a_visit", "a_return", "a_arrive", "a_pick", "a_all", "a_open", "a_applied", "a_map"]);

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  if (Number(request.headers.get("content-length") || 0) > 256) return json({ error: "too large" }, 413);
  if (!(await allow(env, "ev:" + ipOf(request), 30))) return tooMany();
  let b = null;
  try { b = JSON.parse(await request.text()); } catch (e) { /* sendBeacon sends text/plain */ }
  if (!b || !NAMES.has(b.name)) return json({ error: "bad input" }, 400);
  const now = Date.now();
  await env.DB.prepare("INSERT INTO events (user_id, name, day, created_at) VALUES (NULL, ?, ?, ?)").bind(b.name, new Date(now).toISOString().slice(0, 10), now).run();
  return json({ ok: true });
}
