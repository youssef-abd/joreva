// GET /api/me: who is signed in (401 when nobody).
import { json, userId } from "../../lib/session.js";

export async function onRequestGet({ request, env }) {
  const uid = await userId(request, env);
  if (!uid) return json({ error: "signed out" }, 401);
  const u = await env.DB.prepare("SELECT id, name, email FROM users WHERE id = ?").bind(uid).first();
  return u ? json({ user: u }) : json({ error: "signed out" }, 401);
}
