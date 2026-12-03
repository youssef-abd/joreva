# Security review, 2026-12-03

Manual review of `joreva/functions`, `joreva/lib/session.js` and the pages in `joreva/public`, using the vulnerability classes `claude-bughunter` (github.com/elementalsouls/Claude-BugHunter) checks for in web apps: IDOR, broken auth, CSRF, injection, SSRF, secrets exposure, XSS. The 85-skill bundle itself was not installed: it is built for authorized testing of other people's systems, and this is a review of our own code, so the same checklist was applied by hand instead.

## Findings
None of the classes checked found a live issue. What was checked for each:

- **IDOR (one user reading or changing another's data).** Every query in `functions/api/marks.js`, `account/export.js` and `account/delete.js` is filtered by the session's user id, taken from the signed cookie, never from a client-supplied id. Tested in `tests/api_test.py` (user B cannot read or clear user A's mark; a deleted account's old cookie is refused everywhere).
- **Broken authentication.** The session cookie is HttpOnly, Secure, SameSite=Lax, and signed with HMAC-SHA256 over a server secret; `userId()` rejects an expired or mistimed cookie and a cookie whose signature does not match, in constant time (`same()`). Google's ID token is checked against Google's published keys, the audience, issuer, expiry and verified-email flag. The test-only login (`auth/test.js`) answers only on `localhost`/`127.0.0.1` with `ALLOW_TEST_LOGIN=1`, which the deployed site never sets; checked live (404).
- **CSRF.** Every write checks `sameOrigin()` (the request's Origin header must equal the site's own origin) before touching the database; a request with no Origin or a foreign one is refused. Tested.
- **Injection.** All D1 queries use `.bind()`; no string concatenation builds SQL anywhere in the codebase.
- **SSRF.** The only outgoing fetch (`functions/api/feed.js`) goes to a fixed address from the `FEED_URL` secret, never to a URL supplied by a visitor.
- **Secrets exposure.** `SESSION_SECRET`, `FEED_URL` and `ADMIN_SUBS` are Cloudflare secrets, not in the repo; `GOOGLE_CLIENT_ID` is in `wrangler.toml` deliberately, since a Google client id is public by design. `functions/_middleware.js` catches any uncaught error and returns a plain `{"error":"server error"}`, never a stack trace, to the client; the real detail goes to the `errors` table instead.
- **XSS.** All job data from the feed is untrusted text; it is written with `textContent`, never `innerHTML` (the same rule as the private desk). The admin page builds its table with `el()`/`textContent` too.

## Not fully covered
- No automated SAST or dependency scan runs yet (no `CLAUDE_API_KEY`, so the `security-review` GitHub Action is disabled; see `.github/workflows/security.yml`). This review is a one-time manual pass, not a standing one.
- Rate limits are per user or per IP in short time windows (see `PUBLIC_APP_PLAN.md` → Infrastructure); they slow abuse, they do not stop a determined single attacker with many addresses.
- No penetration test of the deployed site was run.

Re-review after any change to `lib/session.js`, the auth endpoints, or anything that builds a database query from a value not already validated.
