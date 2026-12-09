# 01 — Portal networking: how the old web portal talks to the backend

Scope: how the existing Next.js portal (`portal/`) reaches the Express backend (`backend/src`), with the Admin panel (account types ADMIN = 1 and SUB_ADMIN = 2) first. It covers settings, encryption, headers, auth and session, server-side gates, envelope and lists, uploads, Socket.IO, web push, i18n, exports, security findings and recommendations for the new admin portal.

This document builds on `docs/native-apps/01-networking.md` (called "the native doc" below, sections written as "native §x.y"). Everything the native doc says about the server applies here unless a section below says otherwise. This document repeats server facts only where the portal uses them differently.

Source of truth: the code in this repository. Where portal and backend disagree, both are stated. No secret value is copied here; settings are named only.

Markers:

| Marker | Meaning |
| --- | --- |
| UNVERIFIED | Not confirmed from code in this repository (runtime behaviour, server configuration or values that are not checked in). |
| DEAD | Code exists but nothing calls it. Do not port it. |
| QUIRK | Behaviour that looks unintended. |
| RISK | Security finding. Collected in section 12. |

Short names used below (each is one file):

| Short name | Full path |
| --- | --- |
| `useAxios.ts` | `portal/src/security/useAxios.ts` |
| `security.ts` | `portal/src/security/security.ts` |
| `endpoints.ts` | `portal/src/security/axios.ts` (the endpoint maps `AUTH_API_URL` and `ADMIN_API_URL`) |
| `middleware.ts` | `portal/src/middleware.ts` |
| `authAction.ts` | `portal/src/actions/authAction.ts` |
| `common.ts` | `portal/src/actions/common.ts` |
| `clientCommon.ts` | `portal/src/actions/clientCommon.ts` |
| `login-form.tsx` | `portal/src/components/pages/auth/login-form.tsx` |
| `google2fa.tsx` | `portal/src/app/[lng]/[webUser]/(authLayout)/auth/login/google2fa.tsx` |
| `createAuthStore.ts` | `portal/src/context/createAuthStore.ts` |
| `MiddlewareProvider.tsx` | `portal/src/context/MiddlewareProvider.tsx` |
| `PermissionProvider.tsx` | `portal/src/context/PermissionProvider.tsx` |
| `SocketProvider.tsx` | `portal/src/context/SocketProvider.tsx` |
| `NotificationProvider.tsx` | `portal/src/context/NotificationProvider.tsx` |
| `routeConfiguration.ts` | `portal/src/helpers/routeConfiguration.ts` |
| `uploadImageHelper.ts` | `portal/src/helpers/uploadImageHelper.ts` |
| `fileUpload.ts` | `portal/src/aws/fileUpload.ts` |
| `validation.ts` | `portal/src/lib/validation.ts` |
| `next.config.mjs` | `portal/next.config.mjs` |
| `sw.js` | `portal/public/firebase-messaging-sw.js` |
| `corsOptions.ts` | `backend/src/utils/corsOptions.ts` |
| `helmetConfig.ts` | `backend/src/utils/helmetConfig.ts` |
| `socketHandler.ts` | `backend/src/socket/socketHandler.ts` |
| `socketProvider.ts` | `backend/src/socket/socketProvider.ts` |
| `supporChatHandler.ts` | `backend/src/socket/supporChatHandler.ts` (spelling as in the repo) |
| `chatHandler.ts` | `backend/src/socket/chatHandler.ts` |
| `apiLoggerMiddleware.ts` | `backend/src/middlewares/apiLoggerMiddleware.ts` |
| `authHelper.ts` | `backend/src/utils/helper/authHelper.ts` |

Backend short names (`jwtAuth.ts`, `userPermission.ts`, `authController.ts`, `authRoutes.ts`, `responseHandler.ts`, `errorHandler.ts`, `routehandler.ts`, `decryptData.ts`, `encryptData.ts`, `rateLimiter.ts`, `socketHelper.ts`, `uploadHelper.ts`, `s3StorageHelper.ts`, `i18n.ts`, `redisHelper.ts`) mean the same files as in the native doc.

## 0. Summary

### 0.1 One page

| Topic | Fact |
| --- | --- |
| Shape | Next.js 14.2.35 App Router. Every REST call to the backend is made by the Next.js server, inside a `"use server"` action, through `createAxiosPrivate()` (`useAxios.ts`). The browser never calls the REST API directly. |
| What the browser talks to directly | The Socket.IO server, S3 presigned PUT URLs, S3 public object URLs, Firebase Cloud Messaging, Google Maps, and one reverse-geocoding host (OpenStreetMap Nominatim, `portal/src/modals/SosSendModal.tsx:60`). |
| Panels | One app, three panels chosen by the URL slug: `/{lng}/admin/...`, `/{lng}/company/...`, `/{lng}/site/...`. The slug picks the cookie name, the local storage key, the login account type and the device id prefix. |
| Encryption | Implemented server-side in `security.ts` but switched off in practice: every call sends the header `env: test`, so bodies go plain both ways. No encryption key reaches the browser. |
| Auth | Login returns `accessToken` and `refreshToken`. The browser stores both in a JavaScript-readable cookie `security-admin` (JSON text). Server actions read that cookie and send `Authorization: Bearer <access>`. |
| Refresh | Tried once per request on HTTP 401, but by code reading it always fails and logs the user out (4.5). In practice a session lasts as long as the access token. UNVERIFIED at runtime. |
| Route guard | `middleware.ts` only checks that the panel cookie exists and holds an `accessToken`. Role and permission checks for pages run in the browser (`MiddlewareProvider.tsx`). |
| Sub-admin permissions | `GET /role/permission-list` returns the permission names. Loaded at login and on every app load, reloaded on socket `roleUpdated`, kept in memory only. |
| Server gates | `JwtAuth([...types])` per route (406 on wrong type) and `checkUserPermissionMiddleware` for SUB_ADMIN and COMPANY_ROLE (406 on missing permission). The query `isPermission=true` skips the permission check entirely (RISK). |
| CORS | Hard-coded allow-list in `corsOptions.ts`. Requests without `Origin` are allowed. Because the portal calls the API server-to-server, CORS does not affect it today. A new portal that calls the API from the browser on a new domain would be refused. |
| Realtime | Socket.IO, websocket transport only, token in `auth.token`. Admin listens to `forceLogout`, `roleUpdated`, `notification`, `notificationCount`, `announcementUpdate`, `sosAlert`, support-ticket and chat events (section 8). |
| Push | Firebase web push. Service worker `sw.js`, VAPID key from `NEXT_PUBLIC_FIREBASE_VAPID_KEY`, token registered with `POST /notification/push-token`. |
| Language | `en`, `ar`, `hi`, `ur` (`ne` and `ta` exist but are disabled). Language is in the URL; it reaches the server as header `lang`. `ar` and `ur` are right-to-left. |
| Uploads | Browser asks a server action for presigned URLs, then PUTs the bytes to S3 itself, all files in parallel. No AWS credential is in the portal. |
| Exports | Server action downloads the Excel or PDF bytes from the backend and hands them to the browser, which saves them through a Blob link. |

### 0.2 The native doc, checked against the portal

| Native doc | Status for the portal | Detail |
| --- | --- | --- |
| §0 "Every non-empty JSON request body is sent encrypted" | Does not apply to the portal | The portal sends `env: test` on every call (`useAxios.ts:70-79`), so nothing is encrypted in either direction. |
| §2.3, Appendix B S1: `env: test` works in production | Confirmed, and the portal depends on it | Turning that switch off on the backend would break every portal call until the portal encrypts and drops the header. This adds weight to native Appendix C5. |
| §2.5 User-Agent rule at login | Applies differently | The backend sees the Next.js server, whose agent is `axios/1.21.1` (axios default, `portal/node_modules/axios/lib/adapters/http.js:915`). None of the flags is true. So the server neither blocks guards on the web nor admins. The portal blocks guards in the browser after the server has already issued tokens (4.1). |
| §2.2 Socket handshake header | Different | The portal sends the token in `auth.token`, not in the `authorization` header (`SocketProvider.tsx:227-242`). The server accepts both (`socketHandler.ts:12`). |
| §3.1 "The web portal implements the same scheme in `security.ts`" | Confirmed, but inactive | Same AES-256-CBC, PKCS#7, HMAC-SHA256, `{mac, value}`. Only reached if `env: test` were removed. |
| §3.8 "Send a correct mac anyway; the portal and the Flutter app both do" | Correction | In practice the portal sends no `mac`, because it never encrypts. |
| §3.5 `isPermission=true` is a cross-cutting convention | Confirmed, heavier use | The string `isPermission` appears 99 times in `portal/src`. It is a full bypass of the permission check, not a hint (5.2). |
| §5.1 Login body: `loginUserType` "the app does not send it" | Different | The portal always sends `loginUserType` (1 for the admin panel) and no `pushToken` at login. |
| §5.5 Refresh flow | Different and broken | See 4.5. One refresh per failed request, no single-flight, and the response handling fails on plain JSON. |
| §5.7 Forced-logout causes | Confirmed | The same `forceLogout` socket event; the portal shows the English `reason` as a toast. |
| §6.1 Timeouts | Different | One 60 s axios `timeout` for the whole request (`useAxios.ts:78`). Uploads and the refresh call have none. |
| §6.2 Retries | Different | No retry wrapper. react-query `retry: 1` exists (`portal/src/react-query/index.tsx`) but actions return error objects instead of throwing, so it rarely fires. |
| §6.5 Rate limits | Same routes, different key | The key includes the client IP as the backend sees it. Behind the portal that is the Next.js server's IP for every user (5.5). |
| §7 Upload | Same endpoints, different client | Folder names differ (7.2), uploads run in parallel, and the display base URL comes from `NEXT_PUBLIC_IMAGE_API_BASE_URL`. |
| §8.1 Exports | Same endpoints | The portal sends `exportType`, `lang` and `env: test` from the server action, gets bytes, and saves them in the browser (11.1). Export calls do get the 401 refresh attempt. |
| §11 Pagination | Different reading of `meta` | The portal uses `meta.total` to draw page controls (for example `portal/src/components/common/attendance/AttendanceList.tsx:611`). |
| §5.9 "the socket uses the access token it was given when it connected" | Confirmed | The portal never reconnects with a new token. Since refresh never succeeds this has no visible effect today. |

### 0.3 What differs for the company and site panels

| Topic | Admin panel | Company panel | Site panel |
| --- | --- | --- | --- |
| URL slug | `admin` | `company` | `site` |
| `loginUserType` sent at login | 1 (accepts ADMIN, SUB_ADMIN) | 3 (accepts COMPANY, COMPANY_ROLE) | 6 (accepts SITE_MANAGEMENT only) (`authHelper.ts:5-25`) |
| Auth cookie | `security-admin` | `security-cmp` | `security-site` |
| Forgot-password cookie | `forgot-data-admin` | `forgot-data-cmp` | `forgot-data-site` |
| Local storage key | `security-admin-saas-storage` | `security-cmp-saas-storage` | `security-site-saas-storage` (`clientCommon.ts:161-195`) |
| i18n cookie | `admin-i18next` | `company-i18next` | `site-i18next` |
| Device id prefix | `ADMIN-` | `COMPANY-` | `SITE-` |
| Permission list | SUB_ADMIN: names under the `admin` key of `routeConfiguration.ts` | COMPANY_ROLE: names under the `company` key | None |
| Company package check | Not applied (ADMIN and SUB_ADMIN are not in the package-check list) | Applied on every request; expiry gives 401 and deletes the sessions (native §5.2) | Applied, same |
| `attendanceTimezone` at login | Not returned | Returned for COMPANY (3); not for COMPANY_ROLE (4) | Returned (6) |
| FCM broadcast topics | None for admins | `company` | `site` |
| Guards (5), site supervisors (8) | Cannot use the web: guards are blocked in the browser after login; supervisors have no panel slug | | |
| Incident report behaviour | | | The slug `site` changes some incident-report calls (`x-slug` is read by those actions). UNVERIFIED in detail. |
| User-Agent rule | Not relevant for admins on the web | Relevant if a new web client calls the API from the browser: its agent contains `Mozilla`, which blocks guards, as intended | Same |

## 1. Base URLs and settings

### 1.1 Base URLs

| URL | Setting | Used by | Notes |
| --- | --- | --- | --- |
| REST API | `NEXT_PUBLIC_API_BASE_URL` | `endpoints.ts:1` (every endpoint is this value plus a path), `useAxios.ts:8`, `uploadImageHelper.ts:4` (DEAD helper) | The backend mounts all routes at `/` (`backend/src/routes/index.ts`). The native doc's base URLs end in `/api`, so a reverse proxy strips that prefix. Whether the portal value includes `/api` is UNVERIFIED (no env file in the repo). `endpoints.ts:2` prints the base URL with `console.log`. |
| Socket.IO | `NEXT_PUBLIC_SOCKET_URL` | `SocketProvider.tsx:208` | Default Socket.IO path. |
| S3 objects for display | `NEXT_PUBLIC_IMAGE_API_BASE_URL` | 62 references; helper `s3PublicUrl` in `portal/src/helpers/s3ThumbnailHelper.ts:19-24` | Display URL = value + `/` + key. Also added to the portal's CSP `img-src`, `connect-src` and `media-src`. |
| Presigned upload URLs | None | Returned by the backend per file | Host comes from the backend's S3 settings. |

All REST paths are in `endpoints.ts` (436 lines). They match the native doc's paths, including the spelling `/gaurd`. The per-screen endpoint lists for the admin panel are in the inventory files of this folder.

### 1.2 Every setting the portal reads

Found with a search for `process.env.` across `portal/src`, `portal/firebase*.ts`, `portal/notification.ts`, `portal/next.config.mjs` and `portal/src/middleware.ts`. No `.env` file is checked in (`portal/.gitignore` excludes `.env` and `.env*.local`), so all values are UNVERIFIED.

| Setting | Public (in browser bundle) | Read in | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Yes | `endpoints.ts`, `useAxios.ts`, `uploadImageHelper.ts`, `next.config.mjs` (CSP) | REST base URL. |
| `NEXT_PUBLIC_SOCKET_URL` | Yes | `SocketProvider.tsx`, `next.config.mjs` (CSP) | Socket.IO URL. |
| `NEXT_PUBLIC_IMAGE_API_BASE_URL` | Yes | about 60 components, `s3ThumbnailHelper.ts`, `next.config.mjs` (CSP) | Base of S3 display URLs. |
| `NEXT_PUBLIC_COOKIE_EXPIRE_TIME_HR` | Yes | `login-form.tsx`, `google2fa.tsx`, `useAxios.ts` | Lifetime of the auth cookie in hours. A missing or non-numeric value makes `expires` an invalid date; what `js-cookie` then does is UNVERIFIED. |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` | Yes | `portal/firebase-config.ts` (used); `portal/firebase.ts` (DEAD) | Firebase web app config. Public identifiers by Firebase design. |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | Yes | `NotificationProvider.tsx:87` | Web push public key. |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Yes | 5 map components (`SiteLocationPicker.tsx`, `LeaveMapViewModal.tsx`, `ChatLocationMapModal.tsx`, `GoogleMapModal.tsx` and one more) | Google Maps JavaScript API key. Must be restricted by HTTP referrer in Google Cloud; that restriction is UNVERIFIED. |
| `NEXT_PUBLIC_ENV` | Yes | `next.config.mjs` | Value `development` turns off all security headers and the CSP. |
| `NEXT_PUBLIC_ALLOWED_ORIGINS` | Yes | `next.config.mjs`, inside commented-out code | DEAD. |
| `API_KEY_ENC` | No (server only) | `security.ts:4` | Request encryption key (see 2.2 for the cross-naming). |
| `API_KEY_DEC` | No (server only) | `security.ts:5` | Response decryption key. |
| `API_ENCRYPT_VI_KEY` | No (server only) | `security.ts:6` | Request IV. |
| `API_DECRYPT_VI_KEY` | No (server only) | `security.ts:7` | Response IV. |

`security.ts:8-10` throws at module load if any of the four server-only settings is empty. Every server action imports it through `useAxios.ts`, so the portal cannot make API calls without them, even though encryption is never used (section 2).

Other fixed settings: `next start -p 8090` (`portal/package.json`), axios timeout 60 s (`useAxios.ts:78`), react-query `staleTime` 30 s, `retry: 1`, no refetch on focus (`portal/src/react-query/index.tsx`).

Backend settings that matter to a web client (names only): `WEB_URL` (CSP and an `Access-Control-Allow-Origin` header, 5.6), `NODE_ENV` (HSTS, nightly jobs), `PORT`, `JWT_ACCESS_SECRET`, `JWT_ACCESS_TIME`, `JWT_REFRESH_SECRET`, `JWT_REFRESH_TIME`, `API_KEY_ENC`, `API_KEY_DEC`, `API_ENCRYPT_VI_KEY`, `API_DECRYPT_VI_KEY`, `AWS_S3_BUCKET` and the other `AWS_*` settings, `FIREBASE_SERVICE_ACCOUNT`.

## 2. Request and response encryption

### 2.1 Where and how

| Item | Fact | Reference |
| --- | --- | --- |
| Where | Only on the Next.js server. `security.ts` is imported only by `useAxios.ts`, which runs inside `"use server"` actions. A search of the local build output found the module in a server chunk only, not under `portal/.next/static`. | `security.ts`, `useAxios.ts:6` |
| Library | `crypto-js` (AES, HmacSHA256), `base-64`, `php-serialize` (optional serialize flag, never used) | `security.ts:1-3` |
| Algorithm | AES-256-CBC, PKCS#7, fixed IV, HMAC-SHA256 over `Base64(IV) + value`, same as native §3.1 | `security.ts:15-37` |
| Envelope | `{ "value": "<Base64>", "mac": "<hex>" }`. The portal would add a member `_encrypted: true` to mark an encrypted body (`useAxios.ts:94`). The backend reads only `value`. | `security.ts:28`, `useAxios.ts:81-101` |
| Response check | `decrypt()` checks that `mac` and `value` exist and that the MAC matches before decrypting. It throws otherwise. | `security.ts:44-79` |

### 2.2 Which settings are used in which direction

The four setting names exist on both sides with opposite meanings, as in native §3.2.

| Direction | Portal setting names | Backend setting names |
| --- | --- | --- |
| Request body (portal encrypts, backend decrypts) | `API_KEY_ENC`, `API_ENCRYPT_VI_KEY` | `API_KEY_DEC`, `API_DECRYPT_VI_KEY` |
| Response body (backend encrypts, portal decrypts) | `API_KEY_DEC`, `API_DECRYPT_VI_KEY` | `API_KEY_ENC`, `API_ENCRYPT_VI_KEY` |

So the portal's `API_KEY_ENC` must hold the same value as the backend's `API_KEY_DEC`, and so on. Copying the backend's env file into the portal would swap the keys. By code reading only; values are not in the repo.

### 2.3 Which requests are encrypted

None, in practice.

| Rule | Effect | Reference |
| --- | --- | --- |
| The axios instance sets `env: test` as a default header. | The request interceptor encrypts only when `env` is not `test`, so it never encrypts. | `useAxios.ts:70-79`, `useAxios.ts:81-101` |
| The backend sees `env: test`. | It skips request decryption and sends plain JSON responses (native §3.4). | `decryptData.ts:32`, `responseHandler.ts:17`, `responseHandler.ts:46` |
| The response interceptor decrypts only when the body has `mac`. | Never true. | `useAxios.ts:103-108` |
| The refresh call also sends `env: test`, but then always calls `decrypt()`. | `decrypt()` throws on the plain body. This breaks refresh (4.5). | `useAxios.ts:38-68` |
| Multipart bodies would be skipped. | No multipart call is in use (the `/upload-file` helpers are DEAD). | `useAxios.ts:88`, `uploadImageHelper.ts:6-63` |

### 2.4 Does a key reach the browser?

| Item | Reaches the browser? |
| --- | --- |
| The four encryption settings | No. They are not `NEXT_PUBLIC_` and the module that reads them runs only on the server. |
| The same encryption values elsewhere | The mobile app configs `mobile/config/development.json` and `mobile/config/production.json` are tracked in git and hold the setting names `env.apiEncryptionKey`, `env.apiEncryptionIvKey`, `env.apiDecryptionKey`, `env.apiDecryptionIvKey`. The portal keeping its copy server-side does not make the keys secret (native Appendix B S10, C12). |
| Access and refresh tokens | Yes. See 4.4. |
| Firebase web config, VAPID public key, Google Maps key | Yes, by design. |

## 3. Headers

### 3.1 Headers the Next.js server sends to the backend

| Header | Value | Source | Reference |
| --- | --- | --- | --- |
| `Content-Type` | `application/json` | Instance default | `useAxios.ts:73` |
| `env` | `test` | Instance default | `useAxios.ts:74` |
| `lang` | URL language (`x-lng`), else the cookie `{slug}-i18next`, else `en` | Request headers set by `middleware.ts:116-118` | `useAxios.ts:23-28`, `:75` |
| `Authorization` | `Bearer <accessToken>` from the panel cookie, when the cookie exists | Cookie chosen by `x-slug` | `useAxios.ts:11-36`, `useAxios.ts:81-86` |
| `User-Agent` | `axios/1.21.1` | axios default for Node | `portal/node_modules/axios/lib/adapters/http.js:915` |
| `Accept` | `application/json, text/plain, */*` | axios default | UNVERIFIED (axios behaviour) |

How `x-slug` and `x-lng` reach the action: `middleware.ts` sets them on the response; Next.js copies middleware response headers onto the request that the server action sees (`portal/node_modules/next/dist/server/lib/router-utils/resolve-routes.js:386-403`).

Not sent: no `timezone`, no `type`, no API key, no platform or device header, no fingerprint header, no `X-Forwarded-For`. The device id travels only in the login body and in the logout query (`deviceId=ADMIN-<FingerprintJS visitorId>`).

The refresh call sends `Authorization: Bearer <refreshToken>`, `env: test` and `lang` (`useAxios.ts:40-46`).

### 3.2 Requests the browser makes itself

| Call | Headers |
| --- | --- |
| Socket.IO | `auth: { token: <accessToken>, lang }`; `extraHeaders: { lang }`. With `transports: ["websocket"]` a browser cannot send extra headers, so only `auth` arrives (UNVERIFIED, browser WebSocket behaviour). |
| S3 presigned PUT | `Content-Type: <file type>` only (`uploadImageHelper.ts:119-121`). |
| S3 display GET | None. |
| Firebase, Google Maps, Nominatim | Library defaults. |

### 3.3 What the backend requires of a web client and of the app

| Requirement | Web portal | Native app |
| --- | --- | --- |
| `Authorization: Bearer` on guarded routes | Same | Same |
| `lang` | Optional; portal always sends it | Same |
| Encryption | Skipped with `env: test` | Required unless `env: test` (native §3.4) |
| User-Agent | Not required. From a browser the agent contains `Mozilla`, which blocks GUARD logins (403). From the Next.js server nothing is blocked (0.2). | Must not contain `Mozilla`, `Chrome`, `Safari` (native §2.5). ADMIN and SUB_ADMIN are blocked when it contains `okhttp`, `ReactNative` or `Dart`. |
| `Origin` | Must be in `corsOptions.ts`, or absent (server-to-server) | Absent |
| API key, platform header, fingerprint | Not required | Not required |
| `deviceId` | Free text; the portal sends `ADMIN-<visitorId>` | Device id |

## 4. Auth for admin and sub-admin

### 4.1 Login

Request, sent by the server action `login()` (`authAction.ts:24-39`), built in the browser (`login-form.tsx:67-81`):

| Member | Value |
| --- | --- |
| `email` or `mobile` | One of the two, chosen by a toggle |
| `password` | Plain text (no encryption, see 2.3) |
| `type` | `2` for email, `1` for mobile |
| `deviceId` | `ADMIN-` + FingerprintJS `visitorId` (`login-form.tsx:73`) |
| `loginUserType` | `1` on the admin slug (`3` company, `6` site, `0` otherwise) (`login-form.tsx:76`) |

No `pushToken` is sent at login.

Server checks in order (`authController.ts:74-193`):

| Check | Failure |
| --- | --- |
| User with that email or mobile and `isDeleted: 0` exists | 404 `user.user_not_found` |
| `loginUserType` 1 accepts only ADMIN and SUB_ADMIN (`authHelper.ts:5-25`). `0` skips the check. | 404 `user.user_not_found` |
| GUARD with a browser agent | 403 (never true from the portal) |
| ADMIN or SUB_ADMIN with an app agent | 403 (never true from the portal) |
| `isActive` is 1 | 403 `user.inactive_account` |
| SUB_ADMIN: the role is not switched off | 404 `role.role_inactive` |
| Password matches | 404 `validation.password_miss_match` |
| Company package (not for admins) | see native §5.2 |
| `google2faStatus` is 1 | 200 with `message: "2fa_enable"` and no `data` |

On success the server pushes a session into the Redis list (native §5.2) and answers `{ message, data: { accessToken, refreshToken, user } }`. `user` has `_id`, `name`, `email`, `mobile`, `profileImage`, `userType`, `roleId`, `google2faStatus`. No `attendanceTimezone` for admins. Tokens carry `id`, `userType`, `deviceId`.

What the portal does with the answer:

1. The server action writes a cookie named `security` with the two tokens, with no options (`authAction.ts:28`). See 4.4. It returns the whole body, tokens included, to the browser.
2. If `message` is `2fa_enable`, the browser shows the 2FA form (4.2).
3. If `user.userType` is GUARD, the browser shows a toast and stops. The tokens were already issued and the `security` cookie is already set (`login-form.tsx:103-106`). QUIRK.
4. Otherwise the browser writes the cookie `security-admin` with `js-cookie` (`login-form.tsx:108-122`), stores the user in the auth store (4.4), loads the permission list for SUB_ADMIN (4.10), and goes to `/{lng}/admin/dashboard`.

Error display: the action returns `{ error: <server body>, status: 2, errorCode: <HTTP status> }`; the form shows `error.error` through `handleApiError` (`validation.ts:39-64`).

Account enumeration (RISK): an unknown account and a wrong password give different messages, both with 404.

### 4.2 OTP and 2FA

| Flow | Endpoints | Notes |
| --- | --- | --- |
| Login with Google Authenticator (TOTP) | `POST /user/auth/google2fa-login` with `otp`, `email` or `mobile`, `type`, `deviceId`, `loginUserType`, `pushToken` (empty) (`google2fa.tsx:105-126`, `authAction.ts:158-173`) | Same response and cookie handling as login (`google2fa.tsx:73-98`). Tokens carry `id` and `userType` only (no `deviceId`). |
| Set up or switch 2FA (screen `/google_authenticator`) | `PUT /user/auth/generate-google-2fa`, `PUT /user/auth/google-2fa-check`, `POST /user/auth/google-2fa-verify` | JwtAuth only, no permission check. |
| Forgot password (email or SMS OTP) | `POST /user/auth/forgot-password` (rate-limited), `POST /user/auth/verify-otp` (not limited), `POST /user/auth/resend-otp` (rate-limited), `POST /user/auth/reset-password` | The OTP token is passed between screens in the URL query `?token=` (`portal/src/components/pages/auth/forgot-password.tsx:80`, `otp-verification.tsx:52`, `:168`) and kept in the cookie `forgot-data-admin`. |

RISK: `google2fa-login` (`authController.ts:328-433`) does not check the password, does not check that `google2faStatus` is 1, accepts ±2 time steps, and has no rate limit. Anyone who knows an admin's email can try TOTP codes without limit. If the account has a 2FA secret, a correct 6-digit guess logs in without the password.

### 4.3 What a session is made of

| Piece | Where | Notes |
| --- | --- | --- |
| Access token, refresh token | Cookie `security-admin` (4.4) | JWTs. Lifetimes `JWT_ACCESS_TIME` and `JWT_REFRESH_TIME` are UNVERIFIED (native C1). |
| Server session | Redis list keyed by user id | Native §5.2. |
| User profile | Local storage `security-admin-saas-storage` | 4.4. |
| Permission names (SUB_ADMIN) | Memory only | 4.10. |

### 4.4 Where tokens and user data are stored

| Name | Kind | Written by | Options | Content |
| --- | --- | --- | --- | --- |
| `security-admin` | Cookie | Browser, `js-cookie` (`login-form.tsx:108-122`, `google2fa.tsx:79-84`); server, on refresh (`useAxios.ts:48-60`) | `secure`, `sameSite: strict`, `path: /`, `expires` = now + `NEXT_PUBLIC_COOKIE_EXPIRE_TIME_HR` hours. Not `httpOnly` (js-cookie cannot set it, and the server write also omits it). | JSON text `{ accessToken, refreshToken }` |
| `security` | Cookie | Server action `login()` (`authAction.ts:28`) | None: not `httpOnly`, not `Secure`, no `SameSite`, session cookie | JSON text `{ accessToken, refreshToken }`. Read only on URLs without a panel slug. Never deleted on admin logout (`common.ts:11-24` deletes `security` only for an unknown slug). RISK. |
| `forgot-data-admin` | Cookie | Forgot-password screens | UNVERIFIED | Forgot-password state including the OTP flow token. |
| `admin-i18next` | Cookie | Language switch | | Language code. |
| `security-admin-saas-storage` | Local storage (zustand `persist`) | `createAuthStore.ts:36-55`, `:100` | | `isAuthenticated`, `adminData` (`_id`, `name`, `email`, `mobile`, `google2faStatus`, `profileImage`, `userType`, `roleId`, `attendanceTimezone`, `qrKey`, `qrGeneratedAt`), and `userAuthData`, which holds forgot-password tokens (`emailToken`, `mobileToken`, `token`). No access token. |

The cookie expiry and the token lifetimes are independent. The cookie can outlive the tokens (then the first API call fails, see 4.5) or expire first (then `middleware.ts` sends the user to login).

### 4.5 Refresh flow

`useAxios.ts:38-68` and `:112-137`, by code reading:

1. Any API response with HTTP 401, on the first try of that request, calls `refreshSessionToken()`.
2. It calls `GET /user/auth/refresh-token` with `Authorization: Bearer <refreshToken>`, `env: test`, `lang`.
3. The backend rotates the pair: it removes the old Redis element and pushes a new one (native §5.5 step 6). It answers in plain JSON because of `env: test`.
4. The portal runs `new Security().decrypt(response.data)` on that plain body. `decrypt()` throws "The payload is invalid." (`security.ts:63-66`).
5. The `catch` deletes the panel cookies (`deleteCookies(slug)`) and calls `redirect('/auth/login')`. Inside a server action `redirect()` throws a special error. That error rejects the axios call, and the action's own `try/catch` turns it into `{ status: 2, error: undefined }`.
6. The screen shows a generic error. The next navigation reaches `middleware.ts` without a cookie and is sent to `/{lng}/admin/auth/login`.

Result: the new tokens are thrown away, the old refresh token is already dead on the server, and the user is logged out. A portal session therefore lasts at most `JWT_ACCESS_TIME`. UNVERIFIED at runtime; it follows from the code.

Other refresh facts:

| Fact | Reference |
| --- | --- |
| One refresh per failed request (`prevRequest.retry`). | `useAxios.ts:121-133` |
| No single-flight. Every server action builds its own axios instance, so parallel 401s start parallel refreshes with the same single-use refresh token. Only one can win (native §5.5). | `useAxios.ts:10` |
| 406 is passed through without refresh. | `useAxios.ts:118-120` |
| 401s that a refresh cannot cure (`user.inactive_account`, `role.role_not_found`) also end in logout. | native Appendix B B10 |
| The redirect target `/auth/login` has no language or slug. | `useAxios.ts:65` |

### 4.6 Logout started by the user

`portal/src/components/layout/userMenu.tsx:45-89`:

1. Confirm dialog (SweetAlert2).
2. Compute `deviceId` = `ADMIN-<visitorId>` again with FingerprintJS.
3. Server action `logout()` (`authAction.ts:41-56`): `PATCH /user/auth/log-out?deviceId=<id>`, no body. On success it deletes `security-admin` and `forgot-data-admin`.
4. In the browser, whatever the result: clear the react-query cache and the auth store (`createAuthStore.ts:56-62`), go to `./auth/login`, show the message, disconnect the socket.

QUIRK: if the logout call fails, the cookie stays. `middleware.ts` then sees a token on the login page and redirects back to the dashboard, while the client store says "not logged in". UNVERIFIED at runtime.

The `security` cookie is never removed (4.4).

### 4.7 Forced logout

| Signal | Portal reaction | Reference |
| --- | --- | --- |
| Socket `forceLogout` `{ reason }` | Remove `security-admin` and `forgot-data-admin` with `js-cookie`, clear the store, disconnect the socket, toast `reason` (English text from the server), go to `/{lng}/admin/auth/login`. The logout endpoint is not called. | `SocketProvider.tsx:350-361` |
| HTTP 401 on any action | Refresh attempt, which logs out (4.5). | `useAxios.ts` |
| HTTP 406 shown through `handleApiError` | Full page load to `/{lng}/admin/permission_denied`. Not a logout. | `validation.ts:46-52` |
| HTTP 403 | Toast only. | `validation.ts` |

Causes that hit admin-panel users (native §5.7): sub-admin deleted or deactivated (`backend/src/controllers/role/roleController.ts:566-576`, `:625-636`), the sub-admin's role switched off (`roleController.ts:269-282`), password reset through forgot-password, password reset by another admin (`authController.ts:864-867`), nightly clean-up of expired sessions. A blocked or deleted user who is offline finds out at the next call (401).

### 4.8 `middleware.ts` route guard

Runs on every path except those excluded by the matcher (`api`, `_next/static`, `_next/image`, `favicon.ico`, `public`, `images`, `assets`; `middleware.ts:122-124`).

| Rule | Result | Lines |
| --- | --- | --- |
| `/firebase-messaging-sw.js` | Pass | 9-11 |
| `/{lng}/privacy-policy`, `/{lng}/terms-conditions`, `/{lng}/end-user-license`, `/{lng}/visitor-pass/*` | Public, pass | 31-44 |
| `/{lng}` with no panel cookie | Redirect to `/{lng}/company/auth/login` | 52-54 |
| No slug in the path | Redirect to `/{lng}/company`, `/{lng}/site` or `/{lng}/admin`, chosen by which panel cookie exists (company first) | 55-63 |
| `/{lng}` with a panel cookie | Redirect to that panel's dashboard | 65-71 |
| Slug not `admin`, `company` or `site` | Redirect to `/{lng}/not-found` | 73-75 |
| Path without the `/{lng}/{slug}` prefix | Redirect to add it | 91-95 |
| Not a public auth path and no `accessToken` in the panel cookie | Redirect to `/{lng}/{slug}/auth/login` | 98-109 |
| Login page with an `accessToken` | Redirect to dashboard | 111-114 |
| Otherwise | Pass, with response headers `x-slug` and `x-lng` | 115-119 |

Public auth paths per panel: `auth/login`, `auth/forgot-password`, `auth/otp-verification`, `auth/reset-password`.

What it does not do: it does not verify the JWT, its expiry or its account type. It only checks that the cookie parses as JSON and has `accessToken`. The language must be two lowercase letters to match.

### 4.9 How the panel decides admin, company or site

1. The URL slug decides the cookie, storage key, login type and device id prefix (0.3).
2. The server enforces the panel only at login, through `loginUserType` (4.1). After that, API routes know only the account type in the token.
3. In the browser, `MiddlewareProvider.tsx:69-147` checks each navigation against `routeConfiguration.ts`:
   - ADMIN (and COMPANY, SITE_MANAGEMENT, SITE_SUPERVISOR): the route's `userType` list must include the account type.
   - SUB_ADMIN: the route's `userType` must include 2, and the permission names under the `admin` key must all be held, or at least one when the route has `differentMatch` (`MiddlewareProvider.tsx:97-113`).
   - COMPANY_ROLE: the same with the `company` key.
   - `/dashboard`, `/permission_denied` and `/google_authenticator` are always allowed.
   - Otherwise go to `/{lng}/{slug}/permission_denied`.
4. The account type comes from local storage (`adminData.userType`), so it can be edited by the user. This guard is cosmetic; the server checks are in section 5.

The menu uses the same permission names (`portal/src/components/data/menuData.tsx:232-281`).

### 4.10 Sub-admin permission list

| Item | Fact | Reference |
| --- | --- | --- |
| Endpoint | `GET /role/permission-list`, JwtAuth SUB_ADMIN and COMPANY_ROLE, no permission middleware | `backend/src/routes/role/roleRoutes.ts:40-42` |
| Response | `{ message, data: ["<permissionName>", ...] }`; empty array when the role has none | `roleController.ts:179-198` |
| Loaded | Right after login (`login-form.tsx`, `google2fa.tsx`) and on every app load by react-query key `assignPermissionApi`, enabled for SUB_ADMIN and COMPANY_ROLE, no refetch on focus | `MiddlewareProvider.tsx:28-41` |
| Refreshed | On socket `roleUpdated` | `SocketProvider.tsx:339-348` |
| Stored | zustand store without persist (memory only) | `PermissionProvider.tsx:11-17` |
| Page check waits for it | `permissionReady` | `MiddlewareProvider.tsx` |

ADMIN has no permission list; every route allowed for type 1 is open to it.

## 5. Server-side gates for admin routes

### 5.1 Account type check

Each route lists the account types allowed: `JwtAuth([UserType.ADMIN, ...])` (`jwtAuth.ts:13-48`). Admin-only routes list `[ADMIN]` or `[ADMIN, SUB_ADMIN]`. A wrong type gets HTTP 406 with the untranslated text `Access denied. Required roles: [...], but your role is: ...` (`jwtAuth.ts:19-26`). The token checks before that are the ones in native §5.2. ADMIN and SUB_ADMIN skip the company package check.

### 5.2 `checkUserPermissionMiddleware`

`userPermission.ts:92-137`. Signature: `checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: [...], [UserType.COMPANY_ROLE]: [...] }, useOrLogic = false)`.

| Rule | Detail |
| --- | --- |
| Who is checked | Only SUB_ADMIN and COMPANY_ROLE. Every other type passes. |
| Bypass | Query `isPermission=true` (exact string) skips the check (`userPermission.ts:101-105`). Any sub-admin can add it to any request. RISK. |
| Default logic | ALL: the role must hold every name listed for the caller's type. |
| `useOrLogic = true` | ANY: at least one name. |
| Empty or missing list for the caller's type | Passes (`every` of an empty list is true). |
| Data source | Role and permission names are read from MongoDB on every request, so changes take effect at once. |
| No role | 401 `role.role_not_found`. In the portal a 401 means logout (4.5). |
| Missing permission | 406 `permission.module_access_denied` (translated). |

### 5.3 Routes open to SUB_ADMIN without a permission check

A script over `backend/src/routes` found 108 route definitions whose JwtAuth list includes SUB_ADMIN; 45 of them have no permission middleware. Count by regular expression, so treat it as approximate. Many are self-service and harmless (notifications, own profile, 2FA, push token, uploads, country lists). These are not:

| Route | Effect |
| --- | --- |
| `POST /permission/add`, `PUT /permission/edit`, `DELETE /permission/delete` | Change the permission catalogue itself. |
| `POST /role/role-template/add`, `PUT /role/role-template/edit`, `PUT /role/role-template/update-status`, `DELETE /role/role-template/delete` | Change role templates. |
| `POST /policy-templates/add-update-policy`, `DELETE /policy-templates/delete-policy` | Change policy templates. |
| `POST /user/account-delete-request-approval-reject` | Approve or reject account deletions. |
| `POST /upload/delete-s3-file` | Delete any S3 key (native Appendix B S3). |

### 5.4 Other server-side authorization gaps seen on the way

| Gap | Reference |
| --- | --- |
| `DELETE /company/delete-company?userId=` and `/company/update-status` allow COMPANY users and load the target by id with no ownership check. A company account can delete or switch off any user, including other companies. Not reachable from the admin panel, but it is the same backend. RISK. | `backend/src/routes/company/companyRouter.ts:45-58`, `backend/src/controllers/company/companyController.ts:417`, `:507` |
| `joinSupportChat` lets any connected user join any ticket room by id and receive its messages. RISK. | `supporChatHandler.ts:4-15` |

### 5.5 Rate limits

Only the four routes of native §6.5. Not limited: `login`, `google2fa-login`, `verify-otp`, `refresh-token`, every admin route.

The limiter key uses `requestIp.getClientIp(req)` (`rateLimiter.ts:72-85`). That library reads forwarding headers such as `X-Forwarded-For` first, and Express has no `trust proxy` setting. Two consequences:

- Behind the portal every request comes from the Next.js server's IP. For `forgot-password` and `resend-otp` the anonymous key is `<limiter><Mobile|Email>_<ip>`, so all portal users share 5 requests per hour. UNVERIFIED at runtime (depends on what the reverse proxy adds).
- A client that reaches the backend directly can choose its own `X-Forwarded-For` and reset its bucket. RISK.

### 5.6 CORS

| Fact | Reference |
| --- | --- |
| The allow-list is hard-coded: six origins, four `http://localhost:<port>` and two `https` hosts, one of them an ngrok tunnel. | `corsOptions.ts:1-8` |
| A request without `Origin` is allowed (server-to-server, curl, native apps). | `corsOptions.ts:12` |
| A listed origin gets `credentials: true` and methods GET, POST, PUT, DELETE, PATCH. | `corsOptions.ts:18-20` |
| An unlisted origin makes `cors` raise `Not allowed by CORS`. The global error handler answers HTTP 409 `{ "error": "Not allowed by CORS" }`, preflight included. | `corsOptions.ts:15`, `errorHandler.ts` |
| `helmetConfig.ts` also sets `Access-Control-Allow-Origin: <WEB_URL>` and `Access-Control-Allow-Credentials: true` on every response, before `cors` runs. | `helmetConfig.ts:42-44` |
| Socket.IO is created with `new Server(server)` and no `cors` option. Polling from another origin gets no CORS headers. WebSocket connections are not origin-checked, so any site can connect with a valid token. | `backend/src/server.ts:21` |

Would a new portal on a new domain be refused? Server-to-server calls from a Next.js server: no (no `Origin`). Browser calls to the REST API: yes, until the origin is added to `corsOptions.ts` (a code change; `WEB_URL` alone is not enough). Socket.IO over websocket: accepted.

### 5.7 Cookies and sessions on the server

The backend sets no auth cookie and has no session middleware. Auth is the Bearer JWT plus the Redis list (native §5.2). The i18n middleware may set an `i18next` cookie that nothing reads (native §2.3).

### 5.8 Security headers

| Layer | Headers | Reference |
| --- | --- | --- |
| Backend (helmet) | CSP `default-src 'self' <WEB_URL>`, `script-src` with `'unsafe-inline' 'unsafe-eval'`; `Referrer-Policy: no-referrer`; `X-Frame-Options: DENY`; `nosniff`; HSTS 50 years with preload when `NODE_ENV` is not `development`; `Cross-Origin-Embedder-Policy: credentialless`; `Cross-Origin-Opener-Policy: same-origin`; `Cross-Origin-Resource-Policy: cross-origin`; `X-Download-Options: noopen`. | `helmetConfig.ts:6-52` |
| Portal (`next.config.mjs`) | Off when `NEXT_PUBLIC_ENV=development`. Otherwise: `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()`, HSTS 2 years, COOP and CORP `same-origin`, and a CSP whose `script-src` has `'unsafe-inline' 'unsafe-eval'` and whose `connect-src`, `img-src` and `media-src` list the API, socket and image base URLs and several fixed hosts, with a `report-uri`. | `next.config.mjs` |

QUIRK: `Permissions-Policy: geolocation=()` disables geolocation for the portal's own pages, yet `SosSendModal.tsx` calls `navigator.geolocation`. UNVERIFIED at runtime.

## 6. Envelope, errors, lists and dates

### 6.1 Response envelope

Same as native §4: success `{ message?, data? }` or `{ data, meta }`; failure `{ error }` where `error` is a string, or for HTTP 422 an object of field path to message. With `env: test` all of it is plain JSON.

How the portal wraps it: every server action returns `response.data` on success, and on failure `{ error: <server body>, status: 2, errorCode: <HTTP status> }` (for example `authAction.ts:30-37`). Screens test `status == 2`. So the server's text is at `error.error`.

### 6.2 Error messages

| Source | Language |
| --- | --- |
| `message` and `error` from controllers, validation errors | Translated by the server from the `lang` header (`responseHandler.ts:54-79`). |
| JwtAuth wrong-type 406 | English, not translated. |
| `forceLogout` `reason` | English, not translated. |
| CORS refusal, decryption errors, uncaught errors (409 default) | English or raw error text (`errorHandler.ts`). |
| Rate limit 429 | `{ success: false, error }`, translated (`rateLimiter.ts:66-69`). |
| Portal-side fallbacks | `Something went wrong! Please try again.` (`validation.ts:62`) and translated UI strings. |

`handleApiError` (`validation.ts:39-64`): 406 goes to the permission-denied page; a string error becomes a toast; an object becomes form field errors.

### 6.3 Pagination, search, sorting

| Topic | Convention |
| --- | --- |
| Request | Query `page` (1-based) and `limit`; 54 list actions use them. No `page`/`limit` means "everything" (native §11.1). |
| Response | `meta` with `total`, `page`, `limit` (variants in native §11.2). The portal reads `meta.total` for page controls. |
| Search | Query `search` (49 actions). The backend puts it into MongoDB `$regex` without escaping in about 106 places (for example `companyController.ts:153-155`). Special characters can cause errors or slow queries. RISK (backend). |
| Filters | `status`, `fromDate`, `toDate`, `startDate`, `endDate`, `isActive` and module-specific members. |
| Sorting | No portal action sends a sort parameter. Order is fixed by each controller. Only `backend/src/controllers/task/taskController.ts` reads `sortOrder`. |

### 6.4 Dates and timezone for admin

| Fact | Reference |
| --- | --- |
| Wire formats are those of native §10.1: ISO-8601 UTC instants, `YYYY-MM-DD` dates, `HH:mm` times. | native §10.1 |
| Admins have no `attendanceTimezone` (not returned at login). The portal then uses the browser's zone (`moment.tz.guess()`) for "today". | `portal/src/lib/schedulingDateHelper.ts:13-18` |
| No timezone header is sent; the server does not read one. | 3.1 |
| Which timezone the server uses for day boundaries on admin lists that span several companies is UNVERIFIED (per record's company, or UTC fallback, native §10.2). | |

## 7. File uploads

### 7.1 Flow

`uploadS3File(files, folderName)` in `uploadImageHelper.ts:88-132`. The file has no `"use server"` directive and is called from client components, so it runs in the browser.

1. Server action `getUploadSignedURL` (`fileUpload.ts`, `"use server"`): `POST /upload/get-upload-signed-url` with `{ files: [{ fileType, fileSize, fileName, folderName }] }`. Answer `data`: `[{ url, fileKey }]`, one per file, in order.
2. Browser: for all files at once (`Promise.all`), `PUT` the raw bytes to `url` with `Content-Type: <file.type>`. The code builds a Node `Buffer` in the browser (`Buffer.from(await file.arrayBuffer())`); it relies on Next.js's browser polyfill (UNVERIFIED).
3. Return `fileKey` (or a list of `{ path: fileKey }`). Screens put that key into the feature's JSON body.
4. Optional thumbnail: server action `generateS3Thumbnail(s3Key)`: `POST /upload/generate-s3-thumbnail` with `{ s3Key }`; keep `data.thumbnail.s3Key` (`fileUpload.ts:79-99`). Native §7.3 and S2 apply (the original is cropped).
5. Delete: server action calling `POST /upload/delete-s3-file` with `{ fileKey }`.

No AWS credential is in the portal. The presigned URL is valid 60 s (`s3StorageHelper.ts:190`); parallel PUTs keep within that.

DEAD: `uploadFile` and the other multipart helpers at `uploadImageHelper.ts:6-63` post to `/upload-file`, whose route is commented out.

### 7.2 Folders, limits, display

| Item | Fact |
| --- | --- |
| Folder names used by the portal | `document` (most call sites), `profile`, `logo`, `support`, `image`, `asset`. Keys become `<folder>/<date>_<md5(name)>.<ext>` (`s3StorageHelper.ts:177-180`). |
| Server limits | None on type, size or count for presigned uploads (native §7.6). |
| Portal limits | Set per screen in the dropzone components. UNVERIFIED per screen; see the inventory files. |
| Display URL | `NEXT_PUBLIC_IMAGE_API_BASE_URL` + `/` + key (`s3ThumbnailHelper.ts:19-24`, and direct string joins in about 60 places). Objects are read without auth, so the bucket must allow public reads (native §7.8, UNVERIFIED). |
| S3 bucket CORS | Must allow `PUT` from the portal origin. Not in the repo: UNVERIFIED. |

## 8. Realtime (Socket.IO)

### 8.1 Connection

| Item | Fact | Reference |
| --- | --- | --- |
| Client | `socket.io-client` 4.8.4 | `portal/node_modules` |
| When | Once an `accessToken` is readable from the panel cookie | `SocketProvider.tsx:224-265` |
| Options | `auth: { token, lang }`, `transports: ["websocket"]`, `forceNew`, `reconnection` with 25 attempts, delay 2 to 5 s | `SocketProvider.tsx:227-242` |
| Server auth | `socket.handshake.auth.token` or the raw `authorization` header, checked with the same function as REST (Redis session, active user, package) | `socketHandler.ts:10-31` |
| Server state | `userId` → list of socket ids in an in-memory map. Targeted emits look up that map, so they reach only sockets on the same process. Several backend instances would need a shared adapter (UNVERIFIED deployment). | `socketProvider.ts:11-30` |
| Rooms | Support ticket rooms named by `ticketId` (join on request, no access check); chat rooms per conversation `commonId` and per user (`chatHandler.ts`) | `supporChatHandler.ts`, `chatHandler.ts` |
| On disconnect by the server | The client reconnects with the same token | `SocketProvider.tsx:251-256` |
| Token change | Not handled; the socket keeps the token it connected with | |

The JS-readable cookie is what lets the browser hand the token to the socket.

### 8.2 Events the admin side listens to

| Event | Payload | UI action | Emitted by |
| --- | --- | --- | --- |
| `notificationCount` | `{ count }` | Update the bell badge | On connect and with each notification (`socketProvider.ts:43`, `socketHelper.ts`) |
| `notification` | `{ type, data }` | Store it; when `type` is `new`, invalidate the react-query lists that match its kind (pending counts, attendance approvals, penalties, manual entries, missed selfies, peer verifications, leave, profile updates, account deletions, incident reports, complaints, tasks, support tickets) | `socketHelper.ts:32`, `:58-61` |
| `announcementUpdate` | `{ action, data }` | Store it; announcement screens refresh | `socketHelper.ts:139-157` |
| `roleUpdated` | `{}` | SUB_ADMIN: reload the permission list | `socketHelper.ts:80-93` |
| `forceLogout` | `{ reason }` | Forced logout (4.7) | `socketHelper.ts:65-78` |
| `sosAlert` | `{ type: "new", data }` or the active list | Dashboard SOS widget, shown when the user may see SOS alerts | `socketHelper.ts:171`, `:234`; `portal/src/components/common/dashboard/DashboardSosAlerts.tsx:64-98` |
| `supportSendMessage` | `{ ticketObj }` | Append the message in the open ticket chat | `backend/src/controllers/supportTicket/supportChatController.ts:766` |
| `closeTicket` | `{ ticketId, message }` | Close the open ticket chat | `supportChatController.ts:949` |
| `closeToPending` | | Same handler as `closeTicket` | Never emitted by the backend. DEAD listener. |
| `createTicket` | | Invalidate ticket lists and counts | Never emitted by the backend. DEAD listener. |
| `chatInbox`, `chatInboxUpdated`, `chatMessage`, `chatReadDone`, `chatCleared`, `chatConversationDeleted`, `chatConversationStopped`, `chatConversationResumed` | see `chatHandler.ts` | Recompute the chat unread badge | `chatHandler.ts` |
| Chat screen events: `chatContacts`, `chatGroupEligibleContacts`, `chatGroupCreated`, `chatGroupMembers`, `chatGroupUpdated`, `chatGroupMembersUpdated`, `chatGroupRemoved`, `chatGroupDeleted`, `chatMessages`, `chatMessageEdited`, `chatMessageDeleted`, `chatError` | see `chatHandler.ts` | Inbox screen (`/inbox`, open to ADMIN and SUB_ADMIN with no permission) | `chatHandler.ts` |

`newsUpdate` is emitted by the backend (`socketHelper.ts:119-125`) but the portal does not listen to it.

### 8.3 Events the admin side emits

| Event | Payload | When |
| --- | --- | --- |
| `chatGetInbox` | `{ page: 1, limit: 50 }` | On connect and whenever an inbox event arrives (`SocketProvider.tsx:384`) |
| `getActiveSosAlerts` | none | Dashboard SOS widget mounts |
| `joinSupportChat`, `leaveSupportChat` | `{ ticketId }` | Ticket chat opens and closes (`portal/src/components/common/support-ticket/Chat/ChatPage.tsx:454`, `:463`) |
| Chat screen: `chatGetContacts`, `chatGetMessages`, `chatSend`, `chatReply`, `chatEdit`, `chatDeleteMessage`, `chatRead`, `chatClear`, `chatDeleteConversation`, `chatCreateGroup`, `chatUpdateGroup`, `chatGetGroupMembers`, `chatAddGroupMembers`, `chatRemoveGroupMember`, `chatLeaveGroup`, `chatDeleteGroup` | see `chatHandler.ts` | `portal/src/components/common/inbox/InboxPage.tsx` through `portal/src/helpers/inboxSocketHelper.ts:95` |

Support-ticket messages are sent over REST, not over the socket. The chat protocol is large; its payloads belong in a separate spec.

## 9. Web push (Firebase)

| Item | Fact | Reference |
| --- | --- | --- |
| Client SDK | `firebase` 11.x, config from the `NEXT_PUBLIC_FIREBASE_*` settings | `portal/firebase-config.ts` |
| DEAD files | `portal/firebase.ts`, `portal/notification.ts` | |
| Service worker | `/firebase-messaging-sw.js`, registered after login. It loads the Firebase 9.22.1 compat scripts from Google's CDN and holds its own hard-coded Firebase config (it does not read the settings). | `NotificationProvider.tsx:61`, `sw.js` |
| Permission | Asked once after login. Brave gets a special message. | `NotificationProvider.tsx:125-165` |
| Token | `getToken` with `vapidKey: NEXT_PUBLIC_FIREBASE_VAPID_KEY` | `NotificationProvider.tsx:87` |
| Registration | Server action `subscribeToken`: `POST /notification/push-token` with `{ pushToken, deviceId: "ADMIN-<visitorId>" }`. When permission is denied, `pushToken` is empty, which unsubscribes that device and sets the user's `notification` flag to false. | `NotificationProvider.tsx:93`, `:137-147`; `portal/src/actions/notificationAction.ts:33`; `backend/src/controllers/notification/notificationController.ts:2124-2148` |
| Server side | Each token is subscribed to an FCM topic named by the user id; broadcast topics are `company`, `site`, `guard` | `backend/src/utils/helper/notificationHelper.ts:132-220` |
| Foreground | `onMessage` shows a toast only if the payload is for this panel's user: `data.userId` matches, or `data.broadcastTopic` matches the account type, or (old payloads) `data.userType` matches | `NotificationProvider.tsx:15-39`, `:173-185` |
| Background | `sw.js` shows a notification only for data-only messages; no user filter; no `notificationclick` handler, so a click does the browser default (UNVERIFIED) | `sw.js:23-47` |

Why the filter exists: one browser has one FCM token per service worker scope. If the admin and company panels are both logged in in the same browser, the same token is registered for both users, and each gets the other's pushes. The foreground filter hides them; background notifications are not filtered. QUIRK.

What admins get pushed: per-user notifications built in `notificationHelper.ts` and sent to the admin's user-id topic. The exact list of notification kinds sent to ADMIN and SUB_ADMIN is UNVERIFIED. Whether the user's `notification` flag stops pushes is UNVERIFIED.

## 10. i18n

| Item | Fact | Reference |
| --- | --- | --- |
| Languages | `en` (fallback), `ar`, `hi`, `ur`. `ne` and `ta` have files but are disabled. | `portal/src/i18n/settings.ts:1-9` |
| RTL | `ar` and `ur`. The page sets `dir` and `lang` on `document.documentElement` in the browser. | `settings.ts:15-20`; `portal/src/components/common/SwitchLanguage.tsx`, `google2fa.tsx:62-63` |
| Strings | `portal/src/i18n/locales/<lng>/translation.json` and `validations.json` | |
| Loading | `i18next-resources-to-backend` with dynamic `import()` of the JSON files, on the server (`i18n/index.ts`) and in the browser (`i18n/client.ts`) | |
| Browser detection | Cookie `{slug}-i18next`, then `<html lang>`, then the browser language | `portal/src/i18n/client.ts:15-29` |
| Source of truth | The URL segment `{lng}` | `middleware.ts` |
| To the server | Header `lang` = `x-lng` (URL language) on every server action | `useAxios.ts:23-28` |
| Saved on the account | Switching language also calls `updateUserLanguage` → `PUT /user/update-personal-profile` with `{ language }`, errors ignored | `SwitchLanguage.tsx:31`, `authAction.ts:127-129` |
| Server strings | Translated by the backend from `lang` (`en`, `ar`, `hi`, `ur`; native §2.4) | |

## 11. Exports and heavy client libraries

### 11.1 Exports

Pattern (example `portal/src/components/common/attendance/AttendanceList.tsx:496-545`, action `portal/src/actions/attendanceAction.ts:126-143`):

1. Server action: `GET <export endpoint>` with the list filters plus `exportType` (`1` Excel, `2` PDF; `clientCommon.ts:282-285`), `responseType: "arraybuffer"`.
2. The bytes go back to the browser as the action's return value. The server's `Content-Disposition` is ignored.
3. The browser builds a Blob with the MIME type, names the file `<prefix>-<YYYYMMDDHHmmss>.xlsx|.pdf` with the browser clock, and clicks a temporary link.
4. On failure the action returns `{ error, status: 2 }` and the screen shows a generic toast. The server's JSON error text is lost (it arrives as bytes).

There are 28 export references in `portal/src/actions`. The backend endpoints are those of native §8.1 plus admin-only ones (see the inventory files).

Client-side Excel: `xlsx` 0.18.5 writes workbooks in the browser for two payroll modals (`portal/src/lib/excelUtils.ts`, used by `ProcessPayrollModal.tsx` and `ReviewAllGuardModal.tsx`). It is not used to read user files. `jspdf` and `jspdf-autotable` are dependencies but nothing imports them (DEAD).

### 11.2 Heavy libraries

| Library | Used for |
| --- | --- |
| `@react-google-maps/api` | Maps and location pickers (5 components) |
| `@fullcalendar/*` | Calendar screen (`/calendar`) |
| `react-quill` | Rich text editors (CMS, news, leave policies) |
| `dompurify` | Used in one place only (`portal/src/modals/SendEmailViewModal.tsx`) |
| `react-h5-audio-player` | Audio player (`portal/src/components/ui/MP3AudioPlayer.tsx`) |
| `recharts` | Dashboard charts |
| `xlsx` | Client-side Excel writing (11.1) |
| `@tanstack/react-table` | Tables |
| `socket.io-client`, `firebase` | Sections 8 and 9 |
| `@fingerprintjs/fingerprintjs` | Device id |
| `crypto-js`, `php-serialize`, `base-64` | Server-side encryption (unused in practice) |
| `qrcode`, `react-qr-code` | Site QR codes |
| `moment`, `moment-timezone`, `date-fns`, `react-datepicker`, `react-day-picker`, `react-time-picker` | Dates |
| `sweetalert2`, `react-toastify`, `swiper`, `lottie-react`, `emoji-picker-react` | UI |

## 12. Security findings

Names and paths only. Items marked (backend) are not portal code but the new portal sits on top of them.

| # | Finding | Where |
| --- | --- | --- |
| F1 | Access and refresh tokens are in cookies readable by JavaScript (`security-admin`, `security-cmp`, `security-site`, `security`). Any XSS steals a full session, refresh token included. The login server action also returns the tokens to the browser. | `login-form.tsx:108-122`, `google2fa.tsx:79-84`, `authAction.ts:28` |
| F2 | The `security` cookie is set without `Secure`, `SameSite` or `httpOnly`, and is never deleted on admin logout. | `authAction.ts:28`, `common.ts:11-24` |
| F3 | HTML from the server is rendered with `dangerouslySetInnerHTML` without sanitising in announcements, news, policies, instructions and guard task details. The CSP allows `'unsafe-inline'` and `'unsafe-eval'`, so it does not stop injected script. Combined with F1 this is a session-theft path. Content is written by company and admin accounts; whether admin screens show HTML written by other accounts is UNVERIFIED. | `portal/src/modals/AnnouncementViewModal.tsx:67`, `:96`, `:203`; `NewsViewModal.tsx:66`, `:95`, `:211`; `PolicyViewModal.tsx:67`, `:96`, `:213`; `InstructionViewModel.tsx:98`; `portal/src/components/common/task/guardTaskDetails.tsx`; `next.config.mjs` |
| F4 | `isPermission=true` bypasses every sub-admin and company-role permission check on the server. The portal itself sends it in many places, so the server cannot simply drop it without portal changes. (backend) | `userPermission.ts:101-105` |
| F5 | About 45 routes open to SUB_ADMIN have no permission check, some of them administrative (5.3). (backend) | `backend/src/routes/permission/permissionRoutes.ts`, `roleRoutes.ts:129-151` and others |
| F6 | `POST /user/auth/google2fa-login` logs in with email plus TOTP code, without password, without checking that 2FA is on, without rate limit. (backend) | `authController.ts:328-433`, `authRoutes.ts:49-54` |
| F7 | No rate limit on `login` and `verify-otp`; the four limited routes key on an IP taken from spoofable headers, and behind the portal all users share one IP. Different messages for unknown user and wrong password allow account enumeration. (backend) | `authRoutes.ts`, `rateLimiter.ts:72-85`, `authController.ts:98`, `:122` |
| F8 | COMPANY accounts can delete or switch off any user through `/company/delete-company` and `/company/update-status`. (backend) | 5.4 |
| F9 | `joinSupportChat` has no access check; any logged-in socket can listen to any ticket. (backend) | `supporChatHandler.ts:4-15` |
| F10 | Logs leak secrets: `console.log(req.body)` prints the login body with the password; the API logger compares lower-cased keys against `accessToken` and `refreshToken` (camelCase), so tokens in bodies are never masked; it logs all request headers unmasked, `Authorization` included. (backend) | `authController.ts:76`, `apiLoggerMiddleware.ts:4`, `:49`, `:93` |
| F11 | A default super admin with hard-coded credentials is created at start when no ADMIN exists. Values not repeated here. (backend) | `backend/src/server.ts:23-35` |
| F12 | `env: test` turns encryption off in every environment, and the portal relies on it. The encryption keys are also tracked in git in the mobile configs. (backend) | `decryptData.ts:32`, `responseHandler.ts:17`; `mobile/config/development.json`, `mobile/config/production.json` (settings `env.apiEncryptionKey`, `env.apiEncryptionIvKey`, `env.apiDecryptionKey`, `env.apiDecryptionIvKey`) |
| F13 | The service worker holds a hard-coded Firebase web config instead of the `NEXT_PUBLIC_FIREBASE_*` settings. These are public identifiers, but they are fixed in the file and can differ from the build's environment. | `sw.js` (Firebase config object) |
| F14 | CORS allow-list is hard-coded and includes an ngrok tunnel and localhost origins; Socket.IO accepts any origin. (backend) | `corsOptions.ts:1-8`, `backend/src/server.ts:21` |
| F15 | The OTP reset token travels in the URL query (`?token=`), so it lands in browser history and server logs; the forgot-password tokens are also kept in local storage. | `forgot-password.tsx:80`, `otp-verification.tsx:52`, `:168`, `reset-password.tsx:108`; `createAuthStore.ts:25-34` |
| F16 | Page access control is client-side only and trusts `userType` from local storage. Harmless while the server checks hold, but F4 and F5 mean they often do not. | `MiddlewareProvider.tsx`, `middleware.ts` |
| F17 | Guard accounts get tokens from the portal login before the browser rejects them; the session stays in Redis and in the `security` cookie. | `login-form.tsx:103-106` |
| F18 | `app.listen()` without a port opens a second, random port next to the real server. (backend) | `backend/src/app.ts:54-58` |
| F19 | The refresh flow is broken (4.5) and has no single-flight; a failed logout leaves the auth cookie. | `useAxios.ts:38-68`, `authAction.ts:41-56` |
| F20 | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is in the browser bundle by design. It needs an HTTP-referrer and API restriction in Google Cloud. UNVERIFIED. | map components |
| F21 | Search text goes unescaped into MongoDB `$regex` in about 106 places. (backend) | for example `companyController.ts:153-155` |
| F22 | `POST /upload/delete-s3-file` deletes any key for any logged-in user (guards included); presigned uploads accept any folder, type and size. (backend) | `uploadHelper.ts:463-505`, `s3StorageHelper.ts:175-190` |
| F23 | The backend's helmet CSP also allows `'unsafe-inline'` and `'unsafe-eval'`. (backend) | `helmetConfig.ts:17` |

No real secret value was found in `portal/`, except the public Firebase web identifiers in `sw.js`. The encryption keys and default admin credentials named in F11 and F12 are in the files listed there.

## 13. Recommendations for the new admin portal

### 13.1 Keep keys and tokens off the browser

1. Use a backend-for-frontend (BFF): Next.js route handlers or server actions that call the API server-to-server, as the old portal does. The browser never sees the API base URL, the encryption keys or the JWTs.
2. Keep the session in an `httpOnly`, `Secure`, `SameSite=Strict` (or `Lax`) cookie with a `__Host-` prefix and `Path=/`. Either store the two JWTs in that cookie encrypted with a server-only secret, or keep them in a server-side store (for example Redis) and put only a random session id in the cookie.
3. Do not return tokens from server actions or route handlers to the browser. Return the user profile only.
4. Never write tokens or the permission list to local storage. Keep the profile and permissions in memory and reload them from the BFF on page load.
5. Implement refresh in the BFF:
   - Handle the plain-JSON answer (with `env: test`) or decrypt correctly (without it). Do not call `decrypt()` on a plain body.
   - Single-flight per session: one refresh at a time; requests that hit 401 meanwhile wait and replay once with the new token. A lock in the session store is needed if the BFF runs on several instances.
   - Write the rotated pair back to the session before replying.
   - Treat refresh 401, 404 or 409 as logout; keep the session on timeouts and 5xx (native §12 items 16-19).
   - Do not refresh on 401s a refresh cannot cure (`user.inactive_account`, `role.role_not_found`); log out or show the message.
6. Logout: always clear the session cookie and server session, then call `PATCH /user/auth/log-out?deviceId=` best-effort.
7. Encryption: decide with the backend owner (native C5). Option A: keep `env: test` from the BFF only, and ask the backend to accept it only from trusted callers. Option B: encrypt in the BFF with the four server-only settings (section 2.2 naming) and drop `env: test`. In both cases the keys stay on the server.
8. Socket.IO needs a token in the browser today. Options, best first:
   - Ask the backend for a short-lived, single-purpose socket ticket endpoint, and accept that ticket in `socketHandler.ts`.
   - Proxy the socket through the BFF (the BFF holds the JWT and relays events).
   - Interim: a BFF endpoint that returns the current access token to memory only, never to storage, reconnecting after each refresh. This keeps XSS exposure to one short-lived token instead of the refresh token.
9. Sanitise every server-provided HTML with DOMPurify (or render as text). Ship a strict CSP: no `'unsafe-eval'`, nonces or hashes instead of `'unsafe-inline'`, `connect-src` limited to the socket URL, S3 and Firebase.
10. Restrict the Google Maps key by HTTP referrer and API. Serve the Firebase service worker from a template filled from settings, not hard-coded values.
11. Never put OTP or reset tokens in URLs; keep them in the BFF session.
12. Send no `isPermission=true`. Gate screens on the permission list from `GET /role/permission-list`, and ask the backend to remove the bypass and to add permission checks to the routes of 5.3.

### 13.2 What the backend and hosting need

| Need | Detail |
| --- | --- |
| CORS | None for BFF calls (no `Origin`). If any REST call is made from the browser, add the new origin to `corsOptions.ts` (code change) and set `WEB_URL` to it; better, move the list to a setting. Remove the ngrok and localhost entries in production. |
| Socket.IO | Reachable from the browser at `NEXT_PUBLIC_SOCKET_URL` over websocket. Add an origin check (`allowRequest` or `cors.origin`) for the new domain. |
| S3 | Bucket CORS must allow `PUT` from the new origin; public read for display (UNVERIFIED today). |
| Firebase | Add the new domain to the Firebase web app's authorised domains if required; serve the service worker at the site root. UNVERIFIED. |
| Client IP | Forward the real client IP from the BFF (`X-Forwarded-For`) and configure `trust proxy` on the backend for exactly the proxies in front of it. Otherwise all admins share one rate-limit bucket and the activity log records the BFF's IP. |
| User-Agent | Forward the browser's `User-Agent` from the BFF, or accept that login and logout activity records show the BFF's agent. Keep it free of `okhttp`, `ReactNative` and `Dart` so admins are not blocked. |
| Base URL | Confirm whether the API base URL includes `/api` (native C2). |
| Timeouts | Give the BFF explicit timeouts (60 s for API calls, longer for exports) and a body limit for uploads that go through it (uploads should stay browser-to-S3). |

### 13.3 What a test or mock server must emulate

| Area | Behaviour to emulate |
| --- | --- |
| Paths | The REST paths in `endpoints.ts` used by admin screens, with `/gaurd` spelling, query and path parameter shapes. |
| Envelope | `{ message?, data? }`, `{ data, meta }` with `meta.total`, errors `{ error }` (string, or a field map with 422), rate-limit `{ success: false, error }`, the two unwrapped endpoints of native §3.4. |
| Encryption switch | Plain JSON when `env: test`; `{ mac, value }` otherwise, with test vectors from native §3.9. |
| Auth | Login with `loginUserType` 1 (ADMIN and SUB_ADMIN only, 404 otherwise); `2fa_enable` sentinel; `google2fa-login`; JWTs with `id`, `userType`, `deviceId`; a Redis-like session list where a token not in the list gives 401; single-use refresh rotation; logout removing one session. |
| Status codes | 401 (token problems, inactive user, missing role), 403 (inactive at login), 404 (unknown user, wrong password, inactive role), 406 (wrong account type with English text; missing permission with translated text), 409 (default error), 422 (validation map), 429. |
| Permissions | `GET /role/permission-list` returning names; ALL versus ANY semantics; `isPermission=true` bypass (so tests can prove the new portal never sends it). |
| Language | `lang` header selects the language of `message` and `error`. |
| Pagination | `page`, `limit`, "everything" when both are absent, `meta` variants. |
| Uploads | `POST /upload/get-upload-signed-url` returning `{ url, fileKey }` per file, a PUT target that accepts raw bytes for 60 s, `generate-s3-thumbnail`, `delete-s3-file`. |
| Exports | Binary GET with `exportType` 1 or 2, correct `Content-Type` and `Content-Disposition`; JSON error on failure. |
| Socket.IO | Handshake with `auth.token` (reject bad tokens), `notificationCount` on connect, server-pushed `notification`, `announcementUpdate`, `roleUpdated`, `forceLogout`, `sosAlert`, support-ticket room events, and the chat events the inbox uses. |
| Push | `POST /notification/push-token` accepting `{ pushToken, deviceId }`, empty token meaning unsubscribe. |
| CORS | Refusal of an unlisted `Origin` with 409, so browser-side calls are tested the way production treats them. |
