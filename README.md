# supportsite

My pick-me-up page at https://sup.cycat.dev, in the same black and teal look as cycat.dev.

- A keypad screen with the motorcycle cat. Typing the code opens the page (this only hides it from casual visitors).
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
| Keypad code | `src/unlock.ts` |

## Editing the lists

Adding and removing need the editing key, which is the Worker secret `WRITE_KEY`
(set it in Cloudflare: Workers & Pages > supportsite > Settings > Variables and Secrets).
On the page, type the same key once in the box above the lists; it's saved in that browser.

## Running it locally

```sh
npm install
echo 'WRITE_KEY=anything' > .dev.vars                     # local editing key (git ignores this file)
npx wrangler d1 migrations apply supportsite --local      # local copy of the database
npm run build && npx wrangler dev                         # page + API at http://localhost:8787
```

`npm run dev` shows the page alone, without the lists API.

## Deploying

Deploys as the Cloudflare Worker `supportsite` (see `wrangler.jsonc`). Every push to main redeploys it.
