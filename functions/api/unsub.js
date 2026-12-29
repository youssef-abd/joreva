// /api/unsub?t=<token>: the unsubscribe link of every alert e-mail. GET shows a page with one button (a mail scanner opening the
// link must not unsubscribe anybody); POST deletes the subscription (also what the mail app's one-click "Unsubscribe" sends).
import { json } from "../../lib/session.js";

const page = (title, body) => new Response(
  `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>` +
  `<body style="font:16px system-ui,sans-serif;max-width:30rem;margin:12vh auto;padding:0 20px;line-height:1.5"><h1 style="font-size:1.3rem">${title}</h1>${body}</body></html>`,
  { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
const okToken = (t) => /^[0-9a-f]{48}$/.test(t || "");

export async function onRequest({ request, env }) {
  const t = new URL(request.url).searchParams.get("t");
  if (request.method === "GET") {
    if (!okToken(t)) return page("Lien invalide", "<p>Ce lien de désabonnement n'est pas valide.</p>");
    return page("Se désabonner ?", `<p>Tu ne recevras plus l'e-mail du lundi de Joreva.</p><form method="post" action="/api/unsub?t=${t}"><button style="font:inherit;padding:10px 18px;cursor:pointer">Me désabonner</button></form>`);
  }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  if (!okToken(t)) return page("Lien invalide", "<p>Ce lien de désabonnement n'est pas valide.</p>");
  await env.DB.prepare("DELETE FROM alerts WHERE token = ?").bind(t).run();
  return page("C'est fait", "<p>Tu es désabonné de l'e-mail du lundi. Tu peux le réactiver à tout moment dans ton compte, sur <a href=\"/\">Joreva</a>.</p>");
}
