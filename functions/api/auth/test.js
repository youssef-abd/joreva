// POST /api/auth/test {sub, name, email}: a fake sign-in for the local tests only (scripts in tests/).
// It answers only when ALLOW_TEST_LOGIN is "1" AND the request is to localhost; the deployed site never sets that variable.
import { json, sameOrigin, upsertUser, sessionCookie } from "../../../lib/session.js";

export async function onRequestPost({ request, env }) {
  const host = new URL(request.url).hostname;
  if (env.ALLOW_TEST_LOGIN !== "1" || !["localhost", "127.0.0.1"].includes(host)) return json({ error: "not found" }, 404);
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const b = await request.json().catch(() => ({}));
  if (!b || typeof b.sub !== "string") return json({ error: "bad input" }, 400);
  const user = await upsertUser(env, { sub: "test:" + b.sub, email: String(b.email || ""), name: String(b.name || b.sub) });
  return json({ user }, 200, { "set-cookie": await sessionCookie(env, user.id) });
}
