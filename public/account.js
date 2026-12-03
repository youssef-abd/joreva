"use strict";
// Joreva accounts: Google sign-in, then the shared page code (app.js: pullAndPush, setSync, render) keeps the marks in step with /api/marks.
// Before signing in, marks stay in this browser; on the first sign-in they are uploaded (newest wins, same rule as between devices).
(() => {
  const btn = $("signin");
  let clientId = "";
  const dlg = document.createElement("dialog");
  dlg.id = "acct";
  dlg.innerHTML = '<h2>Sign in to Joreva</h2><p>Keep your Applied and Skipped marks on all your devices.</p><div id="gbtn" style="min-height:44px;margin:16px 0"></div>' +
    '<p class="muted" id="acctmsg">We keep your name, your email and your marks. Nothing else, and no tracking cookies.</p>' +
    '<div class="foot"><button class="btn" type="button" id="acctclose">Close</button></div>';
  document.body.append(dlg);
  $("acctclose").addEventListener("click", () => dlg.close());

  function signedIn(u) {
    state.user = { id: u.id, name: u.name, owner: false }; state.token = "session";
    btn.textContent = "Sign out"; btn.dataset.mode = "out"; btn.title = "Signed in as " + (u.name || u.email || "you");
    pullAndPush();
  }
  function signedOut() {
    state.user = null; state.token = "";
    btn.textContent = "Sign in"; btn.dataset.mode = "in"; btn.removeAttribute("title");
    setSync("off");
  }
  async function me() {
    try { const r = await fetch("/api/me", { cache: "no-store" }); if (r.ok) return signedIn((await r.json()).user); } catch (e) { /* offline */ }
    signedOut();
  }
  function loadGis() {
    if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.onload = res; s.onerror = rej; document.head.append(s); });
  }
  async function onCredential(resp) {
    $("acctmsg").textContent = "Signing in...";
    try {
      const r = await fetch("/api/auth/google", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ credential: resp.credential }) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      dlg.close(); signedIn((await r.json()).user);
    } catch (e) { $("acctmsg").textContent = "Sign-in failed. Try again in a moment."; }
  }
  async function openSignIn() {
    dlg.showModal();
    try {
      if (!clientId) clientId = (await (await fetch("/api/config")).json()).googleClientId;
      await loadGis();
      google.accounts.id.initialize({ client_id: clientId, callback: onCredential, ux_mode: "popup" });
      const dark = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
      $("gbtn").textContent = "";
      google.accounts.id.renderButton($("gbtn"), { theme: dark ? "filled_black" : "outline", size: "large", text: "signin_with", shape: "rectangular" });
    } catch (e) { $("acctmsg").textContent = "Google sign-in could not load. Check your connection or ad blocker."; }
  }
  btn.addEventListener("click", async () => {
    if (btn.dataset.mode !== "out") return openSignIn();
    try { await fetch("/api/logout", { method: "POST" }); } catch (e) { /* the cookie expires anyway */ }
    state.marks = {}; store.set("jd-marks", null);  /* a shared computer must not keep your marks */
    signedOut(); render();
  });
  me();
})();
