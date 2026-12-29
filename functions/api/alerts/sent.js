// POST /api/alerts/sent {uids: [...]}: the workflow reports who it mailed, so next week starts from now (Bearer ALERT_TOKEN).
import { json, readBody, bearerOk } from "../../../lib/session.js";

export async function onRequestPost({ request, env }) {
  if (!bearerOk(request, env)) return json({ error: "forbidden" }, 403);
  const raw = await readBody(request, 65536);
  let b;
  try { b = JSON.parse(raw || "{}"); } catch (e) { return json({ error: "bad json" }, 400); }
  if (!b || !Array.isArray(b.uids) || b.uids.length > 500 || !b.uids.every((x) => typeof x === "string" && x.length <= 40)) return json({ error: "bad input" }, 400);
  const now = Date.now();
  if (b.uids.length) await env.DB.batch(b.uids.map((u) => env.DB.prepare("UPDATE alerts SET last_sent = ? WHERE user_id = ?").bind(now, u)));
  return json({ ok: true, n: b.uids.length });
}
