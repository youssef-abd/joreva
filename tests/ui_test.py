"""Phase 2 browser check against the LOCAL Joreva (see tests/api_test.py for how to start it): sign in two test users,
mark a role as A, check it survives a reload and a second device, and that B never sees it. Run: python tests/ui_test.py"""
import sys
from playwright.sync_api import sync_playwright

BASE = "http://localhost:8799"
checks = []


RUN = __import__("time").strftime("%H%M%S")  # fresh test accounts every run (the local database keeps the old ones)


def dismiss_onboarding(pg):
    try:
        pg.locator(".cm-block button:text('Passer')").click(timeout=2000)
    except Exception:
        pass


def session(b, sub):
    sub = sub + "-" + RUN
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    ctx.add_init_script("localStorage.setItem('jd-arrived', '1')")  # skip the first-visit welcome screen (region map, since 2026-12-05): it covers the list and blocks hovering a row
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda x: errs.append(str(x)))
    pg.goto(BASE + "/"); pg.wait_for_selector(".row", timeout=60000)
    dismiss_onboarding(pg)
    pg.evaluate("(sub) => fetch('/api/auth/test', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({sub, name: sub})})", sub)
    pg.reload(); pg.wait_for_selector(".row", timeout=60000); pg.wait_for_timeout(1500)
    return ctx, pg, errs


with sync_playwright() as p:
    b = p.chromium.launch(headless=True) if __import__("os").environ.get("JOREVA_BROWSER") == "chromium" else p.chromium.launch(channel="chrome", headless=True)
    actx, a, aerr = session(b, "alice-ui")
    checks.append(("A sees Account after signing in", "Compte" in (a.locator("#signin").text_content() or "") and a.locator("#signin .sb-av").count() == 1))
    first = a.locator(".row").first; rid = first.get_attribute("data-id")
    first.hover(); first.locator("button:text('Postulé')").click(); a.wait_for_timeout(1500)
    checks.append(("the undo toast appears", "Candidature envoyée" in (a.locator("#tmsg").text_content() or "")))
    a.reload(); a.wait_for_selector(".row", timeout=60000); a.wait_for_timeout(1500)
    checks.append(("after a reload the role is still applied", a.locator(f'.row[data-id="{rid}"]').count() == 0 or int(a.locator('[data-tab="applied"] .n').text_content() or 0) >= 1))
    a2 = actx.browser.new_context(viewport={"width": 390, "height": 844}); a2.add_init_script("localStorage.setItem('jd-arrived', '1')")
    a2.add_cookies(actx.cookies()); p2 = a2.new_page(); p2.goto(BASE + "/"); p2.wait_for_selector(".row", timeout=60000); dismiss_onboarding(p2); p2.wait_for_timeout(1500)
    checks.append(("a second device of A sees the mark", int(p2.locator('[data-tab="applied"] .n').text_content() or 0) >= 1))
    bctx, bp, berr = session(b, "bob-ui")
    checks.append(("B sees nothing of A's", bp.locator('[data-tab="applied"] .n').text_content() == "0"))
    bp.locator("#signin").click(); bp.wait_for_timeout(300); bp.locator("#accdel summary").click(); bp.fill("#accconfirm", "DELETE")
    bp.locator("#accdelete").click(); bp.wait_for_timeout(1500)
    checks.append(("B deletes the account from the Account dialog", bp.locator("#signin").text_content() == "Se connecter" and "supprim" in (bp.locator("#tmsg").text_content() or "")))
    a.locator("#signin").click(); a.wait_for_timeout(300); a.locator("#accout").click(); a.wait_for_timeout(1000)
    checks.append(("sign out clears the marks on this browser", a.locator('[data-tab="applied"] .n').text_content() == "0" and a.locator("#signin").text_content() == "Se connecter"))
    c3 = b.new_context(viewport={"width": 1280, "height": 900}); c3.add_init_script("localStorage.setItem('jd-arrived', '1')"); pp = c3.new_page(); perr = []; pp.on("pageerror", lambda x: perr.append(str(x)))
    pp.goto(BASE + "/"); pp.wait_for_selector(".row", timeout=60000); dismiss_onboarding(pp); pp.wait_for_timeout(800)
    checks.append(("no match labels and a setup prompt before a profile", pp.locator(".row .fit").count() == 0 and pp.locator(".pf-ask").is_visible()))
    pp.locator(".pf-ask button").click(); pp.wait_for_timeout(300)
    # the profile is taken from a role that is on screen now (the live feed changes every day: a fixed "Fullstack + Java" had no Strong match in the open day on 2026-12-28)
    pick = pp.evaluate("""() => { for (const r of document.querySelectorAll('#list .row')) { const j = state.jobs.find((x) => x.id === r.dataset.id); if (!j) continue;
      const k = (j.role_type || '').split(' / ').find((t) => JV_TYPES.includes(t)); const s = (j.tech || []).find((t) => JV_SKILLS.includes(t)); if (k && s) return [k, s]; } return ['Fullstack', 'Java']; }""")
    pp.locator(f"#pf-types .chip-t:text-is('{pick[0]}')").click(); pp.locator(f"#pf-skills .chip-t:text-is('{pick[1]}')").click(); pp.locator("#pf-save").click(); pp.wait_for_timeout(500)
    n_strong, n_any = pp.locator(".row .fit.strong").count(), pp.locator(".row .fit").count()
    checks.append(("after the profile, Strong and Good labels appear and the prompt goes", n_strong > 0 and n_any >= n_strong and not pp.locator(".pf-ask").is_visible()))
    pp.select_option("#fit", "strong"); pp.wait_for_timeout(300)
    rows = pp.locator("#list .row").count(); strong = pp.locator("#list .row .fit.strong").count()
    checks.append(("the Strong filter shows only Strong roles", rows > 0 and rows == strong))
    pp.select_option("#fit", "sorted"); pp.wait_for_timeout(300)
    first_day = pp.locator("#list .card").first.locator(".row")
    labels = [("Strong" if first_day.nth(i).locator(".fit.strong").count() else "Good" if first_day.nth(i).locator(".fit").count() else "") for i in range(first_day.count())]
    order = [{"Strong": 2, "Good": 1, "": 0}[x] for x in labels]
    checks.append(("Strong first sorts the day: Strong, then Good, then the rest", order == sorted(order, reverse=True) and pp.locator("#list .row").count() > rows))
    pp.reload(); pp.wait_for_selector(".row", timeout=60000); pp.wait_for_timeout(800)
    checks.append(("the profile survives a reload (signed out, in this browser)", pp.locator(".row .fit.strong").count() > 0))
    vis = pp.evaluate("""() => {
      const sc = {fit: "supply_chain", role_type: "Supply chain"}, sw = {fit: "medium", role_type: "Backend"};
      const withTypes = (types) => { state.prefs = {...state.prefs, profile: {types, skills: [], level: "intern"}}; state.rtype = new Set(); return [jvVisible(sc), jvVisible(sw)]; };
      const out = {soft: withTypes(["Backend"]), none: withTypes([]), only: withTypes(["Supply chain"]), both: withTypes(["Backend", "Supply chain"])};
      state.prefs = {...state.prefs, profile: {types: ["Backend"], skills: [], level: "intern"}}; state.rtype = new Set(["Supply chain"]); out.filter = jvVisible(sc);
      return out; }""")
    checks.append(("supply chain is opt-in: hidden unless chosen, and a supply-chain-only profile hides the software rows",
                   vis["soft"] == [False, True] and vis["none"] == [False, True] and vis["only"] == [True, False] and vis["both"] == [True, True] and vis["filter"] is True))
    aerr += perr
    tctx = b.new_context(viewport={"width": 1280, "height": 900}); tctx.add_init_script("localStorage.setItem('jd-arrived', '1')"); tp = tctx.new_page(); terr = []
    tp.on("pageerror", lambda x: terr.append(str(x)))
    tp.goto(BASE + "/"); tp.wait_for_selector(".row", timeout=60000)
    tp.evaluate("(sub) => fetch('/api/auth/test', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({sub, name: sub})})", "tour-ui-" + RUN)
    tp.wait_for_timeout(600); tp.reload(); tp.wait_for_selector(".row", timeout=60000); tp.wait_for_timeout(800)
    checks.append(("the tour starts on the first button", tp.locator(".cm-tip").count() == 1))
    first_text = tp.locator(".cm-tip p").inner_text()
    tp.locator(".cm-tip button:text('Suivant')").click(); tp.wait_for_timeout(150)
    checks.append(("Next moves to the next button", tp.locator(".cm-dot.on").count() == 1 and tp.locator(".cm-tip p").inner_text() != first_text))
    steps = 0
    while tp.locator(".cm-tip button:text('Suivant')").count() and steps < 10:
        tp.locator(".cm-tip button:text('Suivant')").click(); tp.wait_for_timeout(150); steps += 1
    checks.append(("the tour ends on Sign in / Done", tp.locator(".cm-tip button:text('Terminé')").count() == 1))
    pf = {"types": ["Backend"], "skills": ["Java"], "level": "intern"}
    tp.evaluate("(pf) => fetch('/api/marks', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({prefs: {...state.prefs, profile: pf, t: Date.now()}})})", pf)
    tp.wait_for_timeout(300)
    tp.locator(".cm-tip button:text('Terminé')").click(); tp.wait_for_timeout(600)
    checks.append(("the tour is gone and the account was marked onboarded", tp.locator(".cm-block").count() == 0))
    tctx2 = b.new_context(viewport={"width": 1280, "height": 900}); tctx2.add_init_script("localStorage.setItem('jd-arrived', '1')"); tctx2.add_cookies(tctx.cookies())
    tp2 = tctx2.new_page(); terr2 = []; tp2.on("pageerror", lambda x: terr2.append(str(x)))
    tp2.goto(BASE + "/"); tp2.wait_for_selector(".row", timeout=60000); tp2.wait_for_timeout(1200)
    checks.append(("a second device of the same account does not see the tour again", tp2.locator(".cm-block").count() == 0))
    checks.append(("no page errors", not aerr and not berr and not terr and not terr2))
    b.close()
for name, ok in checks:
    print(("ok   " if ok else "FAIL ") + name)
bad = sum(not ok for _, ok in checks)
print("joreva ui test:", "ALL PASSED" if not bad else f"{bad} FAILED")
sys.exit(1 if bad else 0)
