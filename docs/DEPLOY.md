# Deploy

First-time setup is in the [main README](../README.md#set-up-your-own). This page is for running it after that.

## Settings

| Name | Needed | Secret |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | No, browsers see it |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | No, browsers see it |
| `NEARHOME_SECRET` | Yes for the demo's database guard. 32 or more random characters | Yes. Never give it a name that starts with `NEXT_PUBLIC_` |
| `SARVAM_API_KEY` | For cards | Yes. Never give it a name that starts with `NEXT_PUBLIC_` |
| `SARVAM_VOICE_MODEL` | No. Empty means `bulbul:v4-flash` | No |
| `METERED_DOMAIN` | No, but advised for calls. Looks like `yourapp.metered.live` | No |
| `METERED_SECRET_KEY` | No, but advised for calls | Yes. Never give it a name that starts with `NEXT_PUBLIC_` |
| `SARVAM_PHONE_NUMBER` | No. The number for Asha, as `+91` and ten digits. Needs `NEARHOME_SECRET` too | No, pages show it |

New settings go into `.env.example` too, with a line that explains them and no value. On Vercel, a changed setting works only after a new deploy.

To make `NEARHOME_SECRET` on Windows, run `npm run secret`. It copies the secret to the clipboard without printing it, and prints the safe `Gate hash` line. Paste it into Vercel as `NEARHOME_SECRET`, for Production. The database compares the hash in `private.limits.gate_hash` with the sha256 of the server's gate key.

**First the secret, then the hash.** Put `NEARHOME_SECRET` into Vercel and deploy, and only then set `gate_hash` in the database. The other way round, the database already asks for a gate that the live server can't show yet, and the demo soon stops for visitors. The same order holds for a new secret: until the new hash is set, visitors share a small pot, so do both steps right after each other.

`npm run secret` has a second step. After Enter it copies the token for Asha's two tools, made from the same secret, and doesn't print it. A new `NEARHOME_SECRET` makes a new token, so paste both again.

## Asha on the phone

Optional. Each step is safe to stop after. The number shows only after the last one.

1. **Database:** apply `supabase/migrations/20261228120000_ring_asha.sql`.
2. **Secret:** run `npm run secret` on Windows and keep its window open. Paste the secret into Vercel as `NEARHOME_SECRET`, for Production. Deploy, and wait until it is live. If the site has one already, a new one replaces it, because the old one can't be read again.
3. **Hash:** in Supabase's SQL editor, with the printed line in place of the brackets: `update private.limits set gate_hash = '<gate hash>';`
4. **Look:** open the site as a visitor and try your own story once on `/demo/try`. It must still work.
5. **Asha:** press Enter in the window of step 2, which copies her token. Then make her as [Asha on the phone](PHONE-HELPER.md) says.
6. **Number:** add `SARVAM_PHONE_NUMBER` in Vercel and deploy. Only now the number shows on `/demo/call`, and `/setup-check` says "Done" for it. Ring it.

Before step 6 our server refuses Asha's tools, so somebody who rings early hears that the lines are busy. With the number set but step 1 or 3 missing, the number shows and everybody hears the same.

**Money for story cards comes first.** A call notes 3 minutes when it starts, ₹13.81, and is corrected when it ends. "Busy" notes 1 minute, ₹4.61. Calls have a pot of ₹100 a day (`phone_paise_per_day`) and count for the app's day (`app_paise_per_day`) too. All calls together never use more than the app's day less the visitors' pot (`visitor_paise_per_day`) and less `cards_kept_paise_per_day` (₹25). They also leave the last ₹500 of the lasting budget alone (`cards_kept_paise`). With the numbers of a new copy (₹60, ₹20 and ₹25) that is ₹15 a day, enough for one call at a time. For more, raise `app_paise_per_day`. All of these are in `private.limits`, and each site has its own.

## Releases

- A push to `main` goes live. Other branches get their own preview address.
- To go back, use Instant Rollback on Vercel's deployments page.
- The server runs in Mumbai, set in `vercel.json`. Pick the region nearest to your database.
- Story work may run for up to 5 minutes. Your hosting plan must allow that.

## Database changes

Write and test them as [Database](DATABASE.md#changing-the-database) shows. Then, with the Supabase CLI:

```
npx supabase login
npx supabase link --project-ref <your project ref>
npx supabase migration list
npx supabase db push
```

`migration list` must show the older files as applied before you push. Put the database change live before the code that needs it.

## Calls

1. In Supabase, open Realtime, then Settings, and turn off **Allow public access**. Then only private channels work, and the database checks every phone that joins.
2. Make an account at [Metered](https://www.metered.ca), and add its domain and secret key as settings. Then deploy again. `/setup-check` tells if Metered answers. Without a relay, calls work only on networks that let two phones connect directly. Many mobile networks don't.

A new relay password can need up to 2 minutes, so the first call after a quiet time may connect late or not at all. Try it again.

## Accounts made before December 27, 2026

New families need no email and no mail service. They use Supabase's anonymous sign-in. These steps are only for older accounts, which sign in at `/start?have=account` and use `/start/forgot`, `/confirm` and `/password`.

- **Site address:** in Supabase, open Authentication, then URL Configuration. Set **Site URL** to your site, with no `/` at the end. Add the same address followed by `/**` under **Redirect URLs**.
- **Mail service:** under Authentication, then Emails, then SMTP Settings, connect any mail service. Supabase's own mail service only writes to your own team. If the service can track links, turn that off, because it breaks them.
- **Mail texts:** under Authentication, then Emails, paste `supabase/mail/confirm-sign-up.html` into **Confirm sign up** and `supabase/mail/reset-password.html` into **Reset password**. These links work in any browser, and mail scanners can't use them up.
- Links in our mails go to Supabase's **Site URL**. On your own computer they still open that address.
- Supabase needs your own mail service before it lets you change mail text on a free plan.
- Supabase sends one mail a minute to a person, and has an hourly limit that you can raise once your mail service is connected.

## Known warnings

`npm audit` names `speaker`, which comes with `@sarvam/voice-agents-sdk` as an optional package. It plays sound in Node. We load only the package's `browser` part, and only in the visitor's browser when a practice call starts. That part never asks for `speaker`, and neither the browser files nor the server files of a build hold it. `tests/voice-package.test.ts` checks the first half. So keep the version: the practice call depends on it.

## When something is wrong

| You see | Look at |
| --- | --- |
| Anything missing | `/setup-check` |
| "Links aren't switched on yet" | Allow anonymous sign-ins, in Supabase |
| No mail arrives | Mail service in Supabase, then spam |
| Every mail link is "too old" | Link tracking in the mail service must be off. Site URL must have no `/` at the end |
| "Cards will be made once Sarvam is connected" | `SARVAM_API_KEY`, then a new deploy, then "Try the cards again" |
| Calls ring but don't connect | "Relay for calls" in `/setup-check`, then Vercel's logs. Look for `relay_failed` |
| "The call line isn't open" | The newest database change must be applied. Calls must not be switched off for this grandparent |
| "Trying your own story isn't open" on `/demo/try` | `SARVAM_API_KEY`, credit at Sarvam, and the newest database change. In Vercel's logs, look for `visitor_try_not_reserved` or `visitor_try_failed` |
| "Trying a recipe isn't open" on `/demo/recipe` | The same. Look for `visitor_recipe_not_reserved` or `visitor_recipe_failed` |
| "Visitors have used up today's tries" | Nothing is wrong. The pot is `visitor_paise_per_day` in `private.limits` |
| "isn't open right now", "Cards will be made once Sarvam is connected", though the key is set | Sarvam refused the key. Look for `sarvam_key_refused` in Vercel's logs, then make a new key |
| Asha always says that the lines are busy | Look for `phone_start_failed` in Vercel's logs. `42501` is a wrong or missing `gate_hash`, `PGRST202` a database change that isn't applied. Without a line there, either a limit in `private.limits` is reached, or her tool got 401: then the token is old, or `SARVAM_PHONE_NUMBER` isn't set |
| Cards never finish | Vercel's logs. Look for `story_work_failed` |
