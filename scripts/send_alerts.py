"""Sends Joreva's weekly e-mail. Run by .github/workflows/alerts.yml every Monday (or by hand).
Asks Joreva who has something new (/api/alerts/due), mails each of them through the Gmail contact box, then reports who was mailed
(/api/alerts/sent) so next week starts from now.

This repository is public and its run logs are public too: the script NEVER prints an e-mail address or a name, only counts.

Environment: ALERT_TOKEN, GMAIL_USER, GMAIL_APP_PASSWORD (all repo secrets); optional JOREVA_URL, ALERT_ONLY (test mode: mail only
this one address) or ALERT_ALL=1 (mail everyone; one of the two is required), DRY_RUN=1 (build everything, send nothing, report nothing)."""
import html
import json
import os
import smtplib
import sys
import time
import urllib.request
from email.message import EmailMessage
from email.utils import formataddr

BASE = os.environ.get("JOREVA_URL", "https://joreva.pages.dev").rstrip("/")
DAILY_CAP = 400  # Gmail allows about 500 a day from one box; stay under it


def api(path, token, body=None):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"authorization": "Bearer " + token, "content-type": "application/json", "user-agent": "joreva-alerts"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())


def subject(n, total):
    return "1 nouveau stage pour toi sur Joreva" if total == 1 else f"{total} nouveaux stages pour toi sur Joreva"


def build(sub, sender):
    """-> EmailMessage for one subscriber (sub = one item of /api/alerts/due)."""
    first = (sub.get("name") or "").split(" ")[0]
    unsub = f"{BASE}/api/unsub?t={sub['token']}"
    rows, lines = [], []
    for r in sub["roles"]:
        link = f"{BASE}/?role={r['id']}"
        tags = " · ".join(x for x in [r.get("fit"), r.get("place")] if x)
        lines.append(f"- {r['title']} ({r['company']}){' - ' + tags if tags else ''}\n  {link}")
        badge = f'<span style="background:#e8f3ec;color:#1c5a3a;border-radius:4px;padding:1px 6px;font-size:12px;margin-right:6px">{html.escape(r["fit"])}</span>' if r.get("fit") else ""
        rows.append(f'<tr><td style="padding:10px 0;border-top:1px solid #e5e5e5"><a href="{html.escape(link)}" style="color:#111;font-weight:600;text-decoration:none">{html.escape(r["title"])}</a><br>'
                    f'<span style="color:#555;font-size:14px">{badge}{html.escape(r["company"])}{" · " + html.escape(r["place"]) if r.get("place") else ""}</span></td></tr>')
    more = sub["total"] - len(sub["roles"])
    intro = f"Salut {first}," if first else "Salut,"
    tail = f"Et {more} autre{'s' if more > 1 else ''} sur Joreva." if more > 0 else ""
    text = f"{intro}\n\nVoici ce qui est arrivé depuis ton dernier e-mail, dans tes régions :\n\n" + "\n".join(lines) + (f"\n\n{tail}" if tail else "") + \
           f"\n\nOuvrir Joreva : {BASE}\n\nTu reçois ce mail parce que tu l'as activé dans ton compte. Se désabonner : {unsub}\n"
    page = (f'<div style="font:16px/1.5 system-ui,Segoe UI,sans-serif;max-width:560px;margin:0 auto;color:#111"><p>{html.escape(intro)}</p>'
            f'<p>Voici ce qui est arrivé depuis ton dernier e-mail, dans tes régions :</p><table style="width:100%;border-collapse:collapse">{"".join(rows)}</table>'
            + (f'<p style="color:#555">{html.escape(tail)}</p>' if tail else "") +
            f'<p><a href="{BASE}" style="display:inline-block;background:#111;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Ouvrir Joreva</a></p>'
            f'<p style="color:#777;font-size:13px">Tu reçois ce mail parce que tu l\'as activé dans ton compte. <a href="{html.escape(unsub)}" style="color:#777">Se désabonner</a></p></div>')
    m = EmailMessage()
    m["Subject"] = subject(len(sub["roles"]), sub["total"])
    m["From"] = formataddr(("Joreva", sender))
    m["To"] = sub["email"]
    m["List-Unsubscribe"] = f"<{unsub}>"
    m["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
    m.set_content(text)
    m.add_alternative(page, subtype="html")
    return m


def main():
    token = os.environ.get("ALERT_TOKEN", "")
    user, pw = os.environ.get("GMAIL_USER", ""), os.environ.get("GMAIL_APP_PASSWORD", "")
    only = (os.environ.get("ALERT_ONLY") or "").strip().lower()
    everyone = os.environ.get("ALERT_ALL") == "1"
    dry = os.environ.get("DRY_RUN") == "1"
    if not token or (not dry and not (user and pw)):
        print("missing secrets (ALERT_TOKEN, GMAIL_USER, GMAIL_APP_PASSWORD)"); return 1
    if not only and not everyone and not dry:  # safe by default: sending to the public needs an explicit switch
        print("refused: set ALERT_ONLY (test mode) or ALERT_ALL=1 (everyone)"); return 1
    due = api("/api/alerts/due", token)
    if due.get("stale"):
        print("feed is older than 3 days: nothing sent"); return 0
    subs = due.get("subscribers", [])
    if only:
        subs = [s for s in subs if s["email"].lower() == only]
        print("test mode: only the owner can be mailed")
    print(f"{len(subs)} subscriber(s) with something new")
    subs = subs[:DAILY_CAP]
    if dry:
        for s in subs: build(s, user or "joreva.app@gmail.com")  # builds every mail: catches template errors
        print("dry run: built, nothing sent"); return 0
    sent, failed = [], 0
    if subs:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=60) as smtp:
            smtp.login(user, pw)
            for s in subs:
                try:
                    smtp.send_message(build(s, user)); sent.append(s["uid"])
                except Exception as e:  # one bad address must not stop the others
                    failed += 1; print("one mail failed:", type(e).__name__)
                time.sleep(1)
    if sent:
        api("/api/alerts/sent", token, {"uids": sent})
    print(f"sent {len(sent)}, failed {failed}")
    return 1 if failed and not sent else 0


if __name__ == "__main__":
    sys.exit(main())
