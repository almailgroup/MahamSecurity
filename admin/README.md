# Maham Admin (new)

The new web Admin panel for Maham Security: the platform owner manages companies, packages,
sub admins and content here. It replaces the Admin part of `portal/` with a simpler app that
matches the native mobile apps: large clear controls, few steps per task, plain words, English
and Arabic (right to left). It talks to the existing backend in `backend/`, which does not change.

**Status:** sign-in and own account are done: sign in with email or mobile, two-step code, forgot
password, session with silent renewal, sign out, sub admin permissions (menu and page guards),
profile (name, photo, email, mobile), own password, two-step sign-in, theme and language, and the
shared "Change this person's password" dialog. The other pages are placeholders (next batches).

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, lucide-react icons, zod,
jose (sealed session cookie) and socket.io-client (live updates). Tests use Vitest and Testing
Library; end-to-end tests and screenshots use Playwright against the practice server in `mock/`.

## Run it locally

Needs Node.js 22 (the app itself runs on Node 20.9 or later, but the test and lint tools need
22.12 or later).

```sh
cd admin
npm ci
npm run dev:mock     # practice server + app on http://localhost:3000, no real backend needed
npm run dev          # the app against the backend in .env.local (see Settings)
```

| Command               | What it does                                                                |
| --------------------- | --------------------------------------------------------------------------- |
| `npm run dev`         | Runs the app with live reload, against the settings in `.env.local`.        |
| `npm run dev:mock`    | Starts the practice server (`mock/`, port 4010) and the app against it, with the FAKE settings in `.env.mock`. |
| `npm run lint`        | ESLint with the Next.js rules.                                              |
| `npm run typecheck`   | Generates Next's route types, then checks all TypeScript.                   |
| `npm test`            | Unit tests (envelope vectors, session cookie and size, refresh decision, error mapping, page access table, menu filtering, forms, dictionaries). |
| `npm run build`       | Production build. `npm start` serves it.                                    |
| `npm run e2e`         | End-to-end smoke test of the last build against the practice server: sign in (email, mobile, two-step), wrong password, forgot password, silent renewal, return to the page, sign out, sub admin menu and no-access page, two-step setup, another person's password. Needs Playwright's Chromium (`npx playwright install chromium`). |
| `npm run screenshots` | Serves the last build with the practice server, signs in through the real sign-in page and saves PNGs to `screenshots/` (git-ignored). The shot lists are in `scripts/screens/<area>.mjs`. `npm run screenshots -- profile` takes only matching shots; `BASE_URL` photographs a running `npm run dev:mock`. |

`/en/design` shows every component in every state. It is not in the menu.

## Settings

Copy `.env.example` to `.env.local` and fill in the values. They are read on the server only by
`getServerSettings()` in `src/server/settings.ts`, which names any missing one. Never prefix them
with `NEXT_PUBLIC_` and never commit real values (`.env*` files are git-ignored, except the example
and `.env.mock`, whose values are FAKE test values for the practice server).

| Setting                 | Value                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------- |
| `MAHAM_API_BASE_URL`    | The backend API address (the old portal's `NEXT_PUBLIC_API_BASE_URL`).                   |
| `MAHAM_IMAGE_BASE_URL`  | Where uploaded images are served (the old portal's `NEXT_PUBLIC_IMAGE_API_BASE_URL`).    |
| `MAHAM_SOCKET_URL`      | The backend's Socket.IO address. Optional: empty turns live updates off.                 |
| `MAHAM_REQUEST_KEY`     | Equals the backend's `API_KEY_DEC` (the app encrypts requests with it).                  |
| `MAHAM_REQUEST_IV`      | Equals the backend's `API_DECRYPT_VI_KEY`.                                               |
| `MAHAM_RESPONSE_KEY`    | Equals the backend's `API_KEY_ENC` (the app decrypts answers with it).                   |
| `MAHAM_RESPONSE_IV`     | Equals the backend's `API_ENCRYPT_VI_KEY`.                                               |
| `MAHAM_API_ENCRYPTION`  | `on` (default). `off` sends plain bodies with `env: test`, for testing only.             |
| `MAHAM_SESSION_SECRET`  | New: a long random secret (32+ characters) that seals the session cookie.                |

The app builds without them; pages that need the backend show "Can't reach the Maham server" until
they are set.

## Practice server (`mock/`)

A small `node:http` server that answers like the backend for everything the app uses so far: same
paths, same encryption (with the FAKE keys in `.env.mock`), same answers and error shapes, on
fictional Kuwait data. Every password is `Secret@123`; email and SMS codes are `1111`; the
two-step account accepts the code `123456` (practice server only).

| Account                         | What it shows                                                 |
| ------------------------------- | ------------------------------------------------------------- |
| `fahad.admin@example.com`       | Platform owner, two-step sign-in off                          |
| `yousef.2fa@example.com`        | Platform owner with two-step sign-in on                       |
| `noura.subadmin@example.com`    | Sub admin with a limited role (companies, SOS, support, own profile and password) |
| `mariam.noaccess@example.com`   | Sub admin whose role has no permissions                       |
| `khalid.inactive@example.com`   | Inactive account (cannot sign in)                             |
| `dana.roleoff@example.com`      | Sub admin whose role is switched off (cannot sign in)         |
| `gulfshield.company@example.com`| A company account (not allowed in the Admin panel)            |

Later features add `mock/routes/<area>.mjs` (a list of routes) and `mock/data/<area>.mjs` (data
merged into the store); both folders are loaded automatically. `GET /__mock/stats` and
`POST /__mock/reset` exist for tests. Tokens last `MOCK_ACCESS_TTL` seconds (`npm run e2e` uses 125,
so the app renews them a few seconds after signing in).

## Deploy on Vercel

1. Create a Vercel project from this repository.
2. Set **Root Directory** to `admin`. Framework preset: **Next.js** (found automatically).
3. Add the settings above in **Project Settings → Environment Variables** (Production and
   Preview as needed).
4. Set **Node.js Version** to 22.x in Project Settings → Build and Deployment.

The `Admin` GitHub workflow (`.github/workflows/admin.yml`) runs lint, type check, unit tests,
build, the end-to-end tests and screenshots on every change to `admin/`; the screenshots are kept as
the `admin-screenshots` artifact for 14 days.

## Design rules in short

- Every colour and size is a token in `src/app/globals.css` (light first; dark values under
  `prefers-color-scheme: dark`). Screens use the components in `src/components/ui`, never raw values.
- Text: body 18px, page title 30px bold, section heading 22px semibold, field label 17px, help 15px.
  Nothing is smaller than 15px.
- Buttons always show a word. Main action 56px tall (`lg`), others 48px (`md`). Icon-only buttons
  only for close, back and clear, with a label for screen readers. Labels are never cut off.
  `ButtonRow` puts buttons side by side while they fit and stacks them full width when they do not.
- Fields are 56px tall with the label above, help below and the error under it with an icon. Forms
  are one column. On Save with mistakes, all errors show and the first wrong field gets the focus
  (`useFormCheck`); Save is never silently greyed out.
- Ask first only before something destructive (`ConfirmDialog`: the safe choice comes first and has
  the focus). Success messages stay at least 5 seconds; error messages stay until closed.
- Lists are tables on wide screens and cards on phones, with at most two visible row actions and
  "Page 2 of 10" paging.
- Sidebar always visible from 1024px; below that, a big "Menu" button opens a drawer.
- Keyboard and screen readers work everywhere: visible focus ring, skip link, landmarks, reduced
  motion respected.

## Languages

Pages live under `/en/...` and `/ar/...`; `/` picks one from the browser's language (or the
language chosen last). The dictionaries are split by area: `src/i18n/en/<area>.ts` is the source
of truth, `src/i18n/ar/<area>.ts` must have exactly the same keys (a test checks this), and each
`index.ts` lists the areas. Use `t("group.key", { name })` from `getI18n()` in server
components and `useI18n()` in client components. Plurals use `Intl.PluralRules` (Arabic has all six
forms); numbers and dates use Latin digits in Arabic too. Use logical CSS only (`ms-`, `pe-`,
`start-`, `border-e` ...) so both directions work.

## Folders

```
src/app/[lng]/(auth)   sign-in and forgot password
src/app/[lng]/(app)    every page inside the shell (menu, top bar)
src/components/ui      buttons, fields, dialogs, lists, states
src/components/shell   sidebar, drawer, top bar, user menu
src/components/account sign-in and account pieces (code box, password checklist, "Change this person's password" dialog)
src/components/realtime the one Socket.IO connection (`useRealtimeEvent`)
src/config             the menu, the page list and the access rules (one source for menu and guards)
src/i18n               dictionaries (per area) and t()
src/server             server-only code: API client, session, Server Actions; see its README
src/proxy.ts           language prefix, session check and silent token renewal
mock/                  the practice server (routes and data per area)
scripts/               dev:mock, e2e and screenshots (shot lists in scripts/screens/)
```

Old admin bookmarks (`/en/admin/auth/login`, `/en/admin/dashboard`) are redirected in
`next.config.ts`, which also sets the security headers.

## Next steps

- The real pages (dashboard, companies, sub admins, roles, account delete requests, ...).
- A strict Content Security Policy with nonces (the current one blocks framing, plugins and
  foreign form targets only).
- Next 16.4.6 serves the 404 page as a minimal error document that the browser then fills in with
  the translated page; check this again after upgrading Next.
