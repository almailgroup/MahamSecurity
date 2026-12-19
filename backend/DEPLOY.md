# Hosting the Maham backend on Render

This guide moves the Maham server (the backend in this folder) onto a Render account that your
company owns. After that, every server change on GitHub goes live by itself once GitHub's checks
pass, and you no longer need anyone else's server to deploy fixes.

It's done in two parts:

1. **Set up and test** (steps 1–4). The new server runs next to the old one, on a copy of the
   database. Nothing changes for guards, companies or the apps.
2. **Switch over** (step 5). The live address `maham.solutions` moves to the new server. This part
   needs your developer, and a quiet hour.

## What it costs

From Render's pricing page on 19 December 2026:

| What | Render plan | Price |
| --- | --- | --- |
| `maham-api`: the server | 1 CPU, 2 GB memory | $25 a month |
| `maham-sessions`: Redis for sign-in sessions, kept on disk | Key Value, 256 MB | $10 a month |
| Your Render workspace | Hobby: one person, 5 GB traffic. Pro: a team, 25 GB traffic | $0 or $25 a month |

For a business, take **Pro**, so more than one person can manage it. That's **about $60 a month**
on Render. The database (MongoDB Atlas) is billed separately by MongoDB.

Everything runs in **Frankfurt**, the closest Render region to the database (Paris) and the file
storage (London). Render has no region in the Middle East.

## Before you start

You need:

- **A Render account.** Sign up at render.com with the GitHub account that can see
  `almailgroup/MahamSecurity`, and allow Render to read that repository.
- **The server settings** from your developer: the backend's `.env` file (handover point 13). It
  holds the database link, the encryption keys and the email, SMS and AWS keys.
- **The Firebase key file**, `firebaseToken.json`, from your developer or from the Firebase
  console (Project settings → Service accounts → Generate new private key).
- **A database to test with.** Use a copy of `maham-live` (the export from handover point 1),
  restored into a MongoDB Atlas project your company owns, on a paid tier with backups. Testing
  on a copy means nothing you do in the test can change live data.

Keep the settings and key files in your password manager. Paste them only into Render's own
screens, never into email, WhatsApp or a chat.

## Step 1: Create the server and its Redis

1. In Render, choose **New → Blueprint**.
2. Pick the `almailgroup/MahamSecurity` repository. Leave **Blueprint Path** as `render.yaml`.
3. Name it `Maham` and press **Apply**.

Render creates two things from [`render.yaml`](../render.yaml):

- **maham-api**: the server, built from [`backend/Dockerfile`](Dockerfile). The build takes about
  5–10 minutes the first time.
- **maham-sessions**: its Redis. Only your own Render services can reach it, not the internet.

**The first start of maham-api stops** with a log line like
`❌ Invalid environment variables. Missing or invalid: DATABASE_URL, …`. That's expected: its
settings aren't in yet. The line lists names only, never values.

## Step 2: Add the settings

1. Open **maham-api → Environment**.
2. Under Environment Variables, open the **Add variable** menu and choose **Import from .env**.
   Paste the whole backend `.env` file from your developer, then add them.
3. Then change these:
   - **`DATABASE_URL`**: change it to the link of your **test copy**, not the live database.
   - **`PORT`**, **`REDIS_HOST`** and **`REDIS_PORT`**: delete them if the file had them. Render
     sets the port, and `REDIS_URL` (already there) points to maham-sessions.
   - **`NODE_ENV`**: must be `production`.
   - **`RUN_SCHEDULED_JOBS`**: must stay `false` for now. See the warning below.
4. Under **Secret Files**, choose **Add file**. Name it `firebaseToken.json` and paste the
   contents of the Firebase key file.
5. Choose **Save, rebuild, and deploy**.
6. **Let Render reach the database.** Atlas only accepts connections from addresses on its list.
   - In Render, on the maham-api page, open the **Connect** menu (top right), go to the
     **Outbound** tab and copy the address ranges.
   - In MongoDB Atlas, open your test project's **Network Access** and add each range, with the
     comment `Render maham-api`.

> **Only one server may run the scheduled jobs.** These are the reminders, attendance checks and
> notifications that run on a timer. While the old server is still live, a second server running
> them would send everyone everything twice. `RUN_SCHEDULED_JOBS=false` keeps them off here until
> the switch-over.

The settings the server needs are listed under "Backend settings" in the
[main README](../README.md#backend-settings). Hosting-only settings are at the end of this guide.

## Step 3: Check that it runs

1. At the top of the maham-api page, Render shows its address, like
   `https://maham-api.onrender.com`. Open that address with `/health` on the end:

   ```text
   https://maham-api.onrender.com/health
   ```

   It should say:

   ```text
   database: connected
   redis: connected
   ```

   If either says "not connected", that setting is wrong (`DATABASE_URL` for the database).
   Fix it under Environment and save again.
2. In the **Logs** tab, look for `Scheduled jobs are off on this server`.

## Step 4: Test it with the Admin portal

Make a second, test-only copy of the Admin portal on Vercel that talks to the new server. The live
Admin portal stays as it is.

1. In Vercel, add a new project from the same repository, exactly like the first time
   ([`admin/DEPLOY.md`](../admin/DEPLOY.md)): Root Directory `admin`, but name it
   `maham-admin-test`.
2. Give it the same 8 settings as the live one, with two differences:
   - `MAHAM_API_BASE_URL`: your Render address plus `/api`, like
     `https://maham-api.onrender.com/api`.
   - `MAHAM_SOCKET_URL`: the plain Render address, like `https://maham-api.onrender.com`.

   Make a new `MAHAM_SESSION_SECRET` for it. The four keys stay the same.
3. Deploy it, and open its link.

On that test portal, check:

- Signing in, and the dashboard and company lists.
- Opening one company's employees and sites.
- Downloading a PDF report.
- Uploading a profile photo.
- A support ticket's chat: messages should appear without refreshing.

When you're done testing, delete the `maham-admin-test` project in Vercel (Settings → General,
at the bottom).

**Careful: the test copy holds real people's phone numbers and emails.** Anything that sends a
message (password reset codes, announcements, notifications to users) reaches those real people.
Test those only on your own account.

## Step 5: Switch over

This moves the live address to Render. Do it with your developer, at a quiet time.

**Plan it first.** `maham.solutions` serves two things from the developer's machine today: the
old web portal, and the server at `maham.solutions/api` (live updates use `maham.solutions`
itself). The apps in the stores can't be changed, so after the move, `/api` and the live updates
must still reach the server, and everything else the old portal. Once your developer has
explained how their machine does this today (handover point 14), the last pieces are added to
`render.yaml`: the old portal, and a small router in front that sends each request to the right
place.

**On the night:**

1. **Tell users.** Everyone will have to sign in again once, because sign-in sessions live in
   Redis and the new server has its own.
2. **Stop the old server**, so it stops answering and stops running the scheduled jobs.
3. **Move the database.** Either make a final copy of `maham-live` into your own cluster, or
   keep using the live cluster. Then set `DATABASE_URL` on Render to that live database, and add
   Render's outbound addresses to that cluster's Network Access (step 2.6).
4. **Turn the scheduled jobs on:** set `RUN_SCHEDULED_JOBS` to `true` on Render, then
   **Save, rebuild, and deploy**.
5. **Point the address at Render**, the way you planned above.
6. **Check:** `https://maham.solutions/api/health` says connected twice; sign in on the iPhone
   app, the Android app and both portals; send a test SOS; download a PDF report.

**Keep the old server switched off but intact for a week.** To go back: set
`RUN_SCHEDULED_JOBS=false` on Render first, then point the address back and start the old server.

## After the move

- **Deploys:** a change to `backend/` on main goes live by itself after GitHub's **Backend**
  checks pass. Render waits for every check on that change, so a failing check stops the deploy.
- **Undo a bad deploy:** maham-api → **Deploys**, find an earlier successful deploy, choose
  **Rollback**, then **Rollback to this deploy**.
- **Logs:** the **Logs** tab. The server no longer writes its own log files (`LOG_FILES=false`).
- **One copy only:** don't raise the number of instances above 1. The scheduled jobs and live
  connections assume a single server.

## Other hosting services

[`Dockerfile`](Dockerfile) works on any service that runs containers, such as Railway, Fly.io,
Google Cloud Run or AWS. Give it the same settings. The service must stay running all the time
(not scale to zero) and allow WebSocket connections. On a private network that only speaks IPv6
(Fly.io, some Railway projects), also set `REDIS_FAMILY=6`.

## Hosting settings

All optional. When one isn't set, the server behaves as it always did.

| Setting | What it does |
| --- | --- |
| `REDIS_URL` | The whole Redis link, like `redis://…` or `rediss://…` (encrypted). Wins over `REDIS_HOST` and `REDIS_PORT`. Render fills it in from maham-sessions. |
| `REDIS_USERNAME`, `REDIS_PASSWORD`, `REDIS_TLS` | With `REDIS_HOST` and `REDIS_PORT` instead of a link: user name, password, and `true` for an encrypted connection. |
| `REDIS_FAMILY` | `6` for IPv6-only private networks, `0` to let the system choose. Default `4`. |
| `RUN_SCHEDULED_JOBS` | `false` turns the scheduled jobs off, `true` turns them on. Not set: on when `NODE_ENV` is `production` or `staging`. |
| `LOG_FILES` | `false` stops writing log files under `logs/`. Not set: on in production and staging. |
| `TRUST_PROXY` | How many load balancers sit in front (`1` on Render), so the server sees visitors' real addresses for sign-in records and rate limits. `true` is refused, because it would let anyone fake their address. |
| Firebase key | `FIREBASE_SERVICE_ACCOUNT` (the key as one line, or base64), or a secret file named `firebaseToken.json`. Render puts secret files at `/etc/secrets/`. |

The server also answers at `/health` (and `/api/health`) for the hosting service, and accepts
requests with or without the `/api` at the front, so a direct test link works the same as the
live address.
