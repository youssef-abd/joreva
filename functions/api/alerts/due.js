// GET /api/alerts/due: called once a week by the "alerts" workflow (Bearer ALERT_TOKEN). For every subscriber with something new,
// returns {uid, email, name, token, total, roles}. The page code never calls this; without the token it answers 403.
import { json, bearerOk } from "../../../lib/session.js";
import { pickRoles } from "../../../lib/alerts.js";

const WEEK = 7 * 864e5;

export async function onRequestGet({ request, env }) {
  if (!bearerOk(request, env)) return json({ error: "forbidden" }, 403);
  if (!env.FEED_URL) return json({ error: "feed not configured" }, 503);
  let feed;
  try { feed = await (await fetch(env.FEED_URL, { headers: { "user-agent": "joreva-alerts" } })).json(); } catch (e) { return json({ error: "feed unavailable" }, 502); }
  const now = Date.now(), gen = Date.parse(feed.generated || "") || 0;
  if (!Array.isArray(feed.jobs) || now - gen > 3 * 864e5) return json({ stale: true, subscribers: [] });  // never mail from an old feed
  const subs = (await env.DB.prepare(
    "SELECT a.user_id, a.token, a.last_sent, u.email, u.name, p.json AS prefs FROM alerts a JOIN users u ON u.id = a.user_id LEFT JOIN prefs p ON p.user_id = a.user_id"
  ).all()).results;
  const marks = (await env.DB.prepare("SELECT m.user_id, m.job_id FROM marks m JOIN alerts a ON a.user_id = m.user_id").all()).results;
  const byUser = new Map();
  for (const m of marks) (byUser.get(m.user_id) || byUser.set(m.user_id, new Set()).get(m.user_id)).add(m.job_id);
  const out = [];
  for (const s of subs) {
    if (!s.email || !s.prefs) continue;  // no region chosen yet: nothing to match
    const { total, roles } = pickRoles(feed.jobs, JSON.parse(s.prefs), byUser.get(s.user_id) || new Set(), s.last_sent || now - WEEK);
    if (total > 0) out.push({ uid: s.user_id, email: s.email, name: s.name || "", token: s.token, total, roles });
  }
  return json({ generated: feed.generated, subscribers: out });
}
