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
| `SARVAM_PHONE_APP`, `SARVAM_PHONE_VERSION`, `SARVAM_PHONE_CONNECTION` | No. For the phone helper | No, but only the server reads them |
| `SARVAM_PHONE_NUMBER` | No. For the phone helper, as `+91` and ten digits | No, pages show it |
| `SARVAM_PHONE_CONNECT`, `SARVAM_PHONE_CONNECT_OUT` | No. Only the value `on` turns connecting on, see [The phone helper](PHONE-HELPER.md#connecting-a-grandparent-and-the-family) | No |

New settings go into `.env.example` too, with a line that explains them and no value. On Vercel, a changed setting works only after a new deploy.

To make `NEARHOME_SECRET` on Windows, run `npm run secret`. It copies the secret to the clipboard without printing it, and prints the safe `Gate hash` line. Paste it into Vercel as `NEARHOME_SECRET`, for Production. The database compares the hash in `private.limits.gate_hash` with the sha256 of the server's gate key.

`npm run secret` has a second step. After Enter it copies the token of the phone helper's three tools, made from the same secret, and doesn't print it. A new `NEARHOME_SECRET` makes a new token, so paste both again.

## The phone helper

Optional. In this order:

1. Apply `supabase/migrations/20261228090000_phone.sql`. Until then the helper says that all lines are busy.
2. Set `NEARHOME_SECRET` and its `gate_hash`, as above. The routes and the database refuse everybody without them.
3. Make the agent as [The phone helper](PHONE-HELPER.md) says, with the token from `npm run secret`.
4. Add the four `SARVAM_PHONE` settings, and `SARVAM_AGENTS_KEY`, `SARVAM_AGENTS_ORG` and `SARVAM_AGENTS_WORKSPACE` if they aren't there. Then deploy again. The number shows only now.

**Leave the two connect settings empty for now.** The part in which a phone says its first yes to Asha isn't built yet, so nobody could be connected, and the family page would ask for a step that doesn't work.

**Money for story cards comes first.** A call counts for the day of the whole app (`app_paise_per_day`) as well as for its own pot (`phone_paise_per_day`, ₹100). All calls together never use more than the app's day less the visitors' pot (`visitor_paise_per_day`) and less `cards_kept_paise_per_day` (₹25). They also leave the last ₹500 of the lasting budget alone (`cards_kept_paise`). With the numbers of a new copy (₹60, ₹20 and ₹25) that is ₹15 a day, enough for one call at a time. Connecting needs ₹35.05 free, so raise `app_paise_per_day` first. All of these are in `private.limits`, and each site has its own.

 Three minutes are noted when a call starts, ₹13.81, and corrected when it ends. To take the number off the site, empty `SARVAM_PHONE_NUMBER` and deploy. The number itself still rings until it is switched off at Sarvam.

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
| Asha always says that the lines are busy | Look for `phone_start_failed` in Vercel's logs. `42501` is a wrong or missing gate, `PGRST202` a database change that isn't applied. Without a line there, a limit in `private.limits` is reached |
| Nobody is ever connected | In this order: the setting, the family's page with every yes on it, 9:00 to 20:00 in India, 2 connected calls a day for a family (`connected_calls_per_family_per_day`), the money above |
| Asha says nothing about the story, and Sarvam shows 401 for her tools | The token of the tools is old. Run through `npm run secret` again, or paste the right one |
| Cards never finish | Vercel's logs. Look for `story_work_failed` |
