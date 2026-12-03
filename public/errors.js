"use strict";
// Sends JavaScript errors of this page to /api/err (at most 5 per page load), so problems show on the admin page.
(() => {
  let sent = 0;
  const send = (message, where) => {
    if (sent++ >= 5) return;
    try { fetch("/api/err", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: String(message).slice(0, 500), where: String(where || location.pathname).slice(0, 120) }) }).catch(() => {}); } catch (e) { /* never break the page */ }
  };
  addEventListener("error", (e) => send((e.error && e.error.stack) || e.message, location.pathname + " " + (e.filename || "").split("/").pop() + ":" + e.lineno));
  addEventListener("unhandledrejection", (e) => send((e.reason && (e.reason.stack || e.reason.message)) || String(e.reason), location.pathname + " (promise)"));
})();
