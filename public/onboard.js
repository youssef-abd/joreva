"use strict";
// First-run tour: coachmark tooltips pointing at the real buttons, one at a time (his choice 2026-12-03: not a
// centered modal). Shown once: tied to the account when signed in (prefs.onboarded, so it never repeats on another
// device once seen), falling back to this browser only (localStorage "jd-onboarded") when signed out.
(() => {
  const KEY = "jd-onboarded";

  const STEPS = [
    { sel: "#title", text: "Bienvenue sur Joreva. Des stages et alternances en informatique en France, rassemblés depuis LinkedIn, Indeed, les sites d'entreprises et d'autres sources -- doublons et annonces expirées retirés." },
    { sel: "#profilebtn", text: "Indique ici ce que tu cherches : le type de poste, ta stack, stage ou alternance." },
    { sel: "#fit", text: "Une fois ton profil réglé, utilise Correspondance pour ne voir que tes offres, ou trier les meilleures d'abord." },
    { sel: "#mapbtn", text: "Vois les offres sur une carte de France, groupées par ville." },
    { sel: ".row:not(.done)", text: "Ouvre une offre, ou marque-la Postulé ou Ignorer directement depuis la ligne." },
    { sel: "#signin", text: "Connecte-toi pour garder ton profil et tes réponses sur tous tes appareils." },
  ];

  let i = 0, ro = null, signedIn = false;
  const block = el("div", "cm-block");
  const spot = el("div", "cm-spot");
  const tip = el("div", "cm-tip");
  block.append(spot, tip);

  function place() {
    const step = STEPS[i], target = document.querySelector(step.sel);
    if (!target) { i++; return i < STEPS.length ? place() : finish(); }
    target.scrollIntoView({ block: "center", behavior: "auto" });
    requestAnimationFrame(() => {
      const r = target.getBoundingClientRect(), pad = 6;
      spot.style.cssText = `top:${r.top - pad}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
      const below = r.bottom + 140 < innerHeight;
      tip.classList.toggle("below", below);
      tip.style.top = below ? r.bottom + 14 + "px" : "";
      tip.style.bottom = below ? "" : innerHeight - r.top + 14 + "px";
      let left = r.left + r.width / 2 - 140;
      left = Math.max(12, Math.min(left, innerWidth - 292));
      tip.style.left = left + "px";
      tip.style.setProperty("--arrow-x", r.left + r.width / 2 - left + "px");
    });
  }

  function draw() {
    tip.textContent = "";
    const dots = el("div", "cm-dots");
    STEPS.forEach((_, k) => dots.append(el("span", "cm-dot" + (k === i ? " on" : ""))));
    tip.append(dots, el("p", null, STEPS[i].text));
    const foot = el("div", "foot");
    const skip = el("button", "btn text", "Passer"); skip.type = "button"; skip.addEventListener("click", finish);
    foot.append(skip);
    if (i === STEPS.length - 1) {
      if (!signedIn) { const s = el("button", "btn", "Se connecter"); s.type = "button"; s.addEventListener("click", () => { finish(); window.jorevaOpenSignIn && window.jorevaOpenSignIn(); }); foot.append(s); }
      const done = el("button", "btn primary", "Terminé"); done.type = "button"; done.addEventListener("click", finish);
      foot.append(done);
    } else {
      const next = el("button", "btn primary", "Suivant"); next.type = "button"; next.addEventListener("click", () => { i++; draw(); place(); });
      foot.append(next);
    }
    tip.append(foot);
  }

  function reflow() { if (document.body.contains(block)) place(); }
  function start() {
    document.body.append(block);
    addEventListener("resize", reflow); addEventListener("scroll", reflow, true);
    if (window.ResizeObserver) { ro = new ResizeObserver(reflow); ro.observe(document.body); }
    draw(); place();
  }
  function finish() {
    store.set(KEY, "1");
    if (signedIn) {
      const p = { hidden: [], seen: [], ...(state.prefs || {}), onboarded: true, t: Date.now() };
      state.prefs = p; store.set("jd-prefs", JSON.stringify(p));
      api("POST", { prefs: p }).catch(() => {});
    }
    block.remove();
    removeEventListener("resize", reflow); removeEventListener("scroll", reflow, true);
    if (ro) ro.disconnect();
  }

  (async () => {
    const force = new URLSearchParams(location.search).has("tour");  // ?tour=1 replays it for testing, signed in or not
    if (store.get(KEY) && !force) return;  // seen on this browser already (signed out, or before signing in)
    try {
      const me = await fetch("/api/me", { cache: "no-store" });
      if (me.ok) {
        signedIn = true;
        if (!force) { const r = await fetch("/api/marks", { cache: "no-store" }); if (r.ok) { const d = await r.json(); if (d.prefs && d.prefs.onboarded) { store.set(KEY, "1"); return; } } }
      }
    } catch (e) { /* offline: fall back to the local, per-browser flag */ }
    start();
  })();
})();
