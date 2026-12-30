# Running the backend on the Hostinger server

The backend runs on the company's Hostinger server (`185.224.139.95`), under pm2 (as root),
behind nginx. Other companies' sites run on the same server; nothing here touches them.

## The simple way: one paste

To update the live server to the newest version on GitHub (`main`):

1. In Hostinger: **VPS → srv477337 → Web console**, signed in as `root`.
2. On GitHub, open [`backend/deploy/update-server.sh`](deploy/update-server.sh) and click
   **Copy raw file**.
3. Paste it into the Web console and press Enter. It ends with **DONE** or **STOPPED** and a reason.

**The first time only**, it stops after printing a line that starts with `ssh-ed25519`: that's a
read-only key that lets the server download the code. Add it at **almailgroup/MahamSecurity →
Settings → Deploy keys → Add deploy key** (title `Hostinger server`, "Allow write access" left
unticked), then paste the script again.

What it does, in order (anything that fails stops it before the live server changes):

1. Gives Maham its own **Node 22** in `/opt/maham-node`, checked against nodejs.org's checksum. The
   server's own Node (18), which the other sites use, stays as it is.
2. Downloads only the `backend` folder from GitHub into a new release folder in
   `/home/maham-security/maham-api/releases/`, and installs its packages.
3. The first time, copies the settings file (`.env`), the Firebase key and uploaded files from the
   old folder (`/home/maham-security/security-saas-backend`) into `maham-api/shared/`. The old
   folder is never changed. Later updates keep using `shared/`.
4. Checks that the settings file has every setting this version needs (it shows names only).
5. Saves a copy of the database in `/root/maham-backups/` (the newest 5 are kept).
6. Starts the new version on a spare port (`1012`) with scheduled jobs off, and waits for its
   health check (database and Redis connected).
7. Moves the live port (`1002`) to the new version: a few seconds without answers. Then it checks
   the server's health, `/api` and `/socket.io` through nginx. If any check fails, it puts back
   what ran before by itself.

The old server (`security-saas-backend-1002`) stays in pm2, stopped. A server restart keeps it
stopped and starts the new one (`maham-api`).

- **To go back to the old server:** paste [`backend/deploy/switch-back-server.sh`](deploy/switch-back-server.sh)
  the same way. Paste `update-server.sh` to move forward again.
- **Settings changes:** edit `/home/maham-security/maham-api/shared/.env`, then `pm2 restart maham-api`.
- **Logs:** `/home/maham-security/maham-api/shared/logs/` (`pm2-out.log`, `pm2-error.log`).
- Running it again when nothing changed on GitHub does nothing. To reinstall the same version,
  type `export MAHAM_FORCE=1` and press Enter before pasting. To skip the database copy (only if
  the copy itself is the problem), type `export MAHAM_SKIP_BACKUP=1` first.

The sections below describe the other way: deploying from a button in GitHub, with a test copy at
`staging.maham.solutions`. It needs more setup and is optional.

## The GitHub button (optional)

This sets it up so that:

- **one button in GitHub deploys it:** Actions → **Deploy backend** → Run workflow;
- **every deploy is checked:** the server must answer its health check from the new release
  within 90 seconds, or it goes back to the previous release by itself;
- **one button undoes a deploy:** the same workflow with **rollback**;
- **a test copy runs beside it** at `staging.maham.solutions`, on a copy of the database with
  contact details replaced, so every change can be tried before real users see it;
- **production needs the owner's approval** before a deploy starts.

Nobody needs to sign in to the server for an ordinary deploy, and no settings or keys go
through GitHub except the deploy key.

### What's on the server

Today (from the developer's handover): the backend is in
`/home/maham-security/security-saas-backend`, on port `1002`, with Redis on the same server
(`127.0.0.1:6379`). Email goes through SendGrid and texts through Concept SMS.

The deploys use a new folder beside it, so the old one stays untouched until the switch-over:

```
/home/maham-security/maham-api/            production   (APP_DIR)
├── current -> releases/20261224-101500-1a2b3c4d   the running release
├── releases/                              the last 5 releases, newest last
└── shared/                                kept between releases
    ├── .env                               the settings file (never in Git)
    ├── firebaseToken.json                 the Firebase key (never in Git)
    ├── logs/                              the server's logs and pm2's
    └── uploads/                           files the server writes while working
/home/maham-security/maham-api-staging/    the test copy, laid out the same way
```

`backend/deploy/remote-deploy.sh` does the work on the server, and
`backend/deploy/ecosystem.config.cjs` tells pm2 how to run a release.

### One-time setup

#### 1. Look at the server

In Hostinger: **VPS → Browser terminal**. Paste the whole of
[`backend/deploy/server-survey.sh`](deploy/server-survey.sh) and press Enter. It only reads,
and prints no settings values or keys. It shows which user runs pm2, the pm2 process names,
the ports, nginx's sites and the Node version. Those answers fill in the settings below.

The backend needs **Node 20 or newer** for the user that runs pm2. (`update-server.sh` above
installs Node 22 for Maham only; the GitHub button uses whatever `node` the deploy user has.)

#### 2. A deploy key for GitHub

In the browser terminal, as **the user that runs pm2** (from the survey; `su - maham-security`
if it isn't root):

```bash
ssh-keygen -t ed25519 -N "" -C "github-deploy-maham" -f ~/.ssh/maham_deploy
cat ~/.ssh/maham_deploy.pub >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys
cat ~/.ssh/maham_deploy
```

Copy everything the last command prints, from `-----BEGIN` to `-----END…-----`, into the GitHub
secret `DEPLOY_SSH_KEY` (step 3). Then print the server's own keys, for `DEPLOY_KNOWN_HOSTS`:

```bash
for f in /etc/ssh/ssh_host_*_key.pub; do echo "185.224.139.95 $(cut -d' ' -f1,2 "$f")"; done
```

Then delete the private key from the server, so it lives only in GitHub:

```bash
rm ~/.ssh/maham_deploy
```

To take GitHub's access away at any time, delete the line ending in `github-deploy-maham` from
`~/.ssh/authorized_keys`.

#### 3. GitHub environments

In GitHub: **almailgroup/MahamSecurity → Settings → Environments → New environment**. Make two:
`staging` and `production`. For **production**, tick **Required reviewers** and add yourself, and
under **Deployment branches and tags** choose **Selected branches** with `main`.

In each environment, add these **secrets** (the same in both):

| Secret | Value |
| --- | --- |
| `DEPLOY_SSH_KEY` | The private key from step 2 |
| `DEPLOY_KNOWN_HOSTS` | The lines from step 2 starting with `185.224.139.95` |

And these **variables**:

| Variable | staging | production |
| --- | --- | --- |
| `DEPLOY_HOST` | `185.224.139.95` | `185.224.139.95` |
| `DEPLOY_USER` | the user that runs pm2 | the same |
| `DEPLOY_SSH_PORT` | `22`, unless the survey shows another | the same |
| `APP_DIR` | `/home/maham-security/maham-api-staging` | `/home/maham-security/maham-api` |
| `PM2_NAME` | `maham-api-staging` | `maham-api` |
| `APP_PORT` | `1012` (any free port) | `1002` (the live port) |
| `REPLACE_PM2` | (leave out) | the old pm2 process name, for the switch-over only |

#### 4. The test copy

**a. Its settings file.** Copy the live one and change a few lines:

```bash
mkdir -p /home/maham-security/maham-api-staging/shared
cp /home/maham-security/security-saas-backend/.env /home/maham-security/maham-api-staging/shared/.env
cp <the live Firebase key file> /home/maham-security/maham-api-staging/shared/firebaseToken.json
chmod 600 /home/maham-security/maham-api-staging/shared/.env /home/maham-security/maham-api-staging/shared/firebaseToken.json
nano /home/maham-security/maham-api-staging/shared/.env
```

| Line | Test copy value | Why |
| --- | --- | --- |
| `NODE_ENV` | `staging` | Sign-in codes by text use a fixed test code and no SMS is sent |
| `PORT` | `1012` | Must match `APP_PORT` |
| `DATABASE_URL` | the same link, but ending in `/maham-staging` instead of `/maham-live` | Its own database |
| `REDIS_URL` | `redis://127.0.0.1:6379/1` (remove `REDIS_HOST` and `REDIS_PORT`) | Its own Redis database, so live sign-ins are never touched |
| `AWS_S3_BUCKET`, `AWS_BASE_URL` | the `maham-staging` bucket (step b) | The server deletes stored files; the test copy must never delete live ones |
| `WEB_URL` | `https://staging.maham.solutions` | Links in emails |
| `ONLY_EMAIL_TO` | the testers' email addresses, separated by commas | Emails go only to these addresses |

**b. Its file storage.** In AWS: **S3 → Create bucket** `maham-staging`, in the same region as
`maham-prod`, with the same public-access and CORS settings. Best: a separate IAM user that can use
only `maham-staging` and Rekognition, with its keys in the test copy's settings file.

**c. Its web address.** Where the `maham.solutions` DNS is managed, add an **A record**
`staging` → `185.224.139.95`. Then in the browser terminal, as root:

```bash
cat > /etc/nginx/sites-available/staging.maham.solutions <<'EOF'
server {
    listen 80;
    server_name staging.maham.solutions;
    client_max_body_size 50m;
    location / {
        proxy_pass http://127.0.0.1:1012;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
}
EOF
ln -s /etc/nginx/sites-available/staging.maham.solutions /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d staging.maham.solutions
```

If the survey shows nginx's sites in another folder, use that folder instead.

**d. First deploy.** GitHub → **Actions → Deploy backend → Run workflow**, branch `main`,
target `staging`, action `deploy`.

**e. Its database.** After the first deploy, as the user that runs pm2:

```bash
cd /home/maham-security/maham-api-staging/current
node --import tsx src/scripts/make-staging-copy.ts \
  --live-env /home/maham-security/security-saas-backend/.env \
  --staging-env /home/maham-security/maham-api-staging/shared/.env
pm2 restart maham-api-staging
```

It reads both settings files, so no database link is typed. It only reads the live database,
and it refuses to write unless the target database's name contains `staging`. It copies
everything, then:
- replaces every email and mobile number, except the testers in `ONLY_EMAIL_TO`;
- removes all push tokens, so no real phone gets a notification;
- turns off companies' own mail settings.

To refresh the copy later, run it again with `--replace` added.

Testers sign in with their own accounts and passwords. A code sent by text is the fixed test
code; a code sent by email arrives normally, because testers are on `ONLY_EMAIL_TO`.

#### 5. The switch-over (once)

Do this only when:
- GitHub `main` has everything that runs on the server today (the survey shows the server's last
  commit);
- the test copy has been tested;
- the database has a fresh backup (an Atlas snapshot, or `mongodump`).

1. Put the live settings file and Firebase key in the new folder:

   ```bash
   mkdir -p /home/maham-security/maham-api/shared
   cp /home/maham-security/security-saas-backend/.env /home/maham-security/maham-api/shared/.env
   cp <the live Firebase key file> /home/maham-security/maham-api/shared/firebaseToken.json
   chmod 600 /home/maham-security/maham-api/shared/.env /home/maham-security/maham-api/shared/firebaseToken.json
   ```
2. In the `production` environment, set `REPLACE_PM2` to the old process's pm2 name.
3. At a quiet time: **Actions → Deploy backend → Run workflow**, target `production`. Approve it
   when GitHub asks.

   It stops the old process, starts the new release on the same port, and checks it. If the new
   release doesn't answer within 90 seconds, it starts the old process again by itself. nginx
   doesn't change, and users stay signed in, because the sessions stay in the same Redis.
4. After a week of normal running: delete `REPLACE_PM2` from the environment, then
   `pm2 delete <old name> && pm2 save`. The old folder can be archived.

### Everyday

1. **Deploy to `staging`** and try the change with the apps and the portals.
2. **Deploy to `production`** and approve it.
3. **To undo** a production deploy: the same workflow with action `rollback`. It goes back one
   release and checks it.

Each deploy runs the type check and the tests first, deploys only from `main`, and runs one at a
time per target.

### Good to know

- **Logs:** the server's own logs are in `shared/logs/` (14 days kept). pm2's copies grow without
  limit unless pm2's log rotation is on, once: `pm2 install pm2-logrotate`.
- **Settings changes:** edit `shared/.env` on the server, then `pm2 restart <PM2_NAME>`. Settings
  are never in Git.
- **Releases:** each one is installed fresh with `npm ci`, from the exact package versions in
  `package-lock.json`.
- **Database backups** are separate: turn them on in Atlas (a paid tier) and take one before
  each production deploy that changes stored data.
