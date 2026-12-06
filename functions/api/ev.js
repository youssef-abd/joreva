// POST /api/ev {name}: an anonymous usage count from a visitor's browser (public/arrival.js). No id, no cookie, no IP stored:
// only the event name and the day. Each browser sends each name at most once a day, so a day's count ~ distinct browsers.
import { json, sameOrigin, allow, ipOf, tooMany, readBody } from "../../lib/session.js";

const NAMES = new Set(["a_visit", "a_return", "a_arrive", "a_pick", "a_all", "a_open", "a_applied", "a_map"]);

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  // 200 a day per address: one browser sends at most 8 a day, so this leaves room for a whole school behind one address,
  // and it bounds what one address can write to D1 (each accepted call is two writes).
  if (!(await allow(env, "ev:" + ipOf(request), 200, 86400))) return tooMany();
  const raw = await readBody(request, 256);
  if (raw === null) return json({ error: "too large" }, 413);
  let b = null;
  try { b = JSON.parse(raw); } catch (e) { /* sendBeacon sends text/plain */ }
  if (!b || !NAMES.has(b.name)) return json({ error: "bad input" }, 400);
  const now = Date.now();
  await env.DB.prepare("INSERT INTO events (user_id, name, day, created_at) VALUES (NULL, ?, ?, ?)").bind(b.name, new Date(now).toISOString().slice(0, 10), now).run();
  return json({ ok: true });
}
