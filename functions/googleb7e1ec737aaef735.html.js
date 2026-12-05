// Google Search Console ownership file (proves joreva.pages.dev is ours, for the Google sign-in branding review). Served by a Function because
// Pages redirects any static ".html" address to its extensionless form, and Google's file check needs a 200 at the exact address.
export const onRequestGet = () => new Response("google-site-verification: googleb7e1ec737aaef735.html", { headers: { "content-type": "text/html; charset=utf-8" } });
