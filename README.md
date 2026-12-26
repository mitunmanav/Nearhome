# Nearhome

Grandparents start a story in their own language. Kids hear it at bedtime, then call to learn how it ends.

**Live:** https://nearhome.oddlybuilt.in. The [sample family](https://nearhome.oddlybuilt.in/demo) opens without an account.

**Demo video:** https://youtu.be/RDDknfcQDFI

Built for the Sarvam Year-End Hackathon, Call Family More track. See [what is built and what was really tested](docs/STATUS.md).

## Why

Many children cannot speak their grandparents' language well, and calls get short. A story that stops before the ending gives both sides a real reason to talk. The app never tells the ending. Only the grandparent does, on a call.

## How it works

1. A parent makes an account and sends the grandparent a private link.
2. The grandparent taps once, records a story, and stops before the ending. No app, no password.
3. Sarvam turns the recording into story cards with English, and three words to learn.
4. The parent listens first and says yes.
5. The child hears the real voice, and calls to find out what happened. The call runs in the browser, straight between two phones.
6. The child draws the ending. The drawing goes into the family book, next to the grandparent's voice.

**For grown-ups too.** The grandparent can leave their busy son or daughter a short teaser of up to 20 seconds that stops before the best part. The parent hears it, then calls now or picks a time that suits the grandparent. Children never see these. [See the sample](https://nearhome.oddlybuilt.in/demo/grown-ups).

## Built with

Next.js, Tailwind CSS, Supabase and Sarvam. The products in the app:

- **Saaras** turns stories and visitor recordings into text, with a time for each word.
- **105B** plans story cards, three words and recipe cards.
- **Translate** puts the cards and recipes into English.
- **Bulbul** says "And then?" aloud and the sample voice.
- **Prism** checks a story, and **Gemma** describes a drawing.
- **Dictate** says a family's names aloud, and **Document AI** reads handwritten recipes.
- **Voices** copies a visitor's own voice to say their English lines, only after a grown-up agrees.
- **Managed Agents** suggests three questions about a visitor's story.
- **Voice Agents** runs "Practise the call" with a computer helper named Asha, for up to two minutes.

## Settings for the demo's new products

The server reads these five settings. Sign in, add them in Vercel (and in `.env.local` for local runs). Never give any a `NEXT_PUBLIC_` name. When one is missing, its button is hidden and the rest of the app works.

- `SARVAM_AGENTS_KEY`: the key for Voice Agents practice.
- `SARVAM_AGENTS_ORG`: the Voice Agents organization id.
- `SARVAM_AGENTS_WORKSPACE`: the Voice Agents workspace id.
- `SARVAM_AGENTS_APP`: the Voice Agents app id.
- `SARVAM_PLANNER_AGENT`: the Managed Agent id printed by `npm run extras`.

Run `npm run extras` once with your Sarvam key to make the questions agent and the sample story's five English lines. The key is asked for once in the terminal and is never saved or shown.

## Set up your own

You need Node 22 and free accounts on [Supabase](https://supabase.com) and [Vercel](https://vercel.com).

1. **Get the code.** Fork this repository, then run `npm install`.
2. **Make the database.** Make a Supabase project and run the files in `supabase/migrations`, in order.
3. **Turn on private links.** In Supabase, open Authentication, then Sign In / Providers, and turn on **Allow anonymous sign-ins**.
4. **Deploy.** Import the repository in Vercel and add the values from `.env.example`.
5. **Set your address.** In Supabase, open Authentication, then URL Configuration. Set **Site URL** to your site, with no `/` at the end. Add the same address followed by `/**` under **Redirect URLs**.
6. **Connect mail.** Supabase's own mail service only writes to your own team. Connect any mail service under Authentication, then Emails, then SMTP Settings. If the service can track links, turn that off, because it breaks them.
7. **Use our mails.** Under Authentication, then Emails, paste `supabase/mail/confirm-sign-up.html` into **Confirm sign up** and `supabase/mail/reset-password.html` into **Reset password**. These links work in any browser, and mail scanners can't use them up.
8. **Get calls ready.** In Supabase, open Realtime, then Settings, and turn off **Allow public access**. Then make an account at [Metered](https://www.metered.ca) and add `METERED_DOMAIN` and `METERED_SECRET_KEY` in Vercel. Metered is optional, but without it some calls on mobile data can't connect.

Open `/setup-check` on your site to see what is still missing.

To run it on your computer, copy `.env.example` to `.env.local`, fill it in, and run `npm run dev`.

## Docs

- [What is built and what is not](docs/STATUS.md)
- [Plan](docs/PLAN.md)
- [Architecture](docs/ARCHITECTURE.md), [Database](docs/DATABASE.md), [Sarvam](docs/SARVAM.md), [Design](docs/DESIGN.md)
- [Privacy](docs/PRIVACY.md), [Testing](docs/TESTING.md), [Deploy](docs/DEPLOY.md), [Later ideas](docs/LATER.md)
- [How to work on the code](CONTRIBUTING.md)

## Privacy

Only family members can open a family's stories, and a parent hears each story before the child does. Recordings and recipe photos go to Sarvam to be turned into text, and drawings only if a parent agrees. Calls are encrypted and never recorded. [Read more](docs/PRIVACY.md).

## License

MIT
