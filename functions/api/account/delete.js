// POST /api/account/delete {confirm: "DELETE"}: deletes the account, its marks and region choices at once, and removes the
// account link from the usage log (what remains is an anonymous count of "a sign-up / a mark happened that day").
import { json, userId, sameOrigin, clearCookie, allow, tooMany, readBody } from "../../../lib/session.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const uid = await userId(request, env);
  if (!uid) return json({ error: "signed out" }, 401);
  if (!(await allow(env, "delete:" + uid, 5))) return tooMany();
  const raw = await readBody(request, 1024);
  if (raw === null) return json({ error: "too large" }, 413);
  let b = {};
  try { b = JSON.parse(raw); } catch (e) { /* answered below */ }
  if (!b || b.confirm !== "DELETE") return json({ error: "confirmation missing" }, 400);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM marks WHERE user_id = ?").bind(uid),
    env.DB.prepare("DELETE FROM prefs WHERE user_id = ?").bind(uid),
    env.DB.prepare("DELETE FROM alerts WHERE user_id = ?").bind(uid),
    env.DB.prepare("UPDATE events SET user_id = NULL WHERE user_id = ?").bind(uid),
    env.DB.prepare("DELETE FROM users WHERE id = ?").bind(uid),
  ]);
  return json({ ok: true }, 200, { "set-cookie": clearCookie });
}
