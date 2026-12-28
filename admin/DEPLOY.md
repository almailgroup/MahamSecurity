# Putting the Admin portal on Vercel

This guide puts the new Admin portal (`admin/`) online on Vercel. It talks to the same Maham
server as the apps and the old portal, so existing admin and sub admin accounts sign in as they are.

You need:

- A Vercel account on the **Pro** plan (the free plan is for non-commercial use).
- Access to the `almailgroup` GitHub organization, to let Vercel read the repository.
- Access to the DNS settings of `maham.solutions`, for the web address.
- Access to the AWS account that holds the `maham-prod` file storage bucket, for photo uploads (step 6).

## 1. Import the repository

1. On vercel.com, choose **Add New → Project**.
2. Under **Import Git Repository**, pick `almailgroup/MahamSecurity`. If it isn't listed, choose
   **Adjust GitHub App Permissions** and give Vercel access to that repository.
3. Next to **Root Directory**, choose **Edit** and pick `admin`. This step matters: the repository
   holds several projects and the portal is in `admin`.
4. **Framework Preset** shows **Next.js** by itself. Leave the build and install commands as they are.
5. Don't press **Deploy** yet. Open **Environment Variables** first (step 2).

## 2. Settings (Environment Variables)

Add each name below with its value. Leave the environments as Production, Preview and
Development. For the four keys and the session secret, turn on **Sensitive** so nobody can read
them back.

| Name | Value |
| --- | --- |
| `MAHAM_API_BASE_URL` | `https://maham.solutions/api` |
| `MAHAM_SOCKET_URL` | `https://maham.solutions` |
| `MAHAM_IMAGE_BASE_URL` | `https://maham-prod.s3.eu-west-2.amazonaws.com` |
| `MAHAM_REQUEST_KEY` | the value of `MAHAM_API_ENCRYPTION_KEY` in `android/config/prod.properties` |
| `MAHAM_REQUEST_IV` | the value of `MAHAM_API_ENCRYPTION_IV` in the same file |
| `MAHAM_RESPONSE_KEY` | the value of `MAHAM_API_DECRYPTION_KEY` in the same file |
| `MAHAM_RESPONSE_IV` | the value of `MAHAM_API_DECRYPTION_IV` in the same file |
| `MAHAM_SESSION_SECRET` | a new random secret of at least 32 characters (see below) |

- The four keys are the same keys the mobile apps use. You can open
  `android/config/prod.properties` on GitHub (in the private repository) and copy each value
  after the `=` sign. They are the backend's `API_KEY_DEC`, `API_DECRYPT_VI_KEY`, `API_KEY_ENC`
  and `API_ENCRYPT_VI_KEY`, in that order. On 16 Dec 2026 they were tested against the live
  server: it accepted the portal's requests and the portal opened its replies.
- `MAHAM_SESSION_SECRET` is new and belongs to this portal only. Make it with a password manager
  (48 random letters and digits), or run `openssl rand -base64 48` on a Mac. Keep it private.
  Changing it later signs everyone out of the portal, nothing else.
- Don't add `MAHAM_API_ENCRYPTION`. Without it, encryption stays on, as the live server expects.
- Never put `NEXT_PUBLIC_` in front of these names: that would send them to the browser.

Two optional settings (leave them out for now; nothing changes without them):

| Name | Value |
| --- | --- |
| `MAHAM_PANEL_ORIGINS` | only when each panel gets its own web address, for example `welcome=https://maham.solutions,admin=https://admin.maham.solutions,company=https://company.maham.solutions,site=https://site.maham.solutions` |
| `MAHAM_APP_STORE_URL` | the Maham app's App Store page, once it has one (`https://apps.apple.com/...`). Without it the sign-in page says "On iPhone, search for Maham Security in the App Store." |

- Without `MAHAM_PANEL_ORIGINS` everyone signs in at `/en/login` on this one address and lands on
  their own panel: admins on the Admin Dashboard as today, company owners and staff on
  `/en/company/dashboard`, site management on `/en/site/dashboard`. Guards and site supervisors
  are told to use the Maham app.
- With it, all four addresses must be listed, each `https://` and without a path. Add each
  address to this Vercel project under **Settings → Domains** first, then set the value and
  **Redeploy** (the build reads it too). A wrong value stops the portal with a message in **Logs**
  that names `MAHAM_PANEL_ORIGINS` and what is wrong.
- If the welcome page is served through another host (for example Hostinger forwarding
  `maham.solutions` to this project), that host must send the header `X-Maham-Site: welcome`,
  so the portal knows the request is for the welcome page.

## 3. Deploy

Press **Deploy**. The first build takes 2–4 minutes. When it finishes, Vercel shows a link like
`maham-admin.vercel.app`. Open it and sign in with your admin email or mobile number.

If sign-in says "Can't reach the Maham server right now" or shows an error page, a name or value
in step 2 is missing or has a typo (keys must be exactly 32 characters, IVs 16, the session secret
at least 32). The project's **Logs** tab then shows a line starting with `[maham-api]` that names
the setting. Fix it in **Settings → Environment Variables**, then **Deployments → … → Redeploy**.

## 4. Project settings to check once

In the project's **Settings**:

- **General → Node.js Version:** `22.x`.
- **Functions → Function Region:** the region closest to the Maham server. If you don't know
  where the server is, London (`lhr1`) is a good choice: the file storage is in London too.
- **Git → Ignored Build Step** (optional): choose **Custom** and enter
  `git diff HEAD^ HEAD --quiet -- .` so Vercel only rebuilds when the portal itself changed,
  not on every app change.

## 5. Your web address

1. In **Settings → Domains**, add `admin.maham.solutions` (or the address you prefer).
2. Vercel shows one DNS record to add (normally a **CNAME** to `cname.vercel-dns.com`). Add it
   where the `maham.solutions` DNS is managed.
3. After a few minutes Vercel shows **Valid Configuration** and sets up HTTPS on its own.

## 6. Allow photo uploads from the new address

Photos (company logos, profile pictures) go straight from the browser to the `maham-prod` storage
bucket. The bucket only accepts uploads from web addresses on its list, so add the new one:

1. In the AWS console, open **S3 → maham-prod → Permissions → Cross-origin resource sharing (CORS)**.
2. Add `https://admin.maham.solutions` to `AllowedOrigins` in the rule that lists the old portal's
   address (`https://maham.solutions`), keeping everything else as it is. If there is no rule,
   add one that allows `PUT` and `GET` from `https://admin.maham.solutions` with all headers.

Without this, everything works except uploading a photo.

## 7. After it's live

- Every change pushed to `main` goes live by itself. Each change also gets its own preview link
  under **Deployments**, so you can look before it reaches your address.
- The old portal keeps running at `maham.solutions`. The new Company and Site panels have a
  Dashboard and My account so far; their "More pages (old portal)" link opens the rest there.
- Live updates (new SOS alerts, notifications, being signed out when your role changes) work
  without any change on the server: it accepts them from any web address.

## What the portal does not need

- No change to the Maham server, its database or its settings.
- No change to the server's list of allowed websites (CORS): the portal calls the server from
  Vercel's side, not from the browser.
