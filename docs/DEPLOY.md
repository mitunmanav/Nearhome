# Deploy

First-time setup is in the [main README](../README.md#set-up-your-own). This page is for running it after that.

## Settings

| Name | Needed | Secret |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | No, browsers see it |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | No, browsers see it |
| `SARVAM_API_KEY` | For cards | Yes. Never give it a name that starts with `NEXT_PUBLIC_` |
| `SARVAM_VOICE_MODEL` | No. Empty means `bulbul:v4-flash` | No |

New settings go into `.env.example` too, with a line that explains them and no value. On Vercel, a changed setting works only after a new deploy.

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

## Mail

- Links in our mails go to Supabase's **Site URL**. On your own computer they still open that address.
- Supabase needs your own mail service before it lets you change mail text on a free plan.
- Supabase sends one mail a minute to a person, and has an hourly limit that you can raise once your mail service is connected.

## When something is wrong

| You see | Look at |
| --- | --- |
| Anything missing | `/setup-check` |
| "Links aren't switched on yet" | Allow anonymous sign-ins, in Supabase |
| No mail arrives | Mail service in Supabase, then spam |
| Every mail link is "too old" | Link tracking in the mail service must be off. Site URL must have no `/` at the end |
| "Cards will be made once Sarvam is connected" | `SARVAM_API_KEY`, then a new deploy, then "Try the cards again" |
| Cards never finish | Vercel's logs. Look for `story_work_failed` |
