# supportsite

My pick-me-up page at https://sup.cycat.dev, in the same black and teal look as cycat.dev.

## What's on the page

- **Sign-in screen:** the motorcycle cat and a "Sign in with Google" button. Only one Google account may sign in: the Worker
  hashes the email Google returns and compares it with `ALLOWED_EMAIL_SHA256` in `wrangler.jsonc` (Google's Testing mode
  does not block plain email sign-ins, so this check is what keeps strangers out). The server then gives the browser a
  session cookie for 30 days.
- **Headline:** a note to myself at the top. Click it to edit; Enter or clicking away saves, Escape cancels.
- **Something to do:** a random suggestion (watch an anime, watch a TV show, watch a movie or read a manga) picked from my lists,
  with buttons under it that jump to the Anime, TV, Movies, Manga and Books lists.
- **Today on your calendar:** today's Google Calendar events in 24-hour time, a + that opens "Add to calendar",
  and a Tomorrow button.
- **To-do cards:** sideways rows of cards for Daily to do, Weekly to do and To do. Click a card once for a red X
  (Undo at its top right), twice to check it off. Each row's + adds to that list.
- **Navigation:** Shopping list and Notes, then Anime, TV, Movies, Manga and Books. The right quarter of each list
  button is a + that opens a small pop-up to add a title straight to that list (on phones the + sits under
  its button, full width).
- **The middle:** a cat with dumbbells (it and its line link to https://fitness.cycat.dev), events to look forward to with a countdown, and a "you can always..." list.
- **Lower down:** Shopping list, Notes (saves itself a second after you stop typing), Tomorrow on your calendar,
  then the lists with live search (Anime, TV, Movies, Manga, Books), To do, Daily to do (unchecks at midnight
  Los Angeles time) and Weekly to do (unchecks at midnight going into Monday).

## Where things live

| What | Where |
| --- | --- |
| The page (React) | `src/` (`Home.tsx` is the page top to bottom) |
| API | `worker/index.ts` (Cloudflare Worker, `/api/*`; the route list is at the top of the file) |
| Sign-in and session cookie | `worker/google.ts` and `worker/guard.ts` |
| Database tables and starting entries | `migrations/` (Cloudflare D1 database `supportsite`) |
| Events and countdowns | `src/events.ts` |
| "You can always..." list | `src/reminders.ts` (add `art` for pixel art later) |

## Database

One D1 database, `supportsite`. Its tables:

| Table | What it holds |
| --- | --- |
| `items` | The Anime, TV, Movies, Manga and Books lists (`list`, `title`; a title can't be on one list twice) |
| `todos` | To do and the shopping list (`list` is `todo` or `shopping`); checking one off deletes it |
| `recurring` | Daily and weekly to-dos (`period`); `checked_on` is the day, or that week's Monday, it was checked |
| `notes` | The notes text (one row) |
| `headline` | The note at the top (one row) |
| `sessions` | Signed-in browsers: a SHA-256 hash of each session cookie and when it runs out |
| `oauth_states` | One-time codes for a Google sign-in in progress (`purpose` is `login` or `calendar`) |
| `google_tokens` | The calendar's refresh token, encrypted, and the scope Google granted (one row) |

### Changing the live database

The live database's changes were applied by hand, one SQL file at a time, so it has **no record** of which
migrations ran. Don't run `wrangler d1 migrations apply supportsite --remote`: it would rerun every migration
from 0001, signing everyone out and bringing back dropped tables. For a new migration, run just that file,
before pushing code that needs it:

```sh
npx wrangler d1 execute supportsite --remote --file migrations/00NN_name.sql
```

## Editing

Only the allowed Google account can sign in, and once signed in it can add, remove and edit. Write requests must also come from the site's own page
(the Worker checks the `Origin` header), so no other site can make a signed-in browser change anything.

## Secrets

Set in Cloudflare: Workers & Pages > supportsite > Settings > Variables and Secrets.

| Secret | What it's for |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Sign in with Google and the calendar |
| `WRITE_KEY` | Nobody types it anymore; it's only the base of the key that encrypts the calendar's refresh token. Changing or deleting it disconnects the calendar. |

## Allowed account

`ALLOWED_EMAIL_SHA256` in `wrangler.jsonc` is the SHA-256 of the one allowed email, in lower case. It's a plain
var, not a secret. To allow a different account, replace it with the output of
`printf '%s' 'someone@gmail.com' | sha256sum` and push. If it's missing, nobody can sign in.

## Google sign-in and Calendar

Both use one Web application OAuth client with the redirect URI `https://sup.cycat.dev/api/google/callback`.
Signing in to the site asks only for `openid email`. "Connect Google Calendar" is a separate sign-in that asks for
`calendar.events` (read and add events, nothing else). While the Google Cloud app is in Testing, Google ends the
calendar connection every 7 days; press Reconnect under the calendar when that happens.

## Running it locally

```sh
npm install
printf 'WRITE_KEY=anything\n' > .dev.vars                # local secrets (git ignores this file)
npx wrangler d1 migrations apply supportsite --local      # local copy of the database
npm run build && npx wrangler dev                         # page + API at http://localhost:8787
```

Google can't send a sign-in back to localhost (the redirect address is the live site), so a local copy stays
on the sign-in screen. To get in, add a session to the local database and set its cookie in the browser:

```sh
TOKEN=$(openssl rand -hex 32)
HASH=$(printf %s "$TOKEN" | sha256sum | cut -d' ' -f1)
npx wrangler d1 execute supportsite --local \
  --command "INSERT INTO sessions VALUES ('$HASH', $(( ($(date +%s) + 86400) * 1000 )))"
echo "sup_session=$TOKEN"   # set this cookie for localhost, path /api, in the browser's dev tools
```

`npm run dev` shows the page alone, without the API.

## Deploying

Deploys as the Cloudflare Worker `supportsite` (see `wrangler.jsonc`). Every push to main redeploys it.
Database changes aren't part of the deploy; see "Changing the live database".
