"use strict";
// First-run onboarding: a blocking 3-step modal (Joreva's own file, not copied from the desk).
// Shown once per browser (localStorage "jd-onboarded"). Step 2 reuses the real Profile dialog (profile.js);
// step 3 offers the real sign-in (account.js). Skip at any step just closes and marks it seen.
(() => {
  const KEY = "jd-onboarded";
  if (store.get(KEY)) return;

  const dlg = document.createElement("dialog");
  dlg.className = "onboard";
  document.body.append(dlg);
  let step = 0;
  const LAST = 2;

  function finish() { store.set(KEY, "1"); dlg.close(); }

  function draw() {
    dlg.textContent = "";
    const dots = el("div", "ob-dots");
    for (let i = 0; i <= LAST; i++) dots.append(el("span", "ob-dot" + (i === step ? " on" : "")));
    dlg.append(dots);

    if (step === 0) {
      dlg.append(
        el("h2", null, "Welcome to Joreva"),
        el("p", "muted", "Internships and junior software roles in France, gathered from LinkedIn, Indeed, company career pages and more. Duplicates and expired listings are removed, and each role is tagged with its type and stack."),
        el("p", "muted", "Three short steps, then you're set.")
      );
    } else if (step === 1) {
      dlg.append(
        el("h2", null, "What are you looking for?"),
        el("p", "muted", "Pick the kinds of role and the stack you want. Joreva then marks the roles that fit you, so you don't have to read every posting.")
      );
    } else {
      dlg.append(
        el("h2", null, "Here's your match"),
        el("p", "muted", "Roles that fit your profile now show Strong or Good. Use the Match filter above the list to see only those, or Strong first to put them on top."),
        el("p", "muted", "Sign in to keep your profile and your marks on every device.")
      );
    }

    const foot = el("div", "foot");
    const skip = el("button", "btn text", "Skip"); skip.type = "button"; skip.addEventListener("click", finish);
    foot.append(skip);
    if (step === 1) {
      const b = el("button", "btn primary", "Set my profile"); b.type = "button";
      b.addEventListener("click", () => {
        dlg.close();
        const pf = document.querySelector("dialog.profile");
        if (pf) { pf.addEventListener("close", () => { step = 2; dlg.showModal(); draw(); }, { once: true }); window.jorevaOpenProfile && window.jorevaOpenProfile(); }
        else { step = 2; dlg.showModal(); draw(); }
      });
      foot.append(b);
    } else if (step === LAST) {
      const s = el("button", "btn", "Sign in"); s.type = "button";
      s.addEventListener("click", () => { finish(); window.jorevaOpenSignIn && window.jorevaOpenSignIn(); });
      const done = el("button", "btn primary", "Get started"); done.type = "button"; done.addEventListener("click", finish);
      foot.append(s, done);
    } else {
      const next = el("button", "btn primary", "Next"); next.type = "button";
      next.addEventListener("click", () => { step++; draw(); });
      foot.append(next);
    }
    dlg.append(foot);
  }

  draw(); dlg.showModal();
})();
