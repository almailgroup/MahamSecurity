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

`maham.solutions` itself is **not** added to Vercel. It stays on the Hostinger server, whose web
server (nginx) passes the pages on to Vercel. Nothing in this section is secret.

### Before you start

1. In the Company and Site panels, check that **More pages (old portal)** is no longer needed.
   Once `maham.solutions` is moved, that link opens the new sign-in instead of the old portal.
2. Pick a quiet time (for example a Friday morning). Between steps 6 and 7 below, people who are
   not signed in to the new portal can't sign in for a few minutes. The apps are not affected.

### Steps

1. **Vercel, the three addresses.** In the project's **Settings → Domains**, add
   `admin.maham.solutions` (if it isn't there yet), `company.maham.solutions` and
   `site.maham.solutions`. Leave `maham.solutions` out.
2. **Hostinger DNS.** For each of the three, Vercel shows one record (normally a **CNAME** named
   `admin`, `company` or `site`, pointing to `cname.vercel-dns.com`). Add each one in Hostinger's
   **DNS / Nameservers** page for `maham.solutions`. Don't change the `@` record of
   `maham.solutions` itself. Wait until Vercel shows **Valid Configuration** for all three.
3. **Photo uploads from the new addresses.** In AWS, **S3 → maham-prod → Permissions → CORS**,
   add `https://company.maham.solutions` and `https://site.maham.solutions` to `AllowedOrigins`
   next to the addresses already there (as in step 6 above).
4. **Find the project's Vercel address.** In **Settings → Domains** it is the one ending in
   `.vercel.app`, for example `maham-admin.vercel.app`. The nginx settings below use
   `maham-admin.vercel.app`: if yours is different, write yours in the four places that name it.
5. **Prepare the nginx file on the Hostinger server** (as root, over SSH). First keep a copy of
   today's file, so you can go back:

   ```bash
   cd /etc/nginx/sites-available
   ls                                   # find the file for maham.solutions
   cp maham.solutions /root/maham.solutions.before-switch
   ```

   If the file has another name, use that name in these commands. Open the copy and note the
   lines that end in `# managed by Certbot` (the HTTPS certificate) and any other `location`
   block that goes to port `1002` (for example `/uploads/`). Then write the new file next to the
   old one, without switching yet:

   ```bash
   cat > /root/maham.solutions.new <<'NGINX'
   server {
       listen 80;
       server_name maham.solutions;
       return 301 https://maham.solutions$request_uri;
   }

   server {
       listen 443 ssl;
       server_name maham.solutions;
       client_max_body_size 50m;

       # Paste here the "# managed by Certbot" lines from the old file (ssl_certificate,
       # ssl_certificate_key, include ..., ssl_dhparam), but not its "listen" lines.

       # The Maham server, as today: /api is removed before it is passed on (port 1002).
       location /api/ {
           proxy_pass http://127.0.0.1:1002/;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_read_timeout 120s;
       }

       # Live updates for the apps and the portals (Socket.IO).
       location /socket.io/ {
           proxy_pass http://127.0.0.1:1002;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection "upgrade";
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_read_timeout 120s;
       }

       # Paste here any other location block from the old file that goes to port 1002.

       # Everything else is the new portal on Vercel: the welcome page and sign-in, the legal
       # pages, the visitor passes and the old addresses. X-Maham-Site tells the portal that the
       # request is for the welcome page.
       location / {
           resolver 1.1.1.1 8.8.8.8 valid=300s ipv6=off;
           set $vercel maham-admin.vercel.app;
           proxy_pass https://$vercel;
           proxy_http_version 1.1;
           proxy_ssl_server_name on;
           proxy_ssl_name maham-admin.vercel.app;
           proxy_ssl_verify on;
           proxy_ssl_trusted_certificate /etc/ssl/certs/ca-certificates.crt;
           proxy_ssl_verify_depth 3;
           proxy_set_header Host maham-admin.vercel.app;
           proxy_set_header X-Maham-Site welcome;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto https;
           proxy_set_header Connection "";
           proxy_redirect https://maham-admin.vercel.app/ https://maham.solutions/;
           proxy_read_timeout 60s;
       }
   }
   NGINX
   ```

   Paste the Certbot lines (and any extra `location` blocks) into `/root/maham.solutions.new`
   where the comments say. If the server is not Ubuntu or Debian and
   `/etc/ssl/certs/ca-certificates.crt` doesn't exist, use the file `ls /etc/ssl/certs/*.crt`
   or `ls /etc/pki/tls/certs/` shows.
6. **Vercel, the setting.** In **Settings → Environment Variables**, add `MAHAM_PANEL_ORIGINS`
   (Production) with exactly this value, on one line:

   ```
   welcome=https://maham.solutions,admin=https://admin.maham.solutions,company=https://company.maham.solutions,site=https://site.maham.solutions
   ```

   Then **Deployments → … → Redeploy** (the build reads this setting, so a redeploy is needed).
   Wait until it says **Ready**.
7. **Switch nginx at once.** On the Hostinger server:

   ```bash
   cp /root/maham.solutions.new /etc/nginx/sites-available/maham.solutions
   nginx -t && systemctl reload nginx
   ```

   `nginx -t` checks the file first; if it shows an error, nothing has changed yet. Fix the line
   it names (usually a missing Certbot line) and run both commands again.
8. **Keep the old portal running** for one or two weeks, in case you need to go back. Then stop it
   (if it runs under pm2 on this server: `pm2 list` shows its name, then `pm2 stop <name>` and
   `pm2 save`).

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

1. On the Hostinger server, put the old nginx file back:

   ```bash
   cp /root/maham.solutions.before-switch /etc/nginx/sites-available/maham.solutions
   nginx -t && systemctl reload nginx
   ```

   `maham.solutions` is the old portal again within seconds (it must still be running, step 8).
2. In Vercel, delete `MAHAM_PANEL_ORIGINS` and **Redeploy**. Each address then works on its own
   again: admins sign in at `https://admin.maham.solutions/en/login` as before.
