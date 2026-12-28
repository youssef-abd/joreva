"use strict";
// Sends JavaScript errors of this page to /api/err (at most 5 per page load), so problems show on the admin page.
// A request that fails ("Failed to fetch") is reported with its method and path (no query string), so the report says WHICH request failed.
(() => {
  let sent = 0;
  const failed = new WeakMap();  // the error object of a failed request -> "GET /path"
  const label = (input, init) => {
    try {
      const u = new URL((input && input.url) || String(input), location.href);
      return ((init && init.method) || (input && input.method) || "GET").toUpperCase() + " " + (u.origin === location.origin ? "" : u.host) + u.pathname;
    } catch (e) { return ""; }
  };
  const nativeFetch = window.fetch;
  if (nativeFetch) window.fetch = function (input, init) {
    return nativeFetch.apply(this, arguments).catch((e) => {
      if (e && typeof e === "object" && !String(input).includes("/api/err")) failed.set(e, label(input, init));
      throw e;
    });
  };
  const send = (message, where) => {
    if (sent++ >= 5) return;
    try { nativeFetch.call(window, "/api/err", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: String(message).slice(0, 500), where: String(where || location.pathname).slice(0, 120) }) }).catch(() => {}); } catch (e) { /* never break the page */ }
  };
  const THIRD_PARTY = /^(chrome|moz)-extension:\/\/|accounts\.google\.com/;  // not our code, not actionable, just clutters the log
  addEventListener("error", (e) => {
    if (THIRD_PARTY.test(e.filename || "")) return;
    send((e.error && e.error.stack) || e.message, location.pathname + " " + (e.filename || "").split("/").pop() + ":" + e.lineno);
  });
  addEventListener("unhandledrejection", (e) => {
    const url = e.reason && typeof e.reason === "object" ? failed.get(e.reason) : "";
    send((url ? "[" + url + "] " : "") + ((e.reason && (e.reason.stack || e.reason.message)) || String(e.reason)), location.pathname + " (promise)");
  });
})();
