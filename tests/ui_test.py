"""Phase 2 browser check against the LOCAL Joreva (see tests/api_test.py for how to start it): sign in two test users,
mark a role as A, check it survives a reload and a second device, and that B never sees it. Run: python tests/ui_test.py"""
import sys
from playwright.sync_api import sync_playwright

BASE = "http://localhost:8799"
checks = []


RUN = __import__("time").strftime("%H%M%S")  # fresh test accounts every run (the local database keeps the old ones)


def session(b, sub):
    sub = sub + "-" + RUN
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda x: errs.append(str(x)))
    pg.goto(BASE + "/"); pg.wait_for_selector(".row", timeout=60000)
    pg.evaluate("(sub) => fetch('/api/auth/test', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({sub, name: sub})})", sub)
    pg.reload(); pg.wait_for_selector(".row", timeout=60000); pg.wait_for_timeout(1500)
    return ctx, pg, errs


with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True)
    actx, a, aerr = session(b, "alice-ui")
    checks.append(("A sees Account after signing in", a.locator("#signin").text_content() == "Account"))
    first = a.locator(".row").first; rid = first.get_attribute("data-id")
    first.hover(); first.locator("button:text('Applied')").click(); a.wait_for_timeout(1500)
    checks.append(("the undo toast appears", "Applied" in (a.locator("#tmsg").text_content() or "")))
    a.reload(); a.wait_for_selector(".row", timeout=60000); a.wait_for_timeout(1500)
    checks.append(("after a reload the role is still applied", a.locator(f'.row[data-id="{rid}"]').count() == 0 or int(a.locator('[data-tab="applied"] .n').text_content() or 0) >= 1))
    a2 = actx.browser.new_context(viewport={"width": 390, "height": 844})
    a2.add_cookies(actx.cookies()); p2 = a2.new_page(); p2.goto(BASE + "/"); p2.wait_for_selector(".row", timeout=60000); p2.wait_for_timeout(1500)
    checks.append(("a second device of A sees the mark", int(p2.locator('[data-tab="applied"] .n').text_content() or 0) >= 1))
    bctx, bp, berr = session(b, "bob-ui")
    checks.append(("B sees nothing of A's", bp.locator('[data-tab="applied"] .n').text_content() == "0"))
    bp.locator("#signin").click(); bp.wait_for_timeout(300); bp.locator("#accdel summary").click(); bp.fill("#accconfirm", "DELETE")
    bp.locator("#accdelete").click(); bp.wait_for_timeout(1500)
    checks.append(("B deletes the account from the Account dialog", bp.locator("#signin").text_content() == "Sign in" and "deleted" in (bp.locator("#tmsg").text_content() or "")))
    a.locator("#signin").click(); a.wait_for_timeout(300); a.locator("#accout").click(); a.wait_for_timeout(1000)
    checks.append(("sign out clears the marks on this browser", a.locator('[data-tab="applied"] .n').text_content() == "0" and a.locator("#signin").text_content() == "Sign in"))
    checks.append(("no page errors", not aerr and not berr))
    b.close()
for name, ok in checks:
    print(("ok   " if ok else "FAIL ") + name)
bad = sum(not ok for _, ok in checks)
print("joreva ui test:", "ALL PASSED" if not bad else f"{bad} FAILED")
sys.exit(1 if bad else 0)
