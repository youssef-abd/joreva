# Joreva

*The job you dream of, without the noise.*

A calm internship and job feed for French students: roles pulled from 116 sources, deduplicated, and shown with each posting's role type and stack already picked out — so there's nothing left to search for.

**Live:** [joreva.pages.dev](https://joreva.pages.dev)

## What it does

- **116 sources, one feed.** LinkedIn, Indeed, Welcome to the Jungle, HelloWork, JobTeaser and 99 company career pages, synced daily.
- **No duplicates.** The same role posted on three boards shows up once.
- **No login to browse.** Sign in with Google only if you want your applied/skip marks to follow you across devices.
- **Region-first.** Pick a region on arrival; the feed opens already filtered.

## Architecture

![Joreva architecture](docs/architecture.png)

Job sources are synced on a schedule, deduplicated and scored, then written to a cleaned feed. Joreva's own D1 database holds accounts, marks and preferences; Pages Functions serve the API and handle Google sign-in; the frontend is public and needs no login just to browse.

The full interactive version (pan, zoom, click a node for details) is in [docs/architecture.html](docs/architecture.html).

## Stack

- **Frontend:** static HTML/CSS/JS, served from `public/`
- **Backend:** Cloudflare Pages Functions, in `functions/`
- **Database:** Cloudflare D1 (`stage_desk`), schema in `migrations/`
- **Auth:** Google Sign-In (OAuth), optional — only needed to persist marks across devices
- **Hosting:** Cloudflare Pages

## Repository scope

This repository holds the public app only. It does not scrape anything itself: it reads a cleaned, whitelisted job feed published to it from a separate private pipeline, which never shares its database or raw postings with Joreva.

## Licence

All rights reserved. The source is published for reference only: no use, copy or redistribution without written permission. See [LICENSE](LICENSE).
