// POST /api/auth/google {credential}: the ID token from Google's sign-in button -> a Joreva session cookie.
import { json, sameOrigin, verifyGoogle, upsertUser, sessionCookie, allow, ipOf, tooMany, readBody } from "../../../lib/session.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  if (!(await allow(env, "signin:" + ipOf(request), 40, 3600))) return tooMany();  // 40 attempts an hour per address
  const raw = await readBody(request, 8192);
  if (raw === null) return json({ error: "too large" }, 413);
  let b;
  try { b = JSON.parse(raw); } catch (e) { return json({ error: "bad json" }, 400); }
  if (!b || typeof b.credential !== "string" || b.credential.length > 4096) return json({ error: "bad input" }, 400);
  let who;
  try { who = await verifyGoogle(b.credential, env.GOOGLE_CLIENT_ID); } catch (e) { return json({ error: "sign-in refused" }, 401); }
  const user = await upsertUser(env, who);
  return json({ user: { id: user.id, name: user.name, email: user.email } }, 200, { "set-cookie": await sessionCookie(env, user.id) });
}
