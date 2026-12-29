"use strict";
// Joreva accounts: Google sign-in, then the shared page code (app.js: pullAndPush, setSync, render) keeps the marks in step with /api/marks.
// Before signing in, marks stay in this browser; on the first sign-in they are uploaded (newest wins, same rule as between devices).
// Signed in, the top-right button opens the Account dialog: download my data, sign out, delete my account.
(() => {
  const btn = $("signin");
  let clientId = "", me = null;

  const signDlg = document.createElement("dialog");
  signDlg.innerHTML = '<h2>Se connecter à Joreva</h2><p>Garde tes offres Postulé et Ignorer sur tous tes appareils.</p><div id="gbtn" style="min-height:44px;margin:16px 0"></div>' +
    '<p class="muted" id="acctmsg">On garde ton nom, ton email et tes réponses. Pas de cookies de suivi. <a href="/privacy.html">Confidentialité</a></p>' +
    '<div class="foot"><button class="btn" type="button" id="signclose">Fermer</button></div>';
  const accDlg = document.createElement("dialog");
  accDlg.innerHTML =
    '<div class="acc-who"><div class="acc-avatar" id="accavatar"></div><div><div class="acc-name" id="accname"></div><div class="acc-email muted" id="accemail"></div></div></div>' +
    '<div class="acc-actions">' +
    '<button class="acc-row" type="button" id="accprofile"><span>Modifier le profil</span><span class="acc-chev">›</span></button>' +
    '<label class="acc-row acc-alert" id="accalertrow" style="display:none"><span>Un e-mail chaque lundi avec les nouveaux stages de mes régions<small class="muted" id="accalertnote"></small></span><input type="checkbox" id="accalert" aria-label="Recevoir le mail du lundi"></label>' +
    '<a class="acc-row" id="accexport" href="/api/account/export" download="joreva-my-data.json"><span>Télécharger mes données</span><span class="acc-chev">›</span></a>' +
    '<button class="acc-row" type="button" id="accout"><span>Se déconnecter</span><span class="acc-chev">›</span></button>' +
    '</div>' +
    '<details class="acc-danger" id="accdel"><summary>Supprimer mon compte</summary>' +
    '<p class="muted">Ça supprime ton compte, tes réponses et tes choix de régions, pour de bon.</p>' +
    '<div class="acc-danger-row"><input class="field" id="accconfirm" autocomplete="off" placeholder="Tape DELETE pour confirmer" aria-label="Tape DELETE pour confirmer">' +
    '<button class="btn danger" type="button" id="accdelete" disabled>Supprimer</button></div><p id="accdelmsg" role="status"></p></details>' +
    '<p class="muted acc-legal"><a href="/privacy.html">Confidentialité</a> · <a href="/terms.html">Conditions</a></p>' +
    '<div class="foot"><button class="btn" type="button" id="accclose">Fermer</button></div>';
  document.body.append(signDlg, accDlg);
  $("signclose").addEventListener("click", () => signDlg.close());
  $("accclose").addEventListener("click", () => accDlg.close());
  for (const d of [signDlg, accDlg]) d.addEventListener("click", (e) => { if (e.target === d) d.close(); });

  function signedIn(u) {
    me = u;
    state.user = { id: u.id, name: u.name, owner: false }; state.token = "session";
    btn.textContent = "";
    btn.append(el("span", "sb-av", ((u.name || u.email || "?")[0] || "?").toUpperCase()), document.createTextNode("Compte"));
    btn.dataset.mode = "out"; btn.title = "Connecté comme " + (u.name || u.email || "toi");
    pullAndPush();
  }
  function signedOut() {
    me = null; state.user = null; state.token = "";
    btn.textContent = "Se connecter"; btn.dataset.mode = "in"; btn.removeAttribute("title");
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
    $("acctmsg").textContent = "Connexion...";
    try {
      const r = await fetch("/api/auth/google", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ credential: resp.credential }) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      signDlg.close(); signedIn((await r.json()).user);
    } catch (e) { $("acctmsg").textContent = "La connexion a échoué. Réessaie dans un instant."; }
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
    } catch (e) { $("acctmsg").textContent = "La connexion Google n'a pas pu se charger. Vérifie ta connexion ou ton bloqueur de pub."; }
  }
  function openAccount() {
    $("accname").textContent = me.name || "";
    $("accemail").textContent = me.email || "";
    $("accavatar").textContent = ((me.name || me.email || "?")[0] || "?").toUpperCase();
    $("accconfirm").value = ""; $("accdelete").disabled = true; $("accdelmsg").textContent = ""; $("accdel").open = false;
    accDlg.showModal();
    loadAlert();
  }
  async function loadAlert() {  // the switch shows the saved state; a failed read leaves it off and disabled
    const box = $("accalert"); box.disabled = true; $("accalertnote").textContent = "";
    try {
      if (new URLSearchParams(location.search).get("alerts") === "1") localStorage.setItem("jd-alerts", "1");  // owner preview while the switch is closed to everybody
      const open = localStorage.getItem("jd-alerts") === "1" || (await (await fetch("/api/config")).json()).alerts === true;
      $("accalertrow").style.display = open ? "" : "none";
      if (!open) return;
      const r = await fetch("/api/alerts"); if (!r.ok) throw 0; box.checked = (await r.json()).on; box.disabled = false; } catch (e) { box.checked = false; }
  }
  $("accalert").addEventListener("change", async (e) => {
    const box = e.target, want = box.checked; box.disabled = true;
    try {
      const r = await fetch("/api/alerts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ on: want }) });
      if (!r.ok) throw 0;
      $("accalertnote").textContent = want ? "Premier e-mail lundi, à " + (me.email || "ton adresse") + ". Rien n'est envoyé s'il n'y a rien de nouveau." : "";
    } catch (e2) { box.checked = !want; $("accalertnote").textContent = "Ça n'a pas marché. Réessaie dans un instant."; }
    box.disabled = false;
  });
  $("accprofile").addEventListener("click", () => { accDlg.close(); window.jorevaOpenProfile && window.jorevaOpenProfile(); });
  $("accconfirm").addEventListener("input", (e) => { $("accdelete").disabled = e.target.value.trim() !== "DELETE"; });
  $("accdelete").addEventListener("click", async () => {
    $("accdelete").disabled = true; $("accdelmsg").textContent = "Suppression...";
    try {
      const r = await fetch("/api/account/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirm: "DELETE" }) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      accDlg.close(); forgetHere(); signedOut();
      showToast("Ton compte et toutes ses données sont supprimés.", null);
    } catch (e) { $("accdelmsg").textContent = "La suppression a échoué. Réessaie, ou écris au contact de la page de confidentialité."; $("accdelete").disabled = false; }
  });
  $("accout").addEventListener("click", async () => {
    try { await fetch("/api/logout", { method: "POST" }); } catch (e) { /* the cookie expires anyway */ }
    accDlg.close(); forgetHere(); signedOut();
  });
  btn.addEventListener("click", () => (btn.dataset.mode === "out" ? openAccount() : openSignIn()));
  window.jorevaOpenSignIn = openSignIn;
  whoAmI();
})();
