# Public AI Gift Reminder

Self-hosted gift reminders for the people you love. Add your recipients,
their birthdays / anniversaries / a weekly "just because" nudge, and the app
emails you AI-generated gift ideas **7, 3, and 1 day before** each occasion.

- **Next.js 14** App Router, deployable to **Vercel free-tier** in ~90 seconds.
- **Vercel Cron** triggers a daily route handler — no external scheduler.
- **libSQL** for storage: a local SQLite file in dev, [Turso](https://turso.tech)
  in prod. One env var swap, same driver.
- **Resend** for email (free tier: 3,000/month, no SMS account needed).
- **OpenAI-compatible** LLM client — point it at OpenAI, DeepSeek, Groq,
  Together, anything that speaks the chat completions protocol.

> Privacy: your recipients, dates, interests, and gift history live in **your**
> database. The app sends them to your chosen LLM provider only when it asks
> for ideas, and to Resend only inside the reminder emails it mails to you.

## Quickstart

### 1. Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Falexwagman3%2Fpublic-ai-gift-reminder)

Or locally:

```bash
git clone https://github.com/alexwagman3/public-ai-gift-reminder
cd public-ai-gift-reminder
cp .env.example .env.local
npm install
npm run seed    # optional placeholder data
npm run dev
```

### 2. Wire up the three services

All three have free tiers and take a couple of minutes each.

**Resend (email)** — https://resend.com
1. Sign up, create an API key, paste it as `RESEND_API_KEY`.
2. For zero-setup, send from `onboarding@resend.dev` (works immediately).
   Or [verify a domain](https://resend.com/docs/dashboard/domains/introduction)
   for prettier `From` addresses.
3. Set `RESEND_FROM` to e.g. `"Gift Reminder <onboarding@resend.dev>"`.

**LLM provider** — pick one
- **OpenAI**: key at https://platform.openai.com → `LLM_API_KEY`, leave
  `LLM_BASE_URL` at default, `LLM_MODEL=gpt-4o-mini` is cheap and fine.
- **DeepSeek**: key at https://platform.deepseek.com →
  `LLM_BASE_URL=https://api.deepseek.com`, `LLM_MODEL=deepseek-chat`.
- Anything else OpenAI-compatible works the same way.

**Turso (prod database)** — https://turso.tech (optional, only for deploy)
1. `turso db create gift-reminder` and `turso db tokens create gift-reminder`.
2. Set `DATABASE_URL=libsql://<your-db>.turso.io` and
   `DATABASE_AUTH_TOKEN=<token>`.
3. For dev, leave `DATABASE_URL=file:./gifts.db` and you get a local SQLite file.

### 3. Cron

`vercel.json` registers a single daily cron:

```json
{
  "crons": [
    { "path": "/api/cron/check-reminders", "schedule": "0 13 * * *" }
  ]
}
```

`0 13 * * *` is **13:00 UTC**, which is 8am Eastern in the winter / 9am in
summer. Change the hour to match your timezone — see
[crontab.guru](https://crontab.guru). Vercel's Hobby plan supports one daily
cron, which is exactly what we need.

In production, set `CRON_SECRET` in Vercel project settings. Vercel sends it
in the `Authorization` header; the route rejects everything else. In local
dev, leave it blank so you can hit the endpoint with `curl localhost:3000/api/cron/check-reminders`.

## How it works

```
app/
├── page.tsx                                # recipient manager UI
├── manager.tsx                             # client component
└── api/
    ├── cron/check-reminders/route.ts       # daily: find dates, email ideas
    ├── recipients/route.ts                 # list / create
    ├── recipients/[id]/route.ts            # get / patch / delete
    ├── recipients/[id]/occasions/         # add / remove dates
    ├── recipients/[id]/gifts/             # history + "mark as gifted"
    └── suggest/route.ts                    # POST { recipientId } → 5 ideas

src/
├── db.ts          # libSQL adapter (file:// or libsql://)
├── lead-time.ts   # next-occurrence math + 7/3/1-day logic
├── notifier.ts    # Resend email
└── suggester.ts   # LLM call → 5 ideas with "why this fits"
```

Each day at the cron hour:
1. List every occasion.
2. For birthdays / anniversaries, compute days until the next occurrence.
   If it equals 7, 3, or 1, fire.
3. For "just because" weekly nudges, fire on the chosen weekday.
4. Skip occasions already notified today (idempotent — safe to retry).
5. Pull recent gift history (so the LLM doesn't re-suggest last year's idea),
   call the LLM for 5 fresh ideas, email them, and store them.
6. "Mark as gifted" in the UI keeps an idea from re-appearing next year.

## License

MIT — see [LICENSE](./LICENSE).
