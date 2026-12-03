// GET /api/feed: the cleaned job list. It is fetched server-side from the private desk, whose address is the FEED_URL
// secret (never in this repository), and cached for 5 minutes at the edge.
export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.FEED_URL) return json({ error: "feed not configured" }, 503);
  const cache = caches.default;
  const key = new Request(new URL("/api/feed", request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  let up;
  try {
    up = await fetch(env.FEED_URL, { headers: { "user-agent": "joreva-feed" } });
  } catch (e) {
    return json({ error: "feed unavailable" }, 502);
  }
  if (!up.ok) return json({ error: "feed unavailable" }, 502);
  const res = new Response(up.body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300" } });
  waitUntil(cache.put(key, res.clone()));
  return res;
}
const json = (o, status) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
