// POST /api/err {message, where}: a JavaScript error seen in a visitor's browser (public/errors.js). Same-origin, small, rate-limited.
import { json, sameOrigin, allow, ipOf, tooMany, report } from "../../lib/session.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  if (Number(request.headers.get("content-length") || 0) > 2048) return json({ error: "too large" }, 413);
  if (!(await allow(env, "err:" + ipOf(request), 30))) return tooMany();
  const b = await request.json().catch(() => null);
  if (!b || typeof b.message !== "string") return json({ error: "bad input" }, 400);
  await report(env, "page", typeof b.where === "string" ? b.where : "", b.message.replace(/\S+@\S+/g, "[email]"));
  return json({ ok: true });
}
