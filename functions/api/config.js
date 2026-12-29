// GET /api/config: public settings the page needs (the Google client id is public by design).
import { json } from "../../lib/session.js";

export async function onRequestGet({ env }) {
  return json({ googleClientId: env.GOOGLE_CLIENT_ID || "", alerts: env.ALERTS_OPEN === "1" });
}
