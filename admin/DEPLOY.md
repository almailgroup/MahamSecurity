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
- The old portal keeps running at `maham.solutions` until the switch in section 8.
- Live updates (new SOS alerts, notifications, being signed out when your role changes) work
  without any change on the server: it accepts them from any web address.

## What the portal does not need

- No change to the Maham server, its database or its settings.
- No change to the server's list of allowed websites (CORS): the portal calls the server from
  Vercel's side, not from the browser.

## 8. Moving `maham.solutions` to the new portal

Do this once every page of the old portal has a new one. Afterwards:

- `maham.solutions` shows the new welcome page with the one sign-in. Each person lands on their
  own address: `admin.maham.solutions`, `company.maham.solutions` or `site.maham.solutions`.
- The apps keep working as they are: `maham.solutions/api` and the live connection still go to
  the Maham server on Hostinger.
- The privacy policy, terms, licence and visitor pass links keep their addresses
  (`maham.solutions/en/privacy-policy`, `maham.solutions/en/visitor-pass/VS-…`), so the store
  listings and the passes already sent keep working.
- Old bookmarks open the new pages: `/en/company/auth/login` opens the sign-in,
  `/en/company/guard/list` the Employees page, and so on (the full list is in
  `src/lib/public/old-portal.ts`).

`maham.solutions` itself is **not** added to Vercel. It stays on the Hostinger server
(srv477337, 185.224.139.95), whose web server (nginx) passes the pages on to Vercel. Two scripts
in `backend/deploy/` do the server part, so nothing is typed by hand. Nothing in this section is
secret.

On that server, `/etc/nginx/sites-enabled/maham.solutions.conf` sends `/api/`, `/socket.io/` and
`/uploads/` to the Maham server (port 1002) and everything else (`location /`) to the old portal
(port 1000). The switch replaces only the `location /` block. The `/api/`, `/socket.io/` and
`/uploads/` blocks, the Certbot certificate lines and the other sites on the server (AZ, Gemellry,
Mailarti) stay exactly as they are. The file's certificate lines are Certbot's, so it was not made
in CloudPanel's Sites page and CloudPanel doesn't rewrite it.

### Before you start

1. Pick a quiet time. Between steps 4 and 5 below (a few minutes), signing in on
   `admin.maham.solutions` opens the old portal's sign-in. People already signed in, and the apps,
   are not affected.

### Part 1: any time, nobody notices

1. **Vercel, the three addresses.** In the project's **Settings → Domains**, add
   `admin.maham.solutions`, `company.maham.solutions` and `site.maham.solutions`. Leave
   `maham.solutions` out (if it is listed, remove it).
2. **Hostinger DNS.** For each of the three, Vercel shows one record (normally a **CNAME** named
   `admin`, `company` or `site`, pointing to `cname.vercel-dns.com`). Add each one in Hostinger's
   **Domains → maham.solutions → DNS / Nameservers** page. Don't change the `@` or `www` records.
   Wait until Vercel shows **Valid Configuration** for all three.
3. **Photo uploads from the new addresses.** In AWS, **S3 → maham-prod → Permissions → CORS**,
   add `https://admin.maham.solutions`, `https://company.maham.solutions` and
   `https://site.maham.solutions` to `AllowedOrigins`, next to the addresses already there.

### Part 2: the switch (about 15 minutes)

4. **Vercel, the setting.** In **Settings → Environment Variables**, add `MAHAM_PANEL_ORIGINS`
   for **Production** with exactly this value, on one line (it is not secret, so switch
   **Sensitive** off):

   ```
   welcome=https://maham.solutions,admin=https://admin.maham.solutions,company=https://company.maham.solutions,site=https://site.maham.solutions
   ```

   Then **Deployments → … → Redeploy** (the build reads this setting). Wait until it says
   **Ready**.
5. **The server.** In Hostinger, **VPS → srv477337 → Web console**, signed in as `root`. Copy the
   whole of `backend/deploy/switch-to-new-portal.sh` from GitHub (**Copy raw file**), paste it and
   press **Enter**. It:
   - first checks that the new portal answers, already has the step 4 setting, and that the three
     addresses open it (steps 1–2); if not, it says what is missing and changes nothing;
   - keeps a copy of today's file in `/root/maham.solutions.conf.before-switch`;
   - replaces the `location /` block, checks the file with `nginx -t` and reloads nginx;
   - checks that `/api` and `/socket.io` answer as before and that the pages now come from
     Vercel. If any check fails, it puts today's file back by itself.

   It ends with **DONE** or **STOPPED** and the reason. Running it twice does nothing the second
   time. `www.maham.solutions` pages open on `maham.solutions` (sign-in works on one address).

   The server adds its own headers to every site's pages, among them `Referrer-Policy: same-origin`.
   With that header the browser sends `Origin: null` when the sign-in on `maham.solutions` opens a
   panel, and the panel refuses it ("We could not open your panel"). So the new block has its own
   `add_header` line, which keeps the server's headers off the portal's pages (the portal sends
   its own; `/api` keeps the server's). If `maham.solutions` was switched with an earlier version of
   the script, paste the script again: it only adds that line, with the same checks.
6. **Keep the old portal running** for one or two weeks, in case you need to go back. Then stop it
   (`pm2 list` shows its name, then `pm2 stop <name>` and `pm2 save`).

### Check it worked

On a phone and on a computer:

- [ ] `https://maham.solutions` opens the welcome page with **Sign in** (in Arabic on an Arabic
      phone).
- [ ] Signing in there as a company owner opens `https://company.maham.solutions/en/company/dashboard`;
      as site management `https://site.maham.solutions/...`; as an admin `https://admin.maham.solutions/...`.
- [ ] `https://maham.solutions/en/privacy-policy`, `/ar/terms-conditions` and
      `/ur/privacy-policy` show their text.
- [ ] A visitor pass link from the app opens the pass with **Active** or **Expired**, and its QR
      code scans.
- [ ] `https://maham.solutions/en/company/auth/login` opens the new sign-in.
- [ ] The apps still sign in, and an SOS alert or a chat message still arrives at once.
- [ ] On `company.maham.solutions`, adding an employee's photo works (step 3).

### How to go back

1. In the Web console, paste `backend/deploy/switch-back-to-old-portal.sh`. It puts the copy of
   the old file back, checks it with `nginx -t` and reloads nginx: `maham.solutions` is the old
   portal again within seconds (it must still be running, step 6).
2. In Vercel, delete `MAHAM_PANEL_ORIGINS` and **Redeploy**. Each address then works on its own
   again: admins sign in at `https://admin.maham.solutions/en/login` as before.
