# Instagram Comment-to-DM Bot

[![Tests](https://github.com/ahmedwalaaa/ig-comment-to-dm/actions/workflows/test.yml/badge.svg)](https://github.com/ahmedwalaaa/ig-comment-to-dm/actions/workflows/test.yml)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)
[![Instagram Graph API](https://img.shields.io/badge/Instagram-Graph%20API-E4405F?logo=instagram&logoColor=white)](https://developers.facebook.com/docs/instagram-platform)
[![Google Sheets](https://img.shields.io/badge/Config-Google%20Sheets-34A853?logo=googlesheets&logoColor=white)](https://sheets.google.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> A free, serverless Instagram automation: someone comments a keyword on your reel, they get your DM instantly, and their replies get answered automatically. All keywords and messages live in a Google Sheet, so you can change them without touching code.

Someone comments **AUDIT** (or any keyword in your Google Sheet) on your reel → they instantly get your DM → when they reply, the bot sends your saved fixed replies.

## Features

- **Keyword-triggered DMs:** private reply to any comment that contains a keyword, with an optional link button
- **Public comment replies:** random pick from a list ("Check your DMs 📩"), so replies don't look robotic
- **Auto-replies in DMs:** keyword rules for follow-up messages, plus an optional default that is never sent twice in a row
- **No-code control panel:** a Google Sheet. Edits go live in about a minute, with no redeploy
- **Understands Arabic typing:** the keyword `سعر` also matches `السعر` and `والسعر`, and `أسعار` matches `اسعار`
- **Per-post targeting:** limit a trigger to specific posts or reels
- **Secure by default:** every webhook is checked with an HMAC-SHA256 signature using a timing-safe comparison. If the app secret is missing on Vercel, events are refused
- **Resilient:** caches the sheet, keeps the last good copy if Google is down, and falls back to `config.js`
- **Zero cost, zero dependencies** beyond `@vercel/functions`. It runs on Vercel's free tier

## How it works

```mermaid
flowchart LR
    A["User comments<br/>AUDIT"] --> W["/api/webhook<br/>(Vercel function)"]
    B[User replies<br/>in DMs] --> W
    W -->|verify HMAC signature| H{Event type}
    S[(Google Sheet<br/>Triggers + Replies)] -. cached 60s .-> H
    H -->|comment| P[Private-reply DM<br/>+ public reply]
    H -->|message| R[Matching fixed reply<br/>or default]
    P --> IG[Instagram Graph API]
    R --> IG
```

```
Comment "AUDIT" →  webhook  →  private-reply DM (link button) + public "Sent! Check your DMs"
They reply      →  webhook  →  matching fixed reply (or default)  →  DM
```

## Tech stack

| Layer | Choice |
|---|---|
| Runtime | Node.js 20+ (ES modules, native `fetch`, `node:crypto`) |
| Hosting | Vercel serverless functions (`waitUntil` for background work) |
| API | Instagram Graph API (Instagram Login) |
| Config | Google Sheets published as CSV, parsed with a small RFC 4180 parser |
| Tests | Built-in `node:test` runner |

## Contents

1. [Make your Google Sheet](#step-1--make-your-google-sheet)
2. [Deploy to Vercel](#step-2--deploy-to-vercel)
3. [Create the Meta app](#step-3--create-the-meta-app)
4. [Add environment variables](#step-4--add-environment-variables-in-vercel)
5. [Test](#step-5--test)
6. [Go live for everyone](#step-6--go-live-for-everyone)

## What you need

- Instagram **Professional** account (Creator or Business)
- A free **Meta developer** account: https://developers.facebook.com
- A free **Vercel** account to host it: https://vercel.com

---

## Step 1 — Make your Google Sheet

You change keywords and messages in this sheet. No code, no GitHub. Changes go live within about 1 minute.

1. Go to https://sheets.google.com and create a blank sheet. Name it `Instagram bot`.
2. **File → Import → Upload** → pick `sheet-template/Triggers.csv` → *Import location*: **Replace current sheet** → **Import data**.
3. Rename that tab (bottom left) to `Triggers`.
4. **File → Import → Upload** → pick `sheet-template/Replies.csv` → *Import location*: **Insert new sheet(s)** → **Import data**. Rename the new tab to `Replies`.
5. **File → Share → Publish to web**:
   - First dropdown: **Triggers**. Second dropdown: **Comma-separated values (.csv)** → **Publish** → copy the link. This is `SHEET_TRIGGERS_CSV_URL`.
   - Change the first dropdown to **Replies** → copy that link too. This is `SHEET_REPLIES_CSV_URL`.
   - Make sure **Automatically republish when changes are made** is ticked (under *Published content and settings*).

> ⚠️ "Publish to web" means anyone with the link can read the sheet. Only put your public messages in it, never passwords or tokens.

### `Triggers` tab — comment keywords

| Column | What to write |
|---|---|
| `active` | `yes` to use the row, `no` to pause it |
| `keywords` | Comment words that trigger the DM, separated by commas: `AUDIT, REVIEW` |
| `dm_text` | The DM they get. New line inside a cell: **Ctrl+Enter** (Mac: **Cmd+Enter**). End with a question so they reply |
| `button_title` | Button text, e.g. `SEO CHECKLIST`. Leave empty for no button |
| `button_url` | Button link. Leave empty for no button |
| `public_replies` | Public answers under the comment, separated by `\|`. One is picked at random: `Check your DMs 📩 \| In your inbox ✨` |
| `media_ids` | Leave empty = works on all posts and reels. Or post IDs separated by commas to limit it |

### `Replies` tab — answers when they DM back

| Column | What to write |
|---|---|
| `active` | `yes` or `no` |
| `keywords` | Words in their message, separated by commas: `price, cost, how much` |
| `reply` | What the bot answers. Over 1,000 bytes (about 500 Arabic letters), it goes out as several DMs |

The first matching row wins, so put specific rows on top.
A row with keyword `DEFAULT` is sent when nothing matches (once in a row, never spammed). Delete that row to stay silent and answer yourself.

## Step 2 — Deploy to Vercel

1. Put this folder in a GitHub repo, then on vercel.com click **Add New → Project** and import it. (Or run `npx vercel` inside the folder.)
2. Your webhook URL will be: `https://YOUR-PROJECT.vercel.app/api/webhook`

Add the env vars in Step 4 later; redeploy after adding them.

## Step 3 — Create the Meta app

1. developers.facebook.com → **My Apps → Create App** → use case **"Manage messaging & content on Instagram"** → type **Business**.
2. In the app, open **Instagram → API setup with Instagram login**.
3. **Generate access tokens**: click *Add account*, log in with your Instagram account. Copy the **token** (`IGAA...`) and your **Instagram user ID**.
4. Under **App settings → Basic** (or the Instagram settings page), copy the **Instagram app secret**.
5. **Configure webhooks**:
   - Callback URL: `https://YOUR-PROJECT.vercel.app/api/webhook`
   - Verify token: the same random string you put in `VERIFY_TOKEN`
   - Click **Verify and save**, then subscribe to the fields **`comments`** and **`messages`**.
6. On your phone: Instagram → Settings → **Messages and story replies → Message controls → Connected tools → turn on "Allow access to messages"**.

Permissions used: `instagram_business_basic`, `instagram_business_manage_messages`, `instagram_business_manage_comments`.

## Step 4 — Add environment variables in Vercel

Project → **Settings → Environment Variables** (see `.env.example`):

| Name | Value |
|---|---|
| `IG_ACCESS_TOKEN` | token from Step 3.3 |
| `IG_USER_ID` | Instagram user ID from Step 3.3 |
| `APP_SECRET` | Instagram app secret from Step 3.4 |
| `VERIFY_TOKEN` | your random string |
| `SHEET_TRIGGERS_CSV_URL` | Triggers link from Step 1.5 |
| `SHEET_REPLIES_CSV_URL` | Replies link from Step 1.5 |

Then **Deployments → Redeploy**.

After this, change keywords and messages only in the Google Sheet. No redeploy needed.

## Step 5 — Test

First, check your setup from your computer. Copy `.env.example` to `.env`, fill in the same values and run:

```bash
npm install
npm run check
```

It tests the access token and the sheet, and tells you what to fix. It sends nothing to anyone.

1. While the app is in **Development** mode, only accounts with a role on the app work. Add a second Instagram account as an **Instagram Tester** (App roles → Roles), accept the invite in that account's Instagram settings.
2. From that test account, comment `AUDIT` on one of your posts.
3. You should get the DM within seconds. Reply with "how much?" to see a fixed reply.
4. Problems? Vercel → your project → **Logs**. "Sheet read failed" means a sheet link is wrong or not published as CSV.

## Step 6 — Go live for everyone

In development mode, the bot only works for testers. To answer the public:

1. Switch the app to **Live** (requires a privacy policy URL).
2. Submit **App Review** for `instagram_business_manage_messages` and `instagram_business_manage_comments` (Advanced Access). Meta asks for a short screen recording of the flow working. Approval usually takes a few days.

## Rules Instagram enforces

- Private reply must be sent within **7 days** of the comment (the bot does it instantly).
- Only **one** DM per comment until the person replies.
- After they reply, you can message for **24 hours** from their last message.
- Comments by you and replies inside comment threads are ignored, so the bot never loops on itself.

## Token expiry

Instagram user tokens last **60 days**. Refresh before then:

```
https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=YOUR_TOKEN
```

Paste the new token into `IG_ACCESS_TOKEN` and redeploy.

## Costs

Everything is free. Note: Vercel's free Hobby plan is meant for non-commercial use.

- Vercel Hobby: free.
- Instagram API: free.
- Google Sheets: free.

## Running the tests

```bash
npm install
npm test
```

The tests cover the webhook (signatures, comments, DMs), the CSV parser and the keyword matching. Instagram is simulated, so they need no network or account. GitHub runs them on Node.js 20, 22 and 24 after every push.

## Project structure

```
ig-comment-to-dm/
├── api/
│   └── webhook.js        # receives Instagram events, verifies signatures, routes comments and DMs
├── lib/
│   ├── check.js          # looks for setup mistakes (npm run check)
│   ├── instagram.js      # Instagram Graph API calls
│   ├── match.js          # whole-word keyword matching (works with Arabic and emoji too)
│   ├── seen.js           # skips events Instagram delivers twice
│   └── sheet.js          # reads the Google Sheet (re-checks it at most once a minute)
├── scripts/check.js      # prints the result of the setup check
├── sheet-template/       # the two tabs to import into Google Sheets
├── test/                 # node:test unit tests
├── config.js             # backup settings, used only if no sheet is set up
└── .env.example          # every environment variable, documented
```

## License

[MIT](LICENSE)
