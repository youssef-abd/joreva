// POST /api/err {message, where}: a JavaScript error seen in a visitor's browser (public/errors.js). Same-origin, small, rate-limited.
import { json, sameOrigin, allow, ipOf, tooMany, report, readBody } from "../../lib/session.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  if (!(await allow(env, "err:" + ipOf(request), 60, 86400))) return tooMany();  // 60 reports a day per address (a page sends at most 5)
  const raw = await readBody(request, 2048);
  if (raw === null) return json({ error: "too large" }, 413);
  let b = null;
  try { b = JSON.parse(raw); } catch (e) { /* bad json is answered below */ }
  if (!b || typeof b.message !== "string") return json({ error: "bad input" }, 400);
  await report(env, "page", typeof b.where === "string" ? b.where : "", b.message.replace(/\S+@\S+/g, "[email]"));
  return json({ ok: true });
}
