// Shared server code for Joreva's Pages Functions: the session cookie, Google ID-token checks, users, events, JSON replies.
// The session is a signed cookie "jv=<user id>.<expiry>.<HMAC-SHA256 with SESSION_SECRET>": nothing to store, nothing to leak.
const enc = new TextEncoder();
const DAY = 86400;
export const SESSION_DAYS = 30;

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

export const json = (o, status = 200, headers = {}) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}
export function same(a, b) {  // constant-time string compare
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function sessionCookie(env, uid) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * DAY, v = uid + "." + exp;
  return `jv=${v}.${await hmac(env.SESSION_SECRET, v)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * DAY}`;
}
export const clearCookie = "jv=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";

export async function userId(request, env) {  // -> the signed-in user's id, or null
  if (!env.SESSION_SECRET) return null;
  const m = /(?:^|;\s*)jv=([^;]+)/.exec(request.headers.get("cookie") || "");
  if (!m) return null;
  const [uid, exp, sig] = m[1].split(".");
  if (!uid || !exp || !sig || !/^[0-9a-f-]{36}$/.test(uid) || Number(exp) * 1000 < Date.now()) return null;
  return same(await hmac(env.SESSION_SECRET, uid + "." + exp), sig) ? uid : null;
}

export function sameOrigin(request) {  // every write must come from Joreva's own page (stops cross-site form posts)
  const o = request.headers.get("origin");
  return !!o && o === new URL(request.url).origin;
}

let JWKS = null, JWKS_AT = 0;
async function googleKeys() {
  if (!JWKS || Date.now() - JWKS_AT > 3600e3) {
    const r = await fetch("https://www.googleapis.com/oauth2/v3/certs");
    if (!r.ok) throw new Error("google keys " + r.status);
    JWKS = (await r.json()).keys; JWKS_AT = Date.now();
  }
  return JWKS;
}
// Verifies the ID token Google's sign-in button gives the page. -> {sub, email, name} or throws.
export async function verifyGoogle(token, clientId) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3 || !clientId) throw new Error("bad token");
  const header = JSON.parse(new TextDecoder().decode(unb64u(parts[0])));
  const claims = JSON.parse(new TextDecoder().decode(unb64u(parts[1])));
  const jwk = (await googleKeys()).find((k) => k.kid === header.kid);
  if (!jwk || header.alg !== "RS256") throw new Error("unknown key");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64u(parts[2]), enc.encode(parts[0] + "." + parts[1]));
  const now = Date.now() / 1000;
  if (!ok || claims.aud !== clientId || !["accounts.google.com", "https://accounts.google.com"].includes(claims.iss) || !(claims.exp > now) || !claims.sub || claims.email_verified === false)
    throw new Error("token refused");
  return { sub: String(claims.sub), email: String(claims.email || "").slice(0, 200), name: String(claims.name || claims.given_name || "").slice(0, 100) };
}

export async function event(env, uid, name) {
  const now = Date.now();
  await env.DB.prepare("INSERT INTO events (user_id, name, day, created_at) VALUES (?, ?, ?, ?)").bind(uid, name, new Date(now).toISOString().slice(0, 10), now).run();
}

// Finds or creates the user for a verified Google account. -> {id, name, email}
export async function upsertUser(env, { sub, email, name }) {
  const now = Date.now();
  const row = await env.DB.prepare("SELECT id FROM users WHERE google_sub = ?").bind(sub).first();
  if (row) {
    await env.DB.prepare("UPDATE users SET email = ?, name = ?, last_seen_at = ? WHERE id = ?").bind(email, name, now, row.id).run();
    await event(env, row.id, "login");
    return { id: row.id, name, email };
  }
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO users (id, google_sub, email, name, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, sub, email, name, now, now).run();
  await event(env, id, "signup");
  return { id, name, email };
}

// Rate limit: at most `max` calls per `windowSec` for one key (a user id or an IP). Counted in D1, so it holds across Cloudflare's
// many servers. -> true when the call may go on.
export async function allow(env, key, max, windowSec = 60) {
  const now = Date.now(), w = Math.floor(now / 1000 / windowSec), k = key + ":" + w;
  // Read first: a refused call costs a read, never a write. (It used to count every call, so a flood of refused requests
  // still burned D1's daily write allowance.) Two calls at the same instant can both pass: a few over the limit is fine.
  const cur = await env.DB.prepare("SELECT n FROM ratelimit WHERE key = ?").bind(k).first();
  if (cur && cur.n >= max) return false;
  await env.DB.prepare("INSERT INTO ratelimit (key, n, exp) VALUES (?, 1, ?) ON CONFLICT (key) DO UPDATE SET n = n + 1").bind(k, (w + 2) * windowSec * 1000).run();
  if (Math.random() < 0.02) await env.DB.prepare("DELETE FROM ratelimit WHERE exp < ?").bind(now).run();
  return true;
}

// Reads a request body as text, stopping at `max` bytes whether or not a content-length header was sent. -> string, or null when too big.
export async function readBody(request, max) {
  if (Number(request.headers.get("content-length") || 0) > max) return null;
  if (!request.body) return "";
  const reader = request.body.getReader(), dec = new TextDecoder();
  let n = 0, out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > max) { reader.cancel().catch(() => {}); return null; }
    out += dec.decode(value, { stream: true });
  }
  return out + dec.decode();
}
// The weekly alert workflow proves itself with "Authorization: Bearer <ALERT_TOKEN>" (a Pages secret, also a repo secret).
export const bearerOk = (request, env) => {
  const m = /^Bearer (.+)$/.exec(request.headers.get("authorization") || "");
  return !!(env.ALERT_TOKEN && env.ALERT_TOKEN.length >= 20 && m && same(m[1], env.ALERT_TOKEN));
};
export const ipOf = (request) => request.headers.get("cf-connecting-ip") || "local";
export const tooMany = () => json({ error: "too many requests, wait a minute" }, 429, { "retry-after": "60" });

// Error report into D1 (no personal data: where it broke and the error text). Reports older than 30 days are dropped now and then.
export async function report(env, source, path, message) {
  const now = Date.now();
  await env.DB.prepare("INSERT INTO errors (source, path, message, day, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(source, String(path || "").slice(0, 120), String(message || "").slice(0, 500), new Date(now).toISOString().slice(0, 10), now).run();
  if (Math.random() < 0.05) await env.DB.prepare("DELETE FROM errors WHERE created_at < ?").bind(now - 30 * 864e5).run();
}
