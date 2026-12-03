"use strict";
// Joreva accounts: Google sign-in, then the shared page code (app.js: pullAndPush, setSync, render) keeps the marks in step with /api/marks.
// Before signing in, marks stay in this browser; on the first sign-in they are uploaded (newest wins, same rule as between devices).
// Signed in, the top-right button opens the Account dialog: download my data, sign out, delete my account.
(() => {
  const btn = $("signin");
  let clientId = "", me = null;

  const signDlg = document.createElement("dialog");
  signDlg.innerHTML = '<h2>Sign in to Joreva</h2><p>Keep your Applied and Skipped marks on all your devices.</p><div id="gbtn" style="min-height:44px;margin:16px 0"></div>' +
    '<p class="muted" id="acctmsg">We keep your name, your email and your marks. No tracking cookies. <a href="/privacy.html">Privacy</a></p>' +
    '<div class="foot"><button class="btn" type="button" id="signclose">Close</button></div>';
  const accDlg = document.createElement("dialog");
  accDlg.innerHTML =
    '<div class="acc-who"><div class="acc-avatar" id="accavatar"></div><div><div class="acc-name" id="accname"></div><div class="acc-email muted" id="accemail"></div></div></div>' +
    '<div class="acc-actions">' +
    '<button class="acc-row" type="button" id="accprofile"><span>Edit profile</span><span class="acc-chev">›</span></button>' +
    '<a class="acc-row" id="accexport" href="/api/account/export" download="joreva-my-data.json"><span>Download my data</span><span class="acc-chev">›</span></a>' +
    '<button class="acc-row" type="button" id="accout"><span>Sign out</span><span class="acc-chev">›</span></button>' +
    '</div>' +
    '<details class="acc-danger" id="accdel"><summary>Delete my account</summary>' +
    '<p class="muted">This deletes your account, your marks and your region choices for good.</p>' +
    '<div class="acc-danger-row"><input class="field" id="accconfirm" autocomplete="off" placeholder="Type DELETE to confirm" aria-label="Type DELETE to confirm">' +
    '<button class="btn danger" type="button" id="accdelete" disabled>Delete</button></div><p id="accdelmsg" role="status"></p></details>' +
    '<p class="muted acc-legal"><a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a></p>' +
    '<div class="foot"><button class="btn" type="button" id="accclose">Close</button></div>';
  document.body.append(signDlg, accDlg);
  $("signclose").addEventListener("click", () => signDlg.close());
  $("accclose").addEventListener("click", () => accDlg.close());
  for (const d of [signDlg, accDlg]) d.addEventListener("click", (e) => { if (e.target === d) d.close(); });

  function signedIn(u) {
    me = u;
    state.user = { id: u.id, name: u.name, owner: false }; state.token = "session";
    btn.textContent = "";
    btn.append(el("span", "sb-av", ((u.name || u.email || "?")[0] || "?").toUpperCase()), document.createTextNode("Account"));
    btn.dataset.mode = "out"; btn.title = "Signed in as " + (u.name || u.email || "you");
    pullAndPush();
  }
  function signedOut() {
    me = null; state.user = null; state.token = "";
    btn.textContent = "Sign in"; btn.dataset.mode = "in"; btn.removeAttribute("title");
    setSync("off");
  }
  function forgetHere() { state.marks = {}; store.set("jd-marks", null); render(); }  /* a shared computer must not keep your marks */
  async function whoAmI() {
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
      signDlg.close(); signedIn((await r.json()).user);
    } catch (e) { $("acctmsg").textContent = "Sign-in failed. Try again in a moment."; }
  }
  async function openSignIn() {
    signDlg.showModal();
    try {
      if (!clientId) clientId = (await (await fetch("/api/config")).json()).googleClientId;
      await loadGis();
      google.accounts.id.initialize({ client_id: clientId, callback: onCredential, ux_mode: "popup" });
      const dark = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
      $("gbtn").textContent = "";
      google.accounts.id.renderButton($("gbtn"), { theme: dark ? "filled_black" : "outline", size: "large", text: "signin_with", shape: "rectangular" });
    } catch (e) { $("acctmsg").textContent = "Google sign-in could not load. Check your connection or ad blocker."; }
  }
  function openAccount() {
    $("accname").textContent = me.name || "";
    $("accemail").textContent = me.email || "";
    $("accavatar").textContent = ((me.name || me.email || "?")[0] || "?").toUpperCase();
    $("accconfirm").value = ""; $("accdelete").disabled = true; $("accdelmsg").textContent = ""; $("accdel").open = false;
    accDlg.showModal();
  }
  $("accprofile").addEventListener("click", () => { accDlg.close(); window.jorevaOpenProfile && window.jorevaOpenProfile(); });
  $("accconfirm").addEventListener("input", (e) => { $("accdelete").disabled = e.target.value.trim() !== "DELETE"; });
  $("accdelete").addEventListener("click", async () => {
    $("accdelete").disabled = true; $("accdelmsg").textContent = "Deleting...";
    try {
      const r = await fetch("/api/account/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirm: "DELETE" }) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      accDlg.close(); forgetHere(); signedOut();
      showToast("Your account and all its data are deleted.", null);
    } catch (e) { $("accdelmsg").textContent = "Deleting failed. Try again, or write to the contact on the privacy page."; $("accdelete").disabled = false; }
  });
  $("accout").addEventListener("click", async () => {
    try { await fetch("/api/logout", { method: "POST" }); } catch (e) { /* the cookie expires anyway */ }
    accDlg.close(); forgetHere(); signedOut();
  });
  btn.addEventListener("click", () => (btn.dataset.mode === "out" ? openAccount() : openSignIn()));
  window.jorevaOpenSignIn = openSignIn;
  whoAmI();
})();
