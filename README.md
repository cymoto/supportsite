# supportsite

My pick-me-up page at https://sup.cycat.dev, in the same black and teal look as cycat.dev.

- A sign-in screen with the motorcycle cat and a "Sign in with Google" button. Google lets only the Google Cloud app's test users finish signing in (the app stays in Testing). The server then gives the browser a session cookie for 30 days; every list and to-do route needs that cookie.
- A random suggestion at the top (watch an anime, watch a movie or read a manga) picked from my lists.
- A cat sitting next to dumbbells, events to look forward to with a countdown, and a "you can always..." list.
- My anime, movie, manga and book lists at the bottom, with live search, an Add box per list and a Remove button per item.

## Where things live

| What | Where |
| --- | --- |
| The page (React) | `src/` |
| Lists database API | `worker/index.ts` (Cloudflare Worker, `/api/*`) |
| Database tables and starting entries | `migrations/` (Cloudflare D1 database `supportsite`) |
| Events and countdowns | `src/events.ts` |
| "You can always..." list | `src/reminders.ts` (add `art` for pixel art later) |
| Sign-in | `worker/google.ts` (login and calendar share the redirect `https://sup.cycat.dev/api/google/callback`); session cookie in `worker/guard.ts` |

## Editing the lists

Adding and removing need the editing key, which is the Worker secret `WRITE_KEY`
(set it in Cloudflare: Workers & Pages > supportsite > Settings > Variables and Secrets).
On the page, type the same key once in the box above the lists; it's saved in that browser.

## Running it locally

```sh
npm install
printf 'WRITE_KEY=anything\n' > .dev.vars  # local secrets (git ignores this file)
npx wrangler d1 migrations apply supportsite --local      # local copy of the database
npm run build && npx wrangler dev                         # page + API at http://localhost:8787
```

`npm run dev` shows the page alone, without the lists API.

## Deploying

Deploys as the Cloudflare Worker `supportsite` (see `wrangler.jsonc`). Every push to main redeploys it.

## Guessing protection

Wrong editing keys are counted per address (table `failed_tries`).
After 5 wrong tries the address is locked out for 15 minutes; each wrong try after that
doubles the lockout, up to a day. A right try clears the count, and a quiet day forgets it.

## Google Calendar

The "Today on your calendar" row under the suggestion uses a separate Google sign-in (scope `calendar.events` only).
It needs Worker secrets `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from a Web application OAuth client
with the redirect URI `https://sup.cycat.dev/api/google/callback`. The refresh token is stored in D1
(table `google_tokens`), encrypted with an AES key derived from `WRITE_KEY`; changing `WRITE_KEY`
means connecting again. The code is in `worker/google.ts`.
