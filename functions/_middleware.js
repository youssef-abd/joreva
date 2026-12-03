// Runs around every /api call: an unexpected error is recorded (lib/session.js report) and answered with a plain 500.
import { json, report } from "../lib/session.js";

export async function onRequest(ctx) {
  try {
    return await ctx.next();
  } catch (e) {
    try { await report(ctx.env, "server", new URL(ctx.request.url).pathname, (e && e.stack) || String(e)); } catch (_) { /* the database itself may be the problem */ }
    return json({ error: "server error" }, 500);
  }
}
