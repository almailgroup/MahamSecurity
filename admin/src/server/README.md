# `src/server/`: code that only ever runs on the server

The browser must never receive backend keys, encryption keys, or tokens that JavaScript can read.

Everything in this folder starts with `import "server-only"`, so the build fails if a Client
Component imports it by mistake.

## What goes here (next batches)

- **API client.** Encrypts each request with `MAHAM_API_KEY_ENC` / `MAHAM_API_ENC_IV`, calls the
  backend at `MAHAM_API_BASE_URL`, and decrypts the response with `MAHAM_API_KEY_DEC` /
  `MAHAM_API_DEC_IV`. Pages and Server Actions call it; the browser never calls the backend
  directly and never sees the keys.
- **Session.** After sign-in, the backend's access and refresh tokens are kept in an
  `httpOnly`, `Secure`, `SameSite=Lax` cookie, encrypted with `MAHAM_SESSION_SECRET`.
  JavaScript in the page cannot read it.
- **Permissions.** The signed-in sub admin's permissions, used to filter the menu
  (`visibleMenu` in `src/config/menu.ts`) and to guard pages and actions on the server.

## Rules

- Read settings only through `getServerSettings()` in `settings.ts`. It throws a clear error
  naming every missing setting.
- Never use the `NEXT_PUBLIC_` prefix for these settings: that would put them in the browser bundle.
- Never log keys, tokens or request bodies that contain personal data.
- Settings are listed (names only) in `admin/.env.example` and `admin/README.md`.
