"""Phase 2 checks against a LOCAL Joreva (never the live site): accounts, isolation between users, write protections.
Start the local server first, from the joreva folder:
  npx wrangler@3 d1 migrations apply stage_desk --local
  npx wrangler@3 pages dev public --port 8799      (.dev.vars must hold SESSION_SECRET and ALLOW_TEST_LOGIN=1)
Then: python tests/api_test.py"""
import json
import sys
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8799"  # not localhost: Python tries IPv6 first and each call then waits about 2 s
checks = []


def call(path, method="GET", body=None, cookie=None, origin=BASE):
    h = {"content-type": "application/json"}
    if origin:
        h["origin"] = origin
    if cookie:
        h["cookie"] = cookie
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers=h)
    try:
        r = urllib.request.urlopen(req, timeout=20)
    except urllib.error.HTTPError as e:
        r = e
    raw = r.read().decode() or "{}"
    sc = r.headers.get("set-cookie") or ""
    return r.status, json.loads(raw), sc.split(";")[0] if sc else None


RUN = __import__("time").strftime("%H%M%S")  # fresh accounts every run (the local database keeps old ones); "boss" stays fixed: it is the local admin


def login(sub, name):
    if sub != "boss":
        sub = sub + "-" + RUN
    st, b, c = call("/api/auth/test", "POST", {"sub": sub, "name": name, "email": sub + "@example.com"})
    assert st == 200 and c, (st, b)
    return c, b["user"]["id"]


a, aid = login("alice", "Alice")
b, bid = login("bob", "Bob")
checks.append(("two different users", aid != bid))
checks.append(("me works for A", call("/api/me", cookie=a)[1].get("user", {}).get("name") == "Alice"))
checks.append(("signed out GET is refused", call("/api/marks")[0] == 401))
checks.append(("a forged cookie is refused", call("/api/marks", cookie=a[:-4] + "AAAA")[0] == 401))
checks.append(("a cookie of user A cannot be renamed to user B", call("/api/marks", cookie="jv=" + bid + a[len("jv=") + len(aid):])[0] == 401))
st, _, _ = call("/api/marks", "POST", {"id": "0123456789", "s": "applied", "t": 1000, "company": "Acme"}, cookie=a)
checks.append(("A marks a role", st == 200))
checks.append(("A reads it back", call("/api/marks", cookie=a)[1]["marks"].get("0123456789", {}).get("s") == "applied"))
checks.append(("B does not see A's mark", call("/api/marks", cookie=b)[1]["marks"] == {}))
call("/api/marks", "POST", {"id": "0123456789", "s": "new", "t": 2000}, cookie=b)
checks.append(("B removing the same id does not touch A's mark", "0123456789" in call("/api/marks", cookie=a)[1]["marks"]))
checks.append(("a write from another site is refused", call("/api/marks", "POST", {"id": "0123456789", "s": "skipped", "t": 3000}, cookie=a, origin="https://evil.example")[0] == 403))
checks.append(("a write with no origin is refused", call("/api/marks", "POST", {"id": "0123456789", "s": "skipped", "t": 3000}, cookie=a, origin=None)[0] == 403))
checks.append(("an older click does not overwrite a newer one", call("/api/marks", "POST", {"id": "0123456789", "s": "skipped", "t": 500}, cookie=a)[0] == 200
               and call("/api/marks", cookie=a)[1]["marks"]["0123456789"]["s"] == "applied"))
checks.append(("a bad id is refused", call("/api/marks", "POST", {"id": "../x", "s": "applied", "t": 1}, cookie=a)[0] == 400))
call("/api/marks", "POST", {"prefs": {"hidden": ["Grand Est"], "seen": [], "t": 10}}, cookie=a)
checks.append(("prefs are kept per user", call("/api/marks", cookie=a)[1]["prefs"]["hidden"] == ["Grand Est"] and call("/api/marks", cookie=b)[1]["prefs"] is None))
prof = {"types": ["Backend"], "skills": ["Java"], "level": "intern"}
checks.append(("a profile is saved with the regions", call("/api/marks", "POST", {"prefs": {"hidden": [], "seen": [], "t": 20, "profile": prof}}, cookie=a)[0] == 200
               and call("/api/marks", cookie=a)[1]["prefs"].get("profile") == prof))
checks.append(("a bad profile is refused", call("/api/marks", "POST", {"prefs": {"hidden": [], "t": 30, "profile": {"types": "x", "skills": [], "level": "boss"}}}, cookie=a)[0] == 400))
call("/api/marks", "POST", {"id": "0123456789", "s": "new", "t": 4000}, cookie=a)
checks.append(("A can remove their own mark", "0123456789" not in call("/api/marks", cookie=a)[1]["marks"]))
c, cid = login("carol", "Carol")
call("/api/marks", "POST", {"id": "abcdef0123", "s": "skipped", "t": 5, "title": "Stage Java"}, cookie=c)
req = __import__("urllib.request").request.Request(BASE + "/api/account/export", headers={"cookie": c})
exp = json.loads(__import__("urllib.request").request.urlopen(req, timeout=20).read())
checks.append(("export holds the account, marks and usage log", exp["account"]["name"] == "Carol" and exp["marks"][0]["job_id"] == "abcdef0123" and any(e["name"] == "signup" for e in exp["usage_log"])))
checks.append(("export needs a session", call("/api/account/export")[0] == 401))
checks.append(("delete without the confirmation word is refused", call("/api/account/delete", "POST", {}, cookie=c)[0] == 400))
checks.append(("delete from another site is refused", call("/api/account/delete", "POST", {"confirm": "DELETE"}, cookie=c, origin="https://evil.example")[0] == 403))
st, _, gone = call("/api/account/delete", "POST", {"confirm": "DELETE"}, cookie=c)
checks.append(("delete works and clears the cookie", st == 200 and gone == "jv="))
checks.append(("the deleted account's old cookie can no longer read or write", call("/api/me", cookie=c)[0] == 401 and call("/api/marks", cookie=c)[0] == 401
               and call("/api/marks", "POST", {"id": "abcdef0123", "s": "applied", "t": 9}, cookie=c)[0] == 401))
c2, cid2 = call("/api/auth/test", "POST", {"sub": "carol-" + RUN, "name": "Carol"})[2], None
cid2 = call("/api/me", cookie=c2)[1]["user"]["id"]
checks.append(("signing in again starts a fresh, empty account", cid2 != cid and call("/api/marks", cookie=c2)[1]["marks"] == {}))
checks.append(("other users are untouched by a deletion", call("/api/me", cookie=b)[0] == 200))
checks.append(("the admin figures are refused to a normal user", call("/api/admin/stats", cookie=b)[0] == 403))
boss, _ = login("boss", "Boss")
st, stats, _ = call("/api/admin/stats", cookie=boss)
checks.append(("the owner gets the admin figures", st == 200 and stats["users"] >= 2 and len(stats["days"]) >= 30 and stats["active_today"] >= 1))
codes = [call("/api/err", "POST", {"message": "test error " + RUN, "where": "/test"})[0] for _ in range(65)]  # 65 > 2 windows of 30: a minute boundary cannot hide the limit
checks.append(("page errors are accepted, then rate-limited", codes[0] == 200 and 429 in codes))
checks.append(("errors from another site are refused", call("/api/err", "POST", {"message": "x"}, origin="https://evil.example")[0] == 403))
st, stats, _ = call("/api/admin/stats", cookie=boss)
checks.append(("the admin page lists the error", st == 200 and stats["errors_7"] >= 1 and any(("test error " + RUN) in e["message"] for e in stats["errors_recent"])))
st, _, clear = call("/api/logout", "POST", cookie=a)
checks.append(("logout clears the cookie", st == 200 and clear == "jv="))
checks.append(("a Google sign-in with a fake token is refused", call("/api/auth/google", "POST", {"credential": "a.b.c"})[0] == 401))
for name, ok in checks:
    print(("ok   " if ok else "FAIL ") + name)
bad = sum(not ok for _, ok in checks)
print("joreva api test:", "ALL PASSED" if not bad else f"{bad} FAILED")
sys.exit(1 if bad else 0)
