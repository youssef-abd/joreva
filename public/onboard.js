"use strict";
// First-run tour: coachmark tooltips pointing at the real buttons, one at a time (his choice 2026-12-03: not a
// centered modal). Shown once: tied to the account when signed in (prefs.onboarded, so it never repeats on another
// device once seen), falling back to this browser only (localStorage "jd-onboarded") when signed out.
(() => {
  const KEY = "jd-onboarded";

  // Reordered 2026-12-20 (marketing-skills onboarding pass): straight to the core loop (open, mark applied) before
  // personalization, and the old centered intro step was cut -- it only repeated what arrival.js's headline just said.
  const STEPS = [
    { sel: ".row:not(.done) a.btn", text: "Ouvrir : direction l'annonce, tu postules là-bas, zéro détour." },
    { sel: ".row:not(.done) button.btn:not(.text)", text: "Une fois postulé, coche Postulé ici. Joreva s'en souvient et ne te la remontre plus." },
    { sel: "#profilebtn", text: "Dis ce que tu cherches : poste, stack, stage ou premier emploi — pour voir d'un coup d'œil les offres qui te correspondent." },
    { sel: "#signin", text: "Connecte-toi pour garder tes régions, ton profil et tes candidatures sur tous tes appareils." },
  ];

  let i = 0, ro = null, signedIn = false;
  const block = el("div", "cm-block");
  const spot = el("div", "cm-spot");
  const tip = el("div", "cm-tip");
  block.append(spot, tip);

  function place() {
    const step = STEPS[i];
    if (!step.sel) {  // a step about Joreva itself: centred, no highlight
      showRow(null); tip.classList.add("center"); tip.classList.remove("below");
      spot.style.cssText = `top:${innerHeight / 2}px;left:${innerWidth / 2}px;width:0;height:0`;
      tip.style.bottom = ""; tip.style.left = Math.max(12, (innerWidth - tip.offsetWidth) / 2) + "px";
      tip.style.top = Math.max(12, (innerHeight - tip.offsetHeight) / 2) + "px";
      return;
    }
    tip.classList.remove("center");
    const target = document.querySelector(step.sel);
    if (!target) { i++; return i < STEPS.length ? place() : finish(); }
    showRow(target.closest(".row"));
    target.scrollIntoView({ block: "center", behavior: "auto" });
    requestAnimationFrame(() => {
      const r = target.getBoundingClientRect(), pad = 6;
      const top = Math.max(2, r.top - pad);  // a button at the very top of the screen: keep the highlight's edge visible
      spot.style.cssText = `top:${top}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;height:${r.bottom + pad - top}px`;
      const below = r.bottom + 140 < innerHeight;
      tip.classList.toggle("below", below);
      tip.style.top = below ? r.bottom + 14 + "px" : "";
      tip.style.bottom = below ? "" : innerHeight - r.top + 14 + "px";
      const w = tip.offsetWidth;  // the real width: 280px on a computer, the screen minus 32px on a phone (joreva.css)
      let left = r.left + r.width / 2 - w / 2;
      left = Math.max(12, Math.min(left, innerWidth - w - 12));
      tip.style.left = left + "px";
      tip.style.setProperty("--arrow-x", r.left + r.width / 2 - left + "px");
    });
  }

  // On a computer a row's Open / Applied buttons only appear when the mouse points at the row (app.css): while a step
  // points at one, show that row's buttons, else the step highlights an empty space.
  function showRow(row) {
    document.querySelectorAll(".row.cm-show").forEach((r) => { if (r !== row) r.classList.remove("cm-show"); });
    if (row) row.classList.add("cm-show");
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
    block.remove(); showRow(null);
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
    if (window.jorevaArrival) await window.jorevaArrival;  // after the region pick (arrival.js)
    start();
  })();
})();
