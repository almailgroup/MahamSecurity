# Maham Admin (new)

The new web Admin panel for Maham Security: the platform owner manages companies, packages,
sub admins and content here. It replaces the Admin part of `portal/` with a simpler app that
matches the native mobile apps: large clear controls, few steps per task, plain words, English
and Arabic (right to left). It talks to the existing backend in `backend/`, which does not change.

**Status:** skeleton. The layout, menu, design system, languages and sign-in page are done. The
sign-in form only checks what was typed; signing in, the API client and the real pages come next.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, lucide-react icons and
zod. Tests use Vitest and Testing Library; screenshots use Playwright.

## Run it locally

Needs Node.js 22 (the app itself runs on Node 20.9 or later, but the test and lint tools need
22.12 or later).

```sh
cd admin
npm ci
npm run dev          # http://localhost:3000 (opens /en or /ar by your browser's language)
```

| Command               | What it does                                                                |
| --------------------- | --------------------------------------------------------------------------- |
| `npm run dev`         | Runs the app with live reload.                                              |
| `npm run lint`        | ESLint with the Next.js rules.                                              |
| `npm run typecheck`   | Generates Next's route types, then checks all TypeScript.                   |
| `npm test`            | Unit tests (dictionaries, i18n, buttons, form checks, menu, server settings). |
| `npm run build`       | Production build. `npm start` serves it.                                    |
| `npm run screenshots` | Serves the last build (run `npm run build` first) and saves PNGs of the main screens to `screenshots/` (git-ignored). Needs Playwright's Chromium (`npx playwright install chromium`). Set `BASE_URL` to photograph a running server instead. |

`/en/design` shows every component in every state. It is not in the menu.

## Settings

Copy `.env.example` to `.env.local` and fill in the values. They are read on the server only by
`getServerSettings()` in `src/server/settings.ts`, which names any missing one. Never prefix them
with `NEXT_PUBLIC_` and never commit real values (`.env*` files are git-ignored).

`MAHAM_API_BASE_URL`, `MAHAM_SOCKET_URL`, `MAHAM_IMAGE_BASE_URL`, `MAHAM_API_KEY_ENC`,
`MAHAM_API_KEY_DEC`, `MAHAM_API_ENC_IV`, `MAHAM_API_DEC_IV`, `MAHAM_SESSION_SECRET`

The skeleton does not call the backend yet, so it builds and runs without them.

## Deploy on Vercel

1. Create a Vercel project from this repository.
2. Set **Root Directory** to `admin`. Framework preset: **Next.js** (found automatically).
3. Add the settings above in **Project Settings → Environment Variables** (Production and
   Preview as needed).
4. Set **Node.js Version** to 22.x in Project Settings → Build and Deployment.

The `Admin` GitHub workflow (`.github/workflows/admin.yml`) runs lint, type check, tests, build and
screenshots on every change to `admin/`; the screenshots are kept as the `admin-screenshots`
artifact for 14 days.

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
language chosen last). `src/i18n/en.ts` is the source of truth and `ar.ts` must have exactly the
same keys (a test checks this). Use `t("group.key", { name })` from `getI18n()` in server
components and `useI18n()` in client components. Plurals use `Intl.PluralRules` (Arabic has all six
forms); numbers and dates use Latin digits in Arabic too. Use logical CSS only (`ms-`, `pe-`,
`start-`, `border-e` ...) so both directions work.

## Folders

```
src/app/[lng]/(auth)   sign-in and forgot password
src/app/[lng]/(app)    every page inside the shell (menu, top bar)
src/components/ui      buttons, fields, dialogs, lists, states
src/components/shell   sidebar, drawer, top bar, user menu
src/config             the menu and the page list
src/i18n               dictionaries and t()
src/server             server-only code (settings now, the API client later); see its README
src/proxy.ts           sends / and unprefixed paths to /en or /ar
```

Old admin bookmarks (`/en/admin/auth/login`, `/en/admin/dashboard`) are redirected in
`next.config.ts`, which also sets the security headers.

## Next steps

- Server-only API client in `src/server` (encrypts requests, keeps the session in an httpOnly
  cookie) and real sign-in.
- Hide menu items by sub admin permission and show live counts (the menu config already has
  `permission` and `countKey`).
- A strict Content Security Policy with nonces (the current one blocks framing, plugins and
  foreign form targets only).
- Next 16.4.6 serves the 404 page as a minimal error document that the browser then fills in with
  the translated page; check this again after upgrading Next.
