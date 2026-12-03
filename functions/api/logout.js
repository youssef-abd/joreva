// POST /api/logout: ends the session on this device.
import { json, sameOrigin, clearCookie } from "../../lib/session.js";

export async function onRequestPost({ request }) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  return json({ ok: true }, 200, { "set-cookie": clearCookie });
}
