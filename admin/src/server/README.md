# `src/server/`: code that only ever runs on the server

The browser never receives the backend's encryption keys, the refresh token or the session secret.
Modules here start with `import "server-only"` (or `"use server"` for Server Actions), so the build
fails if a Client Component imports one by mistake.

## What is here

| Path                     | What it does                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| `settings.ts`            | `getServerSettings()`: reads and checks the `MAHAM_*` settings, naming any missing one.            |
| `api/envelope.ts`        | The backend's AES-256-CBC + HMAC-SHA256 envelope (`{ mac, value }`), with Node's `crypto`.          |
| `api/backend.ts`         | The one `fetch` to the backend: headers (`lang`, `Authorization`, `User-Agent: MahamAdminWeb/1.0`), encryption, timeouts. Logs only method, path and status. |
| `api/client.ts`          | `publicApi` (sign-in, forgot password), `pageApi` (pages: a 401 goes to `/api/session/refresh`), `actionApi` (Server Actions: one refresh and retry on 401). All answers are mapped by `mapApiError` (`src/lib/action-result.ts`). |
| `session/`               | The sealed session cookie (jose JWE with `MAHAM_SESSION_SECRET`): tokens, a small user summary and the sub admin's permission names; the `ADMIN-<uuid>` device id cookie; token refresh shared by parallel calls. |
| `auth.ts`                | `requireSession()`, `requireAccess(rule)`, `viewerOf(session)` for pages.                          |
| `shell.ts`               | Menu counts (`/dashboard/today-attendance-summary`) and the profile (`/user/get-profile`, bell count). |
| `actions/`               | Server Actions: `auth` (sign in, two-step code, sign out), `password-reset`, `profile`, `security` (own password, two-step), `account` (another person's password), `session` (socket token, permissions, counts). |
| `request.ts`             | The page language and path that `src/proxy.ts` passes on (Server Actions cannot read root params). |

The proxy (`src/proxy.ts`) checks only that a session exists and renews the access token when it
ends within 2 minutes, before any page or action runs. Page access is checked in each page with
`requireAccess(pageAccess.<page>)` (rules in `src/config/access.ts`).

## Rules

- Read settings only through `getServerSettings()`.
- Never use the `NEXT_PUBLIC_` prefix for these settings: that would put them in the browser bundle.
- Never log keys, tokens, passwords, codes or request and response bodies.
- Settings are listed (names only) in `admin/.env.example` and `admin/README.md`.
