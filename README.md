# Nearhome

Grandparents start a story in their own language. Kids hear it at bedtime, then call to learn how it ends.

**Live:** https://nearhome-inky.vercel.app. The [sample story](https://nearhome-inky.vercel.app/demo) opens without an account.

Built for the Sarvam Year-End Hackathon, Call Family More track. Work in progress: this page grows with the app.

## Why

Many children cannot speak their grandparents' language well, and calls get short. A story that stops before the ending gives both sides a real reason to talk. The app never tells the ending. Only the grandparent does, on a call.

## How it works

1. A parent makes an account and sends the grandparent a private link.
2. The grandparent taps once, records a story, and stops before the ending. No app, no password.
3. Sarvam turns the recording into picture-book cards with English, and three words to learn.
4. The parent listens first and says yes.
5. The child hears the real voice, and calls to find out what happened.

## Built with

Next.js, Tailwind CSS, Supabase and Sarvam (Saaras for speech, 105B for planning cards, Translate for English).

## Set up your own

You need Node 22 and free accounts on [Supabase](https://supabase.com) and [Vercel](https://vercel.com).

1. **Get the code.** Fork this repository, then run `npm install`.
2. **Make the database.** Make a Supabase project and run the files in `supabase/migrations`, in order.
3. **Turn on private links.** In Supabase, open Authentication, then Sign In / Providers, and turn on **Allow anonymous sign-ins**.
4. **Deploy.** Import the repository in Vercel and add the values from `.env.example`.
5. **Set your address.** In Supabase, open Authentication, then URL Configuration. Set **Site URL** to your site, with no `/` at the end. Add the same address followed by `/**` under **Redirect URLs**.
6. **Connect mail.** Supabase's own mail service only writes to your own team. Connect any mail service under Authentication, then Emails, then SMTP Settings. If the service can track links, turn that off, because it breaks them.
7. **Use our mails.** Under Authentication, then Emails, paste `supabase/mail/confirm-sign-up.html` into **Confirm sign up** and `supabase/mail/reset-password.html` into **Reset password**. These links work in any browser, and mail scanners can't use them up.

Open `/setup-check` on your site to see what is still missing.

To run it on your computer, copy `.env.example` to `.env.local`, fill it in, and run `npm run dev`.

## Check your changes

```
npm run check      # types, style and unit tests
npm run test:db    # database access rules, on a throwaway Postgres
```

## Where things are

```
src/app         pages and routes
src/features    family, record, story, kid: one folder for each part of the app
src/lib         Sarvam and Supabase clients, languages
src/ui          shared buttons, fields and layout
supabase        tables, access rules, their tests, and mails
tests           unit tests
```

## Privacy

- No admin key exists in the app. The database itself decides who can see what, and only family members see a family's stories.
- Private links work once, on one phone, and expire after 7 days.
- A parent hears every story before the child does. Removing a story also removes its recording.
- Recordings go to Sarvam to be turned into text.

## License

MIT
