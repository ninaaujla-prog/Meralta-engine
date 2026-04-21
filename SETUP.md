# Meralta Development Engine — Setup Guide

## Prerequisites
- Node.js 22+ (`nvm install 22`)
- A Supabase project (free tier works)
- An Anthropic API key
- A Trigger.dev account (free tier works for dev)
- An Exa API key (for web search)
- A Resend account (for email, Phase 2)

---

## Step 1: Install dependencies

```bash
cd meralta-engine
npm install
```

## Step 2: Set up environment variables

```bash
cp .env.local.example .env.local
```

Fill in `.env.local` with your keys:

| Variable | Where to get it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase project → Settings → API (secret) |
| `ANTHROPIC_API_KEY` | console.anthropic.com |
| `EXA_API_KEY` | exa.ai dashboard |
| `RESEND_API_KEY` | resend.com dashboard |
| `TRIGGER_SECRET_KEY` | trigger.dev → project → settings |
| `CRON_SECRET` | Generate any random string for cron auth |

## Step 3: Apply database schema

In your Supabase project → SQL Editor, run the contents of:
```
supabase/migrations/001_initial_schema.sql
```

This creates all tables, RLS policies, triggers, seeds the do-not-regenerate list, standing ideas, and taste profile.

**After running the migration, update the three email addresses in `allowed_emails`** if they differ from the defaults in the SQL file.

## Step 4: Set up Trigger.dev

```bash
npx trigger.dev@latest login
npx trigger.dev@latest init
```

When prompted, select your project and point it at `./src/trigger`.

For local development:
```bash
npx trigger.dev@latest dev
```

For production deployment, push your tasks:
```bash
npx trigger.dev@latest deploy
```

## Step 5: Run locally

```bash
npm run dev
```

Open http://localhost:3000 — you'll be redirected to `/login`. Enter one of the three whitelisted emails to receive a magic link.

## Step 6: Generate the first slate

Once logged in:
1. Click **Generate Slate** → **Manual (20 concepts)**
2. Concepts stream into the board in real time as the Trigger.dev job runs
3. Triage them with the action buttons on each card

## Vercel deployment

```bash
npx vercel deploy
```

Set the same environment variables in Vercel's dashboard. The Monday 9am PT cron (`0 17 * * 1` UTC) is configured in `vercel.json` — it requires the `CRON_SECRET` env var.

## Updating allowed emails

Edit the `allowed_emails` table directly in Supabase Table Editor. The trigger enforces this whitelist on every new sign-up.

---

## Architecture notes

- **Background jobs:** Trigger.dev handles all long-running generation (avoids Vercel's 60s timeout)
- **Realtime:** Supabase Realtime subscriptions push new concepts to all three users without polling
- **Sibling cards:** Concepts generated from the same source share a `sibling_group_id` — the UI groups and indents them
- **Prompt caching:** All Claude API calls use `prompt-caching-2024-07-31` beta — the system prompt (Operating Manual context) is cached across calls, reducing cost ~85%
- **Do-not-regenerate:** Automatically updated when a concept is Killed; pre-seeded with the current active slate
