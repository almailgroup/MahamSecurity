# 01 — Networking: how the app talks to the API

Scope: environments, headers, payload encryption, response envelope, auth and session, timeouts and retries, file upload, downloads and exports, local storage, dates, pagination. Socket.IO events, push notifications and the request/response payload of each module are in the other specs in this folder; they appear here only where they touch the session.

Source of truth: the Flutter app (`mobile/`) for what the client does, the Node backend (`backend/`) for what the server accepts and returns. Where the two disagree both are stated. All `path:line` references are to this repository.

Markers used in this document:

| Marker | Meaning |
| --- | --- |
| UNVERIFIED | Could not be confirmed from code in this repository (for example it depends on a third-party package or on server configuration that is not checked in). |
| DEAD | Code exists in the Flutter app but nothing calls it. Do not port it. |
| QUIRK | Behaviour that looks unintended. Reproduce it or fix it on purpose; see Appendix B. |

Short names used for the files cited most often (each short name is one file):

| Short name | Full path |
| --- | --- |
| `interceptors.dart` | `mobile/lib/src/data/services/network/interceptors.dart` |
| `encryption.dart` | `mobile/lib/src/core/helper/encryption.dart` |
| `data_dependency.dart` | `mobile/lib/src/data/data_dependency.dart` |
| `environment.dart` | `mobile/lib/src/core/environment/environment.dart` |
| `api_client_service.dart` | `mobile/lib/src/data/services/api_client_service.dart` |
| `repository.dart` | `mobile/lib/src/core/base/repository.dart` |
| `request_handler.dart` | `mobile/lib/src/core/base/request_handler.dart` |
| `exceptions.dart` | `mobile/lib/src/core/base/exceptions.dart` |
| `bloc_observer.dart` | `mobile/lib/src/app/bloc_observer.dart` |
| `local_storage_service.dart` | `mobile/lib/src/data/services/local_storage_service.dart` |
| `export_service.dart` | `mobile/lib/src/data/services/export_service.dart` |
| `aws_upload_file_helper.dart` | `mobile/lib/src/utils/aws_upload_file_helper.dart` |
| `auth_repository.dart` | `mobile/lib/src/data/repository/auth_repository.dart` |
| `user_repository.dart` | `mobile/lib/src/data/repository/user_repository.dart` |
| `main_navigation_bloc.dart` | `mobile/lib/src/presentation/logic/main_navigation/main_navigation_bloc.dart` |
| `pagination_list_bloc.dart` | `mobile/lib/src/core/logic/pagination_list/pagination_list_bloc.dart` |
| `decryptData.ts` | `backend/src/middlewares/secure/decryptData.ts` |
| `encryptData.ts` | `backend/src/middlewares/secure/encryptData.ts` |
| `responseHandler.ts` | `backend/src/utils/handler/responseHandler.ts` |
| `errorHandler.ts` | `backend/src/utils/handler/errorHandler.ts` |
| `routehandler.ts` | `backend/src/utils/handler/routehandler.ts` |
| `validateRequest.ts` | `backend/src/utils/validations/validateRequest.ts` |
| `jwtAuth.ts` | `backend/src/middlewares/jwtAuth.ts` |
| `checkCompanyPackage.ts` | `backend/src/middlewares/checkCompanyPackage.ts` |
| `userPermission.ts` | `backend/src/middlewares/userPermission.ts` |
| `authController.ts` | `backend/src/controllers/user/authController.ts` |
| `authRoutes.ts` | `backend/src/routes/user/authRoutes.ts` |
| `redisHelper.ts` | `backend/src/utils/helper/redisHelper.ts` |
| `uploadHelper.ts` | `backend/src/utils/helper/uploadHelper.ts` |
| `s3StorageHelper.ts` | `backend/src/utils/helper/s3StorageHelper.ts` |
| `socketHelper.ts` | `backend/src/utils/helper/socketHelper.ts` |
| `i18n.ts` | `backend/src/i18n/i18n.ts` |
| `rateLimiter.ts` | `backend/src/utils/helper/rateLimiter.ts` |

## 0. Summary on one page

| Topic | Fact |
| --- | --- |
| Transport | HTTPS, JSON, REST-style paths under one base URL per environment. A second URL serves Socket.IO. Files live in an S3 bucket. |
| Base URLs | Production `https://maham.solutions/api`, development `https://maham.elaunchinfotech.in/api`. |
| Body encryption | Every non-empty JSON request body (POST, PUT, PATCH, DELETE) is sent as `{"mac": "...", "value": "..."}`. `value` = Base64(AES-256-CBC/PKCS7(JSON text)). `mac` = hex HMAC-SHA256. Every successful JSON response comes back in the same wrapper. Key and IV are fixed strings; one pair per direction. |
| Not encrypted | Query strings, GET requests, empty bodies, all error responses, binary downloads, S3 uploads, and any call that carries the header `env: test`. |
| Envelope | Success: HTTP 2xx with `{ "message"?, "data"? }` or, for paged lists, `{ "data", "meta" }`. Failure: HTTP 4xx/5xx with `{ "error": <string or object> }`, never encrypted. There is no `success` flag. |
| Auth | Login returns `accessToken` and `refreshToken` (JWTs). The access token goes in `Authorization: Bearer <token>`. On HTTP 401 the client calls `GET /user/auth/refresh-token` with the refresh token as the Bearer value; both tokens are rotated. |
| Session store | Server keeps each session as one entry in a Redis list keyed by user id. A token that is not in that list is rejected even if its signature is valid. |
| Forced logout | Socket event `forceLogout`, or a refresh call that fails with 401/404/409. In the Flutter app also any HTTP 403 that reaches the global error handler (QUIRK, 4.8). |
| Uploads | No multipart endpoint is in use. Files go straight to S3 with a presigned PUT URL (valid 60 seconds) obtained from `POST /upload/get-upload-signed-url`. |
| Downloads | Exports and payslips are plain binary GETs saved to the Downloads folder (Android) or the app Documents folder (iOS). |
| Language | Header `lang`: `en`, `ar`, `hi` or `ur`. Server messages, validation errors and exports follow it. |
| Paging | Query `page` (1-based) and `limit` (default 10). The client detects the end of a list by a short page, not by `meta`. |
| Timeouts | 60 s connect, 60 s send, 60 s receive on the API client. |

## 1. Environments

### 1.1 Settings

The Flutter app has no runtime configuration file. Settings are compile-time constants passed with `--dart-define-from-file=config/<name>.json` (`mobile/README.md:29-44`) and read with `String.fromEnvironment('env.<name>')` (`environment.dart:15-28`). The JSON files are flat objects whose keys contain the dot literally, for example `"env.apiBaseUrl"`.

| Setting name | Purpose | Read at | Secret |
| --- | --- | --- | --- |
| `env.baseUrl` | Not used. Declared (`environment.dart:17`) but no code reads it. | none | no |
| `env.apiBaseUrl` | Base URL of the REST API. | `data_dependency.dart:35`, `export_service.dart:16`, payslip download blocs (section 8) | no |
| `env.socketUrl` | Socket.IO server URL. | `data_dependency.dart:70` | no |
| `env.apiEncryptionKey` | AES key and HMAC key for request bodies. | `data_dependency.dart:53` | yes |
| `env.apiDecryptionKey` | AES key and HMAC key for response bodies. | `data_dependency.dart:54` | yes |
| `env.apiEncryptionIvKey` | AES IV for request bodies. | `data_dependency.dart:55` | yes |
| `env.apiDecryptionIvKey` | AES IV for response bodies. | `data_dependency.dart:56` | yes |
| `env.googleServerClientId` | Not used. Empty in every config file. | none | no |
| `env.bucketName` | S3 bucket name, used to build file display URLs. | `environment.dart:43` | no |
| `env.region` | S3 region, used to build file display URLs. | `environment.dart:43` | no |

Values per environment file (secrets are not reproduced here; read them from the config files or the owner's secret store):

| Setting | `mobile/config/development.json` | `mobile/config/production.json` | `mobile/config/staging.json` |
| --- | --- | --- | --- |
| `env.apiBaseUrl` | `https://maham.elaunchinfotech.in/api` | `https://maham.solutions/api` | empty string |
| `env.baseUrl` | same as `env.apiBaseUrl` | same as `env.apiBaseUrl` | empty string |
| `env.socketUrl` | `https://maham.elaunchinfotech.in` | `https://maham.solutions` | empty string |
| `env.bucketName` | `maham-app` | `maham-prod` | `maham-app` |
| `env.region` | `eu-west-2` | `eu-west-2` | `eu-west-2` |
| `env.apiEncryptionKey`, `env.apiDecryptionKey` | present, 32 ASCII characters each | present, 32 ASCII characters each | empty |
| `env.apiEncryptionIvKey`, `env.apiDecryptionIvKey` | present, 16 ASCII characters each | present, 16 ASCII characters each | keys absent from the file |
| `env.googleServerClientId` | empty | empty | empty |

Checked without printing the values:

- In both usable files the encryption key differs from the decryption key, and the encryption IV differs from the decryption IV.
- `development.json` and `production.json` hold the same four key and IV values. The two environments differ only in hosts and bucket.
- `staging.json` cannot produce a working build (no URLs, no keys). Treat staging as not existing.

### 1.2 How URLs are composed

| Kind | Rule | Example (production) |
| --- | --- | --- |
| REST call | `env.apiBaseUrl` + path. Every path in the app starts with `/`. | `https://maham.solutions/api/user/auth/login` |
| Socket.IO | `env.socketUrl`, default Socket.IO path (`backend/src/server.ts:21` creates the server with default options). No `/api` prefix. | `https://maham.solutions` |
| File display | `https://{env.bucketName}.s3.{env.region}.amazonaws.com/` + stored key (`environment.dart:41-43`). See 7.8. | `https://maham-prod.s3.eu-west-2.amazonaws.com/profile/1717482510123_0cc175b9c0f1b6a831c399e269772661.jpg` |

The Node application mounts its routers at `/` (`backend/src/app.ts:47`, `backend/src/routes/index.ts:65-117`); the string `/api` does not appear in the backend routing code. The `/api` segment in the base URL is therefore removed by the reverse proxy in front of Node. The proxy configuration is not in the repository: UNVERIFIED.

First path segment of every route group (`backend/src/routes/index.ts:65-117`). The misspelling `/gaurd` is real and must be kept.

| | | | |
| --- | --- | --- | --- |
| `/upload` | `/policy-templates` | `/user` | `/gaurd` |
| `/company` | `/email-smtp` | `/instruction` | `/site` |
| `/site-supervisor` | `/visitor` | `/package` | `/shifting` |
| `/scheduling` | `/countries` | `/common` | `/leave-policy` |
| `/leave-setting` | `/attendance` | `/leave` | `/holiday-setting` |
| `/sos` | `/availability-setting` | `/note` | `/feedback` |
| `/support` | `/payroll` | `/task` | `/permission` |
| `/role` | `/dashboard` | `/notification` | `/complain` |
| `/cms` | `/setting` | `/admin-setting` | `/company-leave-policy` |
| `/profile-update-requests` | `/incident-report` | `/incident-types` | `/penalty-options` |
| `/news` | `/announcements` | `/penalties` | `/assets` |
| `/selfie-reminders` | `/peer-verifications` | `/send-notification` | `/send-email` |
| `/policies` | `/grace-config` | `/guard-groups` | `/delivery` |

A path that matches no route returns Express's default 404 page, which is HTML, not JSON. Example: the Flutter client declares `GET /user/auth/get-version` (`api_client_service.dart:1831-1837`) but the backend has no such route, and nothing in the app dispatches the event that would call it (DEAD).

### 1.3 Native mapping

| Flutter | iOS (SwiftUI) | Android (Kotlin) |
| --- | --- | --- |
| `--dart-define-from-file=config/development.json` | Build configuration `Development` with an `.xcconfig` | Product flavor `development` with `buildConfigField` |
| `--dart-define-from-file=config/production.json` | Build configuration `Production` with an `.xcconfig` | Product flavor `production` with `buildConfigField` |

Keep the ten setting names (without the `env.` prefix if preferred) so the three codebases can be compared. The four key and IV settings ship inside the app binary in the Flutter build as well; whether to keep them out of version control in the native projects is an owner decision (Appendix C).

## 2. Headers

### 2.1 Headers the app sends on every API call

The API client is one Dio instance with one interceptor (`data_dependency.dart:33-61`, `interceptors.dart:85-112`).

| Header | Value | Where the value comes from | What the server does with it |
| --- | --- | --- | --- |
| `Accept` | `application/json` | Default option (`data_dependency.dart:39`) | Not read. |
| `Content-Type` | `application/json` | Default option (`data_dependency.dart:39`). Sent on every method, including GET. | `express.json()` parses the body only when this is a JSON type (`backend/src/app.ts:34`). On the client it is also the condition that switches body encryption on (`interceptors.dart:103`). |
| `Authorization` | `Bearer <access token>` | Preference `session_token`. Added only when the stored token is non-empty (`interceptors.dart:87-93`). | Required on every route guarded by `JwtAuth`. The server takes the text after the first space (`jwtAuth.ts:85-90`); the word before the space is not checked. |
| `lang` | `en`, `ar`, `hi` or `ur` | Preference `language_code`, or `en` when nothing is stored (`interceptors.dart:94`). | Selects the language of `message`, of `error`, of validation messages and of exported files. See 2.4. |
| `type` | `1` | Constant (`interceptors.dart:88`) | Not read anywhere in `backend/src`. |
| `timezone` | Device time zone name as Dart reports it, for example `+03` or `IST` | `DateTime.now().timeZoneName` (`interceptors.dart:89`) | Not read anywhere in `backend/src`. The server uses the company timezone stored in the database (section 10). |
| `User-Agent` | Not set by the app. The Dart HTTP stack sends `Dart/<version> (dart:io)`: UNVERIFIED in repo (Dart SDK behaviour). | Platform default | Read at login and logout. See 2.5. |
| `env` | `test` | Only on the calls listed in 3.4. Never by default (`interceptors.dart:95` is commented out). | Turns body encryption off in both directions (`decryptData.ts:32`, `responseHandler.ts:17`, `responseHandler.ts:46`). |

A native client can drop `type` and `timezone` without changing server behaviour. Keeping them is harmless.

### 2.2 Headers of the other HTTP clients in the app

| Call | Client | Headers | Reference |
| --- | --- | --- | --- |
| Token refresh | Second Dio instance with the same base options and no interceptor | `Authorization: Bearer <refresh token>`, `Accept-Language: <language_code or en>`, `Content-Type: application/json`, `Accept: application/json`. No `lang`, no `type`, no `timezone`. | `interceptors.dart:166-179`, `data_dependency.dart:43` |
| Excel and PDF exports | `ExportService` Dio instance | `Authorization: Bearer <access token>`, `env: test`, `lang` | `export_service.dart:37-41` |
| Payslip PDF | Bare `Dio()` | `Authorization: Bearer <access token>`, `env: test`, `Content-Type: application/json`. No `lang`. | `mobile/lib/src/presentation/ui/profile/options/payslips/payslips_details/logic/payslips_details_bloc.dart:68-75`, `mobile/lib/src/presentation/ui/profile/options/company_payroll/release_salary/logic/release_salary_bloc.dart:112-123` |
| S3 upload | Bare `Dio()` | `Content-Type: <MIME type of the file>`, `Content-Length: <byte count>`. No `Authorization`. | `aws_upload_file_helper.dart:51-55`, `aws_upload_file_helper.dart:104-108` |
| Socket.IO handshake | socket_io_client | Extra header `authorization: <access token>` with no `Bearer ` prefix | `mobile/lib/src/data/services/socket_client_service.dart:108`, `backend/src/socket/socketHandler.ts:12-14` |

The refresh call sends `Accept-Language`, which the server never reads: language detection is configured with `order: ["header"]` and `lookupHeader: "lang"` (`i18n.ts:32-38`), and with that option the detector reads only the `lang` header. The `message` of a refresh response is therefore always English. It is not shown to the user.

### 2.3 Headers the server reads

| Header | Required | Read at | Effect | When missing |
| --- | --- | --- | --- | --- |
| `Authorization` | On guarded routes | `jwtAuth.ts:85-90`; refresh at `authController.ts:657`; logout at `authController.ts:725`; socket at `backend/src/socket/socketHandler.ts:12` | Identifies the session. | HTTP 401, `error` = text of key `auth.token_not_found` ("Token not found."). |
| `Content-Type` | When a body is sent | `backend/src/app.ts:34-35` | Body is parsed as JSON (limit `100mb`) or URL-encoded form (limit `100mb`). | Body is ignored; the handler sees an empty body. |
| `lang` | No | `i18n.ts:32-38`, `jwtAuth.ts:17`, `jwtAuth.ts:31-34`, `validateRequest.ts:19-20`, `backend/src/utils/helper/exportLanguageHelper.ts:5-9` | Response language. Supported: `en`, `ar`, `hi`, `ur` (`i18n.ts:7-14`). | `en` (`i18n.ts:6`, `i18n.ts:26`). One exception: `backend/src/controllers/cms/cmsController.ts:91` falls back to `ar`. |
| `env` | No | `decryptData.ts:32`, `responseHandler.ts:17`, `responseHandler.ts:46` | Value `test` disables request decryption and response encryption. There is no check of `NODE_ENV`, so this works in production too. | Encryption stays on. |
| `User-Agent` | No | `authController.ts:86-93`, `authController.ts:342-348`, `authController.ts:720-722` | Decides which account types may log in from this client (2.5) and is written to the activity log. | Treated as an empty string. |
| `x-client-type` | No | `authController.ts:94` | Read into a variable that is never used. | Nothing. |

Response headers a client may rely on: `Content-Type` (JSON or the file type), `Content-Disposition: attachment; filename="..."` on exports, `RateLimit-Policy`, `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` and `Retry-After` on the four rate-limited routes (section 6.5). The i18n middleware is configured with `caches: ["cookie"]` (`i18n.ts:38`) and may set a cookie named `i18next`; nothing reads it back (`order: ["header"]`). A native client can ignore cookies.

### 2.4 Language

1. The app stores the chosen language code in the preference `language_code` (`local_storage_service.dart:31-39`). The getter used at start-up returns `en` when nothing is stored (`mobile/lib/src/data/repository/common_repository.dart:53-55`), so a fresh install starts in English regardless of the device language.
2. Every API request carries that code in `lang`.
3. Server strings come from `backend/src/i18n/locales/{en,ar,hi,ur}/translation.json`. A key that has no translation is returned as the key itself. Two keys used by the auth code have no translation and therefore always come back as raw keys: `auth.access_token_missing1` (`jwtAuth.ts:51`) and `2fa_enable` (`authController.ts:129`, used as a sentinel, see 5.1).
4. Arabic (`ar`) and Urdu (`ur`) are right-to-left. The server renders exported PDFs right-to-left for those two (`backend/src/utils/helper/exportLanguageHelper.ts:20-23`).

### 2.5 The User-Agent rule at login

`POST /user/auth/login` and `POST /user/auth/google2fa-login` classify the client by substring tests on `User-Agent` (`authController.ts:86-93`, `authController.ts:342-348`):

| Flag | True when `User-Agent` contains |
| --- | --- |
| `isBrowser` | `Mozilla` or `Chrome` or `Safari` |
| `isReactNative` | `okhttp` or `ReactNative` |
| `isFlutter` | `Dart` |

| Rule | Result | Reference |
| --- | --- | --- |
| Account type GUARD (5) and `isBrowser` | HTTP 403, key `user.user_not_login_web` ("This user has not logged in through the web") | `authController.ts:103-105`, `authController.ts:353-355` |
| Account type ADMIN (1) or SUB_ADMIN (2) and (`isReactNative` or `isFlutter`) | HTTP 403, key `user.user_not_login_app` ("This user has not logged in through the app") | `authController.ts:106-111`, `authController.ts:356-361` |

Consequences for the native apps:

- The `User-Agent` must not contain `Mozilla`, `Chrome` or `Safari`, otherwise guards cannot log in. The default agents qualify: OkHttp sends `okhttp/<version>`, URLSession sends `<bundle name>/<build> CFNetwork/<version> Darwin/<version>` (both UNVERIFIED in repo; platform behaviour).
- With OkHttp's default agent the server still blocks ADMIN and SUB_ADMIN, as it does for Flutter. With URLSession's default agent none of the three flags is true, so the server would no longer block an admin on iOS. The Flutter app also blocks account types client-side: only types 3, 4, 5 and 8 may enter (`mobile/lib/src/utils/enum.dart:80-93`). Keep that client-side check; whether the backend should also recognise the new native agent is in Appendix C.

## 3. Payload encryption

### 3.1 Algorithm

Client: `encryption.dart:31-72` and `interceptors.dart:50-73`. Server: `encryptData.ts:6-24` and `decryptData.ts:9-41`. The web portal implements the same scheme in `portal/src/security/security.ts:15-79`.

| Item | Value |
| --- | --- |
| Cipher | AES with a 256-bit key (`aes-256-cbc` in Node, `AES(key, mode: AESMode.cbc)` in Dart) |
| Mode | CBC |
| Padding | PKCS#7. Node applies it by default. The portal sets `CryptoJS.pad.Pkcs7` explicitly (`portal/src/security/security.ts:23`). The Dart code relies on the default of the `encrypt` package's `AES` constructor (`encryption.dart:39`). |
| Key bytes | The key setting is a 32-character ASCII string. Its UTF-8 bytes are the key (`Key.fromUtf8`, `encryption.dart:37`; Node treats a string key as UTF-8). No Base64 or hex decoding, no key derivation. |
| IV bytes | The IV setting is a 16-character ASCII string. Its UTF-8 bytes are the IV (`IV.fromUtf8`, `encryption.dart:38`). The IV is the same for every message. It is not sent on the wire. |
| Plaintext | The JSON text of the body, encoded as UTF-8. |
| `value` | Standard Base64 (alphabet `A-Z a-z 0-9 + /`, with `=` padding, no line breaks) of the ciphertext bytes. |
| MAC algorithm | HMAC-SHA256 |
| MAC key | The same key bytes as the AES key of that direction (`encryption.dart:40`, `encryptData.ts:12`). |
| MAC input | The ASCII string `Base64(IV bytes)` immediately followed by `value`, with no separator (`encryption.dart:69-71`, `encryptData.ts:13-18`). |
| `mac` | The 32-byte HMAC result as 64 lowercase hexadecimal characters. |

### 3.2 Which key pair is used in which direction

There are two independent key+IV pairs. Each side names them from its own point of view, so the names cross over.

| Direction | App setting names | Server setting names | App code | Server code |
| --- | --- | --- | --- | --- |
| Request body (app encrypts, server decrypts) | `env.apiEncryptionKey`, `env.apiEncryptionIvKey` | `API_KEY_DEC`, `API_DECRYPT_VI_KEY` | `interceptors.dart:19`, `interceptors.dart:55` | `decryptData.ts:7-8`, `decryptData.ts:11` |
| Response body (server encrypts, app decrypts) | `env.apiDecryptionKey`, `env.apiDecryptionIvKey` | `API_KEY_ENC`, `API_ENCRYPT_VI_KEY` | `interceptors.dart:20`, `interceptors.dart:67` | `encryptData.ts:4-5`, `encryptData.ts:7` |

The server's values are environment variables that are not in the repository, so the equality "app encryption key = server `API_KEY_DEC`" follows from the code paths above, not from comparing values.

### 3.3 The JSON wrapper

```json
{ "mac": "<64 lowercase hex characters>", "value": "<Base64 ciphertext>" }
```

Exactly these two members, in either order (`encryption.dart:16-18`, `encryptData.ts:20-23`). The HTTP `Content-Type` stays `application/json`.

### 3.4 What is encrypted and what is exempt

Requests (client rule at `interceptors.dart:50-60` and `interceptors.dart:103-109`, server rule at `decryptData.ts:30-41` and `decryptData.ts:12-24`):

| Case | Client | Server |
| --- | --- | --- |
| POST, PUT, PATCH or DELETE with a non-empty JSON object or array body | Encrypts. The plaintext is `jsonEncode(body)`. | Decrypts `body.value`, then `JSON.parse`, and replaces the request body with the result. |
| Any method with no body | Sends no body. | Passes through (`Object.keys(req.body ?? {}).length` is 0). |
| Body is an empty object `{}` or empty array | Sends it as is, unencrypted. Examples: `POST /user/account-delete-request` (`api_client_service.dart:135`), `POST /peer-verifications/{id}/close` without a note (`api_client_service.dart:3082-3087`). | Passes through. |
| GET | The app never sends a body on GET (one DEAD exception, `api_client_service.dart:1762-1764`). | Never decrypts on GET (`decryptData.ts:31`). |
| Header `env: test` | Sends the body as plain JSON (`interceptors.dart:104-105`). Used by `POST /feedback/add-feedback` (`api_client_service.dart:104-110`) and `POST /incident-report/assign-incident-report` (`api_client_service.dart:1591-1604`). | Skips decryption (`decryptData.ts:32-33`). |
| Non-empty JSON body without a `value` member and without `env: test` | Does not happen. | HTTP 400 `{ "error": "ENCRYPT_DATA_IS_REQUIRED" }` (`decryptData.ts:20`, then `errorHandler.ts:30-34`). The text is a constant, not translated. |
| `multipart/form-data` | DEAD: `uploadProfilePicture` posts a form to `/upload-file` (`api_client_service.dart:237-240`) but nothing calls it and the server route is commented out (`backend/src/routes/index.ts:62`). | Would pass through, because the JSON parser leaves the body empty. |
| PUT to a presigned S3 URL | Raw file bytes. Does not go through the API client at all. | Not applicable. |

Every non-GET route has the decryption step in front of it: all routers are registered with `apiRouteHandler(..., false)` and no route sets `isEncrypt: false` (`routehandler.ts:10-14`).

Responses (server rule at `responseHandler.ts:9-52`, client rule at `interceptors.dart:114-130` and `interceptors.dart:62-73`):

| Case | Server | Client |
| --- | --- | --- |
| Success built by `prepareSuccessResponse` or `preparePaginationResponse`, request without `env: test` | Encrypts `JSON.stringify(payload)` and sends the wrapper. This applies to GET responses too. | If the response `Content-Type` contains `application/json` and the decoded body is an object with a `mac` member, decrypts and replaces the body with the parsed plaintext. |
| Same, request with `env: test` | Sends the payload as plain JSON (`responseHandler.ts:31-33`, `responseHandler.ts:47-49`). | No `mac` member, so the body is used as is. |
| Any error response (4xx, 5xx) | Always plain JSON: `prepareErrorResponse` (`responseHandler.ts:77`), validation errors (`validateRequest.ts:32`), the global error handler (`errorHandler.ts:20-34`), the rate limiter (`rateLimiter.ts:67-70`). | Error bodies are not passed through decryption (`interceptors.dart:132-164`). |
| Two success responses that bypass the helper | `GET /setting/v2/get-setting` returns the settings document itself, plain, with no `data` wrapper (`backend/src/controllers/setting/settingController.ts:206`, `:221`). `GET /profile-update-requests/{requestId}` does the same (`backend/src/controllers/profileUpdateRequest/profileUpdateRequestController.ts:716`). | No `mac` member, so used as is. |
| Binary downloads (exports, payslip) | Raw bytes with `Content-Type` of the file. | Not decrypted. |

### 3.5 Query parameters and paths

Query strings and path segments are never encrypted. They are sent as ordinary URL components over TLS. The server reads them from `req.query` and `req.params` untouched; the decryption step only looks at `req.body`.

Conventions the Flutter client follows for query values:

| Value type | On the wire | Example |
| --- | --- | --- |
| Integer | Decimal digits | `page=1&limit=10` |
| Boolean | `true` or `false` | `isPermission=true` (`api_client_service.dart:970`, `:1693`) |
| String | Percent-encoded UTF-8 | `search=...` |
| List of ids | One comma-joined string built by the caller | `guardIds=<id1>,<id2>` (`api_client_service.dart:1811`) |
| Null | The key is left out | `includeIfNull: false` on the request models, for example `mobile/lib/src/data/services/network/request/common.dart:7` |

The flag `isPermission=true` is a cross-cutting convention: for account types COMPANY_ROLE (4) and SUB_ADMIN (2) the server skips the role-permission check when the query contains exactly `isPermission=true` (`userPermission.ts:101-105`). Send it only where the Flutter client sends it; the per-module specs list those calls.

### 3.6 Encode procedure (request body)

Inputs: `K_req` = UTF-8 bytes of `env.apiEncryptionKey` (32 bytes), `IV_req` = UTF-8 bytes of `env.apiEncryptionIvKey` (16 bytes), `body` = the JSON value to send.

1. If the method is GET, or `body` is absent, or `body` is an empty object or empty array: send `body` unchanged and stop. (The Flutter client also stops here for the two calls that carry `env: test`, 3.4.)
2. Serialize `body` to compact JSON text `P`. Any valid JSON serialization works, because the server only parses it. Numbers must be JSON numbers and booleans JSON booleans: the request validators are strict (for example `type` must be a number, `backend/src/utils/validations/user/authValidator.ts:7-11`).
3. Encode `P` as UTF-8 bytes.
4. Encrypt with AES-256-CBC, PKCS#7 padding, key `K_req`, IV `IV_req`. Call the result `C`.
5. `value` = standard Base64 of `C`, padded, on one line.
6. `ivB64` = standard Base64 of `IV_req`. This is a constant 24-character string for a given IV.
7. `mac` = lowercase hex of HMAC-SHA256(key = `K_req`, message = ASCII bytes of `ivB64 + value`).
8. Send `{"mac": mac, "value": value}` with `Content-Type: application/json`.

### 3.7 Decode procedure (response body)

Inputs: `K_res` = UTF-8 bytes of `env.apiDecryptionKey`, `IV_res` = UTF-8 bytes of `env.apiDecryptionIvKey`.

1. Only for HTTP 2xx responses whose `Content-Type` contains `application/json`. Parse the body as JSON.
2. If the result is not an object, or has no `mac` member: it is a plain response. Use it as is and stop.
3. Compute `expected` = lowercase hex of HMAC-SHA256(key = `K_res`, message = ASCII bytes of `Base64(IV_res) + value`).
4. Compare `expected` with `mac`. If they differ, fail the request.
5. Base64-decode `value`, decrypt with AES-256-CBC, PKCS#7, key `K_res`, IV `IV_res`.
6. Decode the plaintext as UTF-8. If it is empty, the payload is empty; otherwise parse it as JSON. The result is the envelope described in section 4.

Difference to note: on a MAC mismatch, a decryption error or a JSON error the Flutter interceptor swallows the exception and hands the still-encrypted `{mac, value}` object to the caller (`interceptors.dart:66-70`). List parsers then return an empty list and object parsers fail later with an unrelated error (QUIRK). A native client must report a decryption failure as an error at step 4 or 5.

### 3.8 Server behaviour the client can rely on

| Behaviour | Reference |
| --- | --- |
| The server does not verify `mac` on requests. It reads `value` only. A wrong or missing `mac` is accepted. Send a correct `mac` anyway; the portal and the Flutter app both do. | `decryptData.ts:11-18` |
| Ciphertext that does not decrypt, or plaintext that is not JSON, reaches the global error handler, which answers with the raw error text and status 409 when the error carries no status. Example seen with a wrong key: HTTP 409 `{ "error": "error:1C800064:Provider routines::bad decrypt" }` (exact text depends on the OpenSSL build). A 409 with an OpenSSL or JSON-parser message therefore means "the client encrypted wrongly". | `decryptData.ts:25-27`, `errorHandler.ts:30-34` |
| Request body limit is 100 MB. | `backend/src/app.ts:34` |
| Success payloads are serialized with `JSON.stringify`, so MongoDB ids are 24-character hex strings and dates are ISO-8601 UTC strings. | `encryptData.ts:8` |

### 3.9 Test vectors

Computed in this repository's environment with Node 22 `crypto` using these DUMMY values (not the real settings):

| Input | Value |
| --- | --- |
| Key string | `0123456789abcdef0123456789abcdef` |
| Key bytes (hex) | `3031323334353637383961626364656630313233343536373839616263646566` |
| IV string | `abcdef9876543210` |
| IV bytes (hex) | `61626364656639383736353433323130` |
| `Base64(IV bytes)` | `YWJjZGVmOTg3NjU0MzIxMA==` |

The same key and IV are used for both vectors, so each vector can be used to test encoding and decoding.

Vector 1: a request body, ASCII only.

| Field | Value |
| --- | --- |
| Plaintext (122 bytes) | `{"pushToken":"","deviceId":"TEST-DEVICE-01","type":2,"email":"guard@example.com","password":"Secret@123","deviceType":"M"}` |
| SHA-256 of plaintext bytes | `5e955fdccf425b965446074eb2167eaeb6541da85f2a8348ab71c1b65131dae7` |
| `value` (128 ciphertext bytes) | `YCJpLr98L2ZDougWE8W67G+cBIPm50F32QAVi9NGoV92psgC7DTvrlwxK3MxVJAxNUNAKPe3qMcBXnfoqHXJ1UWY33ZQUTS9/DfpuLvIkus8f44z7nGAh4ypATwS61Agfq69kB1tAK9C3/6FNr4x7oHSQHd9GCC0HJ7gwWk6Gjw=` |
| MAC input | `YWJjZGVmOTg3NjU0MzIxMA==` followed by the `value` above |
| `mac` | `534645e5c18a14709bba4ca059e71b126c6a525fae7a23231ee55f45d198c64f` |

Vector 2: a response envelope with Arabic text (multi-byte UTF-8).

| Field | Value |
| --- | --- |
| Plaintext (119 bytes, 21 Arabic code points in `message`) | `{"message":"تم تسجيل الدخول بنجاح","data":{"accessToken":"aaa.bbb.ccc","refreshToken":"ddd.eee.fff"}}` |
| Same plaintext with the Arabic characters written as JSON escapes, for source code. Encrypt the unescaped string, not this form. | `{"message":"\u062a\u0645 \u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062f\u062e\u0648\u0644 \u0628\u0646\u062c\u0627\u062d","data":{"accessToken":"aaa.bbb.ccc","refreshToken":"ddd.eee.fff"}}` |
| SHA-256 of plaintext bytes | `d674a559b02a4a783ea81379f28729d08499cbcbf908aa64c9f664eece404a0c` |
| `value` (128 ciphertext bytes) | `BghrJ6oF9PNvVl6PsHfpKdeWQmjuGdYd9tTJjk75tpAlJb1JN/BrNm+PuX+4Myyw6iEm2gZtb6/qxQYMsFAk8ST9RbNrXvSa/YAQHN2oK57VENKATp7SESfNhsc04WoqGsUiotJ6mYFyFBwjnv41xGhXCxno3kNfp62/GH76+t0=` |
| `mac` | `ba069dd9822454327151af33f89124b9a6e4ccbe449129923824cc94c3071e58` |

Vector 3 (extra): plaintext length is exactly one block, so PKCS#7 adds a full block of padding.

| Field | Value |
| --- | --- |
| Plaintext (16 bytes) | `{"otp":"123456"}` |
| `value` (32 ciphertext bytes) | `eQp3Lg1npLk4JJKvM5O/nWOpM3oPFQV+Znvsdom7zvY=` |
| `mac` | `ddd96681599367ba163b129461d11e130740572170f8942cb665a9b004aa2d66` |

Negative checks a test suite should include: changing one character of `mac` must fail decoding; decrypting any `value` above with a different 32-byte key must fail (Node reports `bad decrypt`).

### 3.10 Was the procedure confirmed against both helpers

- Backend helper: confirmed by execution. The script that produced the vectors repeats `encryptData.ts:7-23` and `decryptData.ts:11-17` statement for statement (string key and IV passed to `createCipheriv`, `update` + `final` with `base64`, HMAC over `Buffer.from(IV).toString("base64") + value`, `digest("hex")`). The backend decrypt path returns the original JSON for all three vectors.
- Independent check: Python `cryptography` (AES-CBC + PKCS7 padder, `hmac`/`hashlib`) and the `openssl enc -aes-256-cbc -K <hex> -iv <hex> -base64 -A` command produce the same `value` and `mac` for all three vectors.
- Dart helper: confirmed by reading `encryption.dart:36-71` line by line; each statement maps to one step of 3.6 and 3.7 (`Key.fromUtf8`, `IV.fromUtf8`, `Encrypter(AES(key, mode: AESMode.cbc))`, `.base64`, `Hmac(sha256, key.bytes)`, `utf8.encode(_iv.base64 + value)`, `Digest.toString()` = lowercase hex). It was not executed: no Dart SDK is available in this environment and the `encrypt` package source is not vendored in the repository. The one inferred point is the PKCS#7 default of that package. It is consistent with the fact that the shipped app interoperates with this backend, whose Node cipher rejects any other padding, and with the portal's explicit `CryptoJS.pad.Pkcs7`.

### 3.11 Native API mapping

| Step | iOS | Android |
| --- | --- | --- |
| AES-256-CBC with PKCS#7 | CommonCrypto `CCCrypt` with `kCCAlgorithmAES`, `kCCOptionPKCS7Padding`, key length `kCCKeySizeAES256`. CryptoKit has no CBC mode. | `Cipher.getInstance("AES/CBC/PKCS5Padding")` with `SecretKeySpec(keyBytes, "AES")` and `IvParameterSpec(ivBytes)`. For AES, the JCA name `PKCS5Padding` is PKCS#7. |
| HMAC-SHA256 | CryptoKit `HMAC<SHA256>.authenticationCode(for:using:)` | `Mac.getInstance("HmacSHA256")` |
| Base64 | `Data.base64EncodedString()` with no options | `android.util.Base64.NO_WRAP`, or `java.util.Base64.getEncoder()` |
| Hex | Lowercase, two characters per byte | Lowercase, two characters per byte |

### 3.12 What this layer is and is not

Facts a native engineer should know before deciding how much to invest in it:

- The IV is fixed, so equal plaintexts give equal ciphertexts.
- Keys are compiled into the app and are the same in the development and production config files.
- The server ignores the request MAC.
- Sending `env: test` switches the whole layer off, also in production.

The layer is an obfuscation on top of TLS. The native apps must implement it exactly for compatibility; changing it needs a coordinated backend, portal and app release.

## 4. Response envelope

Everything in this section describes the JSON after decryption (section 3.7).

### 4.1 Shapes

| Kind | HTTP status | Body | Built by |
| --- | --- | --- | --- |
| Success | 200 or 201 | `{ "message": <string>, "data": <any> }`. Both members are optional. | `prepareSuccessResponse` (`responseHandler.ts:9-37`) |
| Paged list | 200 | `{ "data": <array>, "meta": <object> }`. No `message`. | `preparePaginationResponse` (`responseHandler.ts:39-52`) |
| Error | 4xx or 5xx | `{ "error": <string> }` | `prepareErrorResponse` (`responseHandler.ts:54-78`), global handler (`errorHandler.ts:30-34`) |
| Validation error | 422 | `{ "error": { "<field path>": "<message>", ... } }` | `validateRequest.ts:26-33`, `errorHandler.ts:20-28` |
| File | 200 | Raw bytes | Export and payslip controllers (section 8) |

Exact rules of `prepareSuccessResponse`:

- `message` is present only when the controller passes a message key. Its value is the translation of that key in the request language (`responseHandler.ts:22-25`).
- `data` is present only when the controller's data is not `undefined`, not `null` and not the empty string (`responseHandler.ts:27-29`). An empty array or empty object is kept.
- A call with neither produces `{}` (example: `GET /user/auth/ping`, `authController.ts:64-71`).

### 4.2 How success and failure are told apart

By HTTP status only. 2xx is success; everything else is failure. There is no `success`, `status` or `code` member in success bodies. Do not use the presence of `message` or `data` as a signal: a success can be `{}` and two error paths use `message` (4.5).

### 4.3 Members

| Member | Type | Where | Notes |
| --- | --- | --- | --- |
| `message` | string | Success | Translated, for display. Not stable across languages. |
| `data` | object, array, string, number or boolean | Success, paged list | The payload. |
| `meta` | object | Paged list | Paging counters. See section 11. |
| `error` | string, or object on 422 | Failure | Translated message, or a map of field path to translated message. |

Two string values are machine codes rather than text, and the Flutter app compares them literally:

| Value | Where | Meaning | Reference |
| --- | --- | --- | --- |
| `message` = `2fa_enable` | 200 response of `POST /user/auth/login` | Password accepted, account has Google 2FA on. No tokens are returned. The app must ask for the code and call `POST /user/auth/google2fa-login`. | `authController.ts:128-130`, `mobile/lib/src/presentation/ui/auth/login/logic/login_cubit.dart:80` |
| `error` = `recalculation_required` | Payroll release | Payroll must be recalculated first. | `backend/src/controllers/payroll/newPayrollController.ts:1053`, `user_repository.dart:483` |

### 4.4 HTTP status codes in use

Counts are approximate: occurrences of `StatusCodes.<NAME>` in `backend/src` plus numeric literals passed to `throwError` or `prepareErrorResponse`.

| Status | Uses | Meaning in this API |
| --- | --- | --- |
| 200 | 463 | Success. |
| 201 | 24 | Success, something was created. Same body rules as 200. |
| 400 | 714 | Business rule refused the request, or bad input. The most common failure. |
| 401 | 18 | Session problem: token missing, malformed, expired, not in the session store; account inactive; company inactive; company package expired; role record missing. Triggers the refresh flow (5.5). |
| 403 | 166 | Refusal. Used for an inactive account at login, package expiry on unauthenticated flows, wrong client type at login, and a large number of per-record permission checks in the modules. |
| 404 | 343 | Record not found. Also used at login for a wrong password (`validation.password_miss_match`, `authController.ts:120-122`) and for an inactive role (`role.role_inactive`, `authController.ts:115-118`). |
| 406 | 4 | The account type is not allowed on this route (`jwtAuth.ts:22-29`), or the role lacks a permission (`permission.module_access_denied`, `userPermission.ts:123-125`). |
| 409 | 84 | Conflict. Also the default status of the global error handler when a thrown error has no status (`errorHandler.ts:32`), which includes request-decryption failures (3.8). |
| 422 | 60 | Field validation failed. Body `error` is a map. A few business errors also use 422 with a string. |
| 429 | 2, plus the rate limiter | Too many requests (6.5). |
| 500 | 424 | Server error. `throwError` defaults to 500 when the caller gives no status (`errorHandler.ts:43-50`). |

### 4.5 Error body variants

| Variant | Body | Reference |
| --- | --- | --- |
| Standard | `{ "error": "<translated text>" }` | `responseHandler.ts:77` |
| Untranslated | `{ "error": "<raw text or message key>" }`. The global handler does not translate; a key with no translation is returned as the key. | `errorHandler.ts:30-34` |
| Validation | `{ "error": { "mobile": "Mobile number is required." } }`. Keys are the zod issue path joined with `.`, so nested fields look like `documents.0.name`. One message per path; a later issue on the same path overwrites an earlier one. | `validateRequest.ts:9-14`, `validateRequest.ts:32` |
| Rate limited | `{ "success": false, "error": "<translated text>" }` | `rateLimiter.ts:67-70` |
| With extra members | `{ "error": "...", "existingId": "...", "lateCheckInTime": 5, "earlyCheckOutTime": 5 }` (409, grace rule exists). `{ "error": "...", "conflicts": [ { "guardId", "guardName", "groupName" } ] }` (422, guard already in a group). | `backend/src/controllers/setting/graceConfigController.ts:55-62`, `backend/src/controllers/guard/guardGroupController.ts:56-59`, `:528-533` |
| `message` instead of `error` | `{ "message": "<translated text>" }` with status 400 | `backend/src/controllers/scheduling/schedulingController.ts:1219`, `backend/src/controllers/guard/guardController.ts:1472` |
| Not JSON | HTML page for an unknown path (Express default 404) or for a proxy error | 1.2 |

A native error decoder should therefore: read `error` when it is a string; read `error` as a field map when it is an object; fall back to `message` when `error` is absent; ignore unknown members; and treat a body that is not JSON as a generic failure.

### 4.6 Examples

Field names and message texts below are copied from the code paths named in each caption. Ids, tokens and other values are illustrative.

Login success, `POST /user/auth/login` (`authController.ts:159-184`; text of key `auth.login`):

```json
{
  "message": "login successfully.",
  "data": {
    "accessToken": "<JWT>",
    "refreshToken": "<JWT>",
    "user": {
      "_id": "665f1c2e9b1d4a0012ab34cd",
      "name": "Site Supervisor One",
      "email": "supervisor@example.com",
      "mobile": "+965 50000000",
      "profileImage": "profile/1717482510123_0cc175b9c0f1b6a831c399e269772661.jpg",
      "userType": 8,
      "google2faStatus": 2,
      "attendanceTimezone": "Asia/Kuwait"
    }
  }
}
```

Login when 2FA is on (`authController.ts:128-130`):

```json
{ "message": "2fa_enable" }
```

Token refresh, `GET /user/auth/refresh-token` (`authController.ts:701-704`; the spelling is the server's):

```json
{
  "message": "Generatre refresh token sucessfully.",
  "data": { "accessToken": "<JWT>", "refreshToken": "<JWT>" }
}
```

Logout, `PATCH /user/auth/log-out` (`authController.ts:744-746`; `data` is `null` in the controller, so it is omitted):

```json
{ "message": "logout successfully." }
```

Paged list, `GET /attendance/daily-attendance/list` (`backend/src/controllers/attendance/dailyAttendanceController.ts:421-425`):

```json
{
  "data": [ { "_id": "665f1c2e9b1d4a0012ab34ce" } ],
  "meta": { "total": 37, "page": 1, "limit": 10 }
}
```

Presigned upload URLs, `POST /upload/get-upload-signed-url` (`uploadHelper.ts:451`, `s3StorageHelper.ts:191`; no `message`):

```json
{
  "data": [
    {
      "url": "https://maham-prod.s3.eu-west-2.amazonaws.com/profile/1717482510123_0cc175b9c0f1b6a831c399e269772661.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=60&...",
      "fileKey": "profile/1717482510123_0cc175b9c0f1b6a831c399e269772661.jpg"
    }
  ]
}
```

Error from a controller, wrong email at login, HTTP 404 (`authController.ts:98`, `responseHandler.ts:77`; text of key `user.user_not_found`):

```json
{ "error": "User not found." }
```

Error from the auth guard, HTTP 401 (`jwtAuth.ts:66-70`; text of key `auth.token_expired_or_invalidated`):

```json
{ "error": "Token expired or invalidated" }
```

Validation error, HTTP 422, login with `type` 1 and no `mobile` (`backend/src/utils/validations/user/authValidator.ts:30-35`, `validateRequest.ts:32`):

```json
{ "error": { "mobile": "Mobile number is required." } }
```

Rate limit, HTTP 429 (`rateLimiter.ts:67-70`; text of key `rate_limit.too_many_requests`):

```json
{ "success": false, "error": "Too many OTP requests. Please try again after some time." }
```

Missing encryption, HTTP 400 (`decryptData.ts:20`):

```json
{ "error": "ENCRYPT_DATA_IS_REQUIRED" }
```

### 4.7 How the Flutter client unwraps a success body

`api_client_service.dart:87-90`:

1. Take the decrypted body `B`.
2. If `B.data` is not null, hand `B.data` to the model parser.
3. Otherwise hand the whole of `B` to the model parser.

Step 3 is what makes the two unwrapped endpoints of 3.4 work, and it is how `message: "2fa_enable"` reaches the login code. List parsers accept an array, or a string containing JSON for an array, and return an empty list for anything else; an element that fails to parse is skipped, not fatal (`api_client_service.dart:60-80`). `meta.total` is read from the top level of `B` (`api_client_service.dart:92-98`).

Tolerances found in the Flutter models that a native decoder should keep:

| Case | Rule | Reference |
| --- | --- | --- |
| Record id | Member name is `_id` (24 hex characters). | `mobile/lib/src/core/base/base_entity.dart:4` |
| Reference field | May be an id string or a populated object. Read `_id`, then `id`, then `$oid` from the object. | `mobile/lib/src/data/json_fields.dart:2-13` |
| Boolean | May arrive as `true`/`false`, as a number (0 is false), or as the strings `true`, `false`, `1`, `0`. | `mobile/lib/src/data/model/user_model.dart:8-17` |
| Unknown members | Ignored. | json_serializable default |

### 4.8 How the Flutter client maps failures

`repository.dart:14-80` turns every failure into one exception type; `bloc_observer.dart:66-132` is the global handler for failures a screen does not handle itself.

| Condition | Exception (`exceptions.dart`) | Global handling |
| --- | --- | --- |
| Connect, send or receive timeout | `RequestTimeoutException` | Toast: timeout message |
| HTTP 401 | `SessionExpiredException` | Nothing shown. The request wrapper retries it (6.2). |
| Refresh failed (5.5) | `InvalidSessionException` | Forced logout (5.8) |
| HTTP 403 | `AccountInactiveError` | Toast with the app string `yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate` ("Your account is currently inactive. Please contact support to reactivate your account or for further assistance"), then immediate local logout (`bloc_observer.dart:91-97`) |
| Other HTTP 4xx with a JSON object body | `InvalidResponseException(statusCode, message, errors)`: `message` = `error` when it is a string, `errors` = `error` when it is an object | Toast: the single field message; or all field messages as bullet lines; or `message`; or a generic text |
| HTTP 5xx | `InternalServerException` | Toast: server error message |
| Request cancelled | `RequestCancelledException` | Nothing |
| Connection could not be made, or socket closed | `NetworkConnectionException` | Toast: no internet message. Retried by the request wrapper (6.2). |
| Anything else, including a 4xx whose body is not a JSON object and a 2xx that fails to parse | `RequestFailedException` | Toast: generic error |

QUIRK: every HTTP 403 is treated as "account inactive" and logs the user out when it reaches the global handler, although the backend uses 403 for 166 different refusals (for example "2FA is required to reset a password", `authController.ts:777-779`). Screens that pass their own error handler avoid the logout; screens that do not, log the user out. Decide the native behaviour per Appendix C.

QUIRK: `getCompanyProfile` treats a 200 whose `message` equals the English text `Data not found.` as "no profile yet" (`api_client_service.dart:2074-2078`). With `lang: ar` the server sends `البيانات غير موجودة`, so the check only works in English. Never compare translated text; use the absence of `data`.

## 5. Auth and session

Screens, input validation and the OTP and 2FA flows are in the auth spec. This section covers the session mechanics every request depends on.

### 5.1 Tokens returned at login

| Item | Value | Reference |
| --- | --- | --- |
| Login endpoint | `POST /user/auth/login`, encrypted JSON body | `authRoutes.ts:17-22`, `api_client_service.dart:114-120` |
| 2FA login endpoint | `POST /user/auth/google2fa-login`, same body plus `otp` | `authRoutes.ts:49-54`, `api_client_service.dart:122-128` |
| Body members the app sends | `pushToken`, `deviceId`, `type` (1 = mobile, 2 = email), `email` or `mobile`, `password`, `deviceType` (`M`), and `otp` on the 2FA call. Null members are omitted. | `mobile/lib/src/data/services/network/request/auth.g.dart:20-30`, `auth_repository.dart:55-81` |
| Body members the server reads | `type`, `email`, `mobile`, `password`, `pushToken`, `deviceId`, `loginUserType`. `deviceType` is ignored. `loginUserType` is optional and the app does not send it. | `authController.ts:77-79` |
| Success `data` | `accessToken` (string), `refreshToken` (string), `user` (object) | `authController.ts:177-184` |
| `user` members | `_id`, `name`, `email`, `mobile`, `profileImage`, `userType`, `roleId`, `google2faStatus`, and `attendanceTimezone` only for account types 3 (COMPANY), 6 (SITE_MANAGEMENT) and 8 (SITE_SUPERVISOR) | `authController.ts:156-169` |
| 2FA required | HTTP 200 with `message` = `2fa_enable` and no `data` | `authController.ts:128-130` |

Both tokens are JWTs signed by `jsonwebtoken` with its default algorithm. The access token uses secret `JWT_ACCESS_SECRET` and lifetime `JWT_ACCESS_TIME`; the refresh token uses `JWT_REFRESH_SECRET` and `JWT_REFRESH_TIME` (`jwtAuth.ts:92-102`). The lifetime values are server environment variables that are not in the repository: UNVERIFIED.

Claims differ by how the token was issued, so the client must treat tokens as opaque strings:

| Issued by | Claims besides `iat` and `exp` | Reference |
| --- | --- | --- |
| `POST /user/auth/login` | `id`, `userType`, `deviceId` | `authController.ts:133-141` |
| `POST /user/auth/google2fa-login` | `id`, `userType` | `authController.ts:376-378` |
| `GET /user/auth/refresh-token` | `id` | `authController.ts:690-691` |

### 5.2 Server-side session store

| Fact | Reference |
| --- | --- |
| Sessions live in Redis. Key = the user id as a string. Value = a list. Each login pushes one JSON element `{ "accessToken", "refreshToken", "systemData", "ip" }`. | `authController.ts:144-147`, `authController.ts:380-383` |
| After a refresh the element is `{ "accessToken", "refreshToken" }`. | `authController.ts:694-699` |
| An access token is accepted only if some element of the list has exactly that `accessToken`. A correctly signed, unexpired token that is not in the list is rejected. | `redisHelper.ts:22-33`, `jwtAuth.ts:63-70` |
| Push tokens are stored separately, one row per user and device: `{ userId, deviceId, pushToken }`. Login replaces the row for the same `deviceId`. | `backend/src/utils/helper/notificationHelper.ts:273-275` |

Checks on every guarded request, in order (`jwtAuth.ts:13-48`, `jwtAuth.ts:50-83`):

| Step | Failure status | Message key (English text) |
| --- | --- | --- |
| `Authorization` header present | 401 | `auth.token_not_found` ("Token not found.") |
| Token non-empty after the space | 401 | `auth.access_token_missing1` (no translation; returned as the key) |
| Signature and expiry valid for the access secret | 401 | `auth.invalid_token` ("Invalid token.") |
| Token has an `id` claim | 401 | `auth.invalid_token_payload` ("Invalid token payload.") |
| Token is in the user's Redis list | 401 | `auth.token_expired_or_invalidated` ("Token expired or invalidated"). If the token has a `deviceId` claim, that device's push token is deleted too. |
| User exists | 404 | `user.user_not_found` ("User not found.") |
| User `isActive` is 1 | 401 | `user.inactive_account` ("Your account is inactive") |
| For account types 3, 4, 5, 6, 8: the user is not deleted and belongs to a company | 403 | `user.user_not_found`; `company.Company_not_found` ("Company not found.") (`checkCompanyPackage.ts:19-21`, `:53-59`) |
| For the same types: the company is active | 401 | `user.inactive_account` (`checkCompanyPackage.ts:29-31`) |
| For the same types: the company `expiryDate` is not before today | 401 | Types 3 and 4: `error.expiry_date_in_past` ("Company package has expired."). Others: `error.Contact_company_expire_package` ("Your company package has expired, please contact the company to renew it."). The server also deletes every session of this user (`checkCompanyPackage.ts:39-46`). |
| Account type is allowed on the route | 406 | Untranslated text `Access denied. Required roles: [...], but your role is: ...` (`jwtAuth.ts:22-29`) |
| For types 2 and 4 on routes with a permission list: the role has the permissions (skipped when the query has `isPermission=true`) | 406, or 401 when the user has no role | `permission.module_access_denied`; `role.role_not_found` (`userPermission.ts:98-137`) |

### 5.3 Where the app stores the session

| Preference key | Content | Written at |
| --- | --- | --- |
| `session_token` | Access token | `auth_repository.dart:50`, `interceptors.dart:151` |
| `refresh_session_token` | Refresh token | `auth_repository.dart:51`, `interceptors.dart:152` |
| `user` | JSON text of the `user` object, later replaced by the result of `GET /user/get-profile?isPermission=true` | `auth_repository.dart:52`, `user_repository.dart:62-65`, `user_repository.dart:90-98` |

These are plain shared preferences, not Keychain or Keystore (section 9). "Logged in" means `session_token` is present (`user_repository.dart:75-77`).

### 5.4 Attaching the access token

`Authorization: Bearer <session_token>` on every request of the API client when the stored token is non-empty (`interceptors.dart:87-93`). Public endpoints (login, OTP, reset password) are called with the same client; before login there is no token, so no header is sent.

### 5.5 Refresh flow

Trigger: any response with HTTP 401 on the API client (`interceptors.dart:141`). The app never refreshes ahead of time and never reads the token's expiry.

What the Flutter client does:

1. Error handlers run one at a time. The interceptor is a `QueuedInterceptorsWrapper` (`interceptors.dart:10`), which queues concurrent failures.
2. Read `S`, the access token now in storage, and `R`, the token the failed request carried (`interceptors.dart:142-143`).
3. If `S` differs from `R`, an earlier handler has already refreshed. Skip to step 8.
4. If there is no stored refresh token, clear both tokens and fail with `InvalidSessionException` (`interceptors.dart:145-148`).
5. Call `GET {apiBaseUrl}/user/auth/refresh-token` on the second HTTP client with `Authorization: Bearer <refresh token>`. No body, no query (`interceptors.dart:166-176`).
6. The server (`authController.ts:655-713`): verifies the token with the refresh secret; finds the list element whose `refreshToken` equals it; loads the user with `isActive: 1` and `isDeleted: 0`; signs a new access token and a new refresh token; removes the old element and pushes the new one; answers with the encrypted envelope `{ "message", "data": { "accessToken", "refreshToken" } }`.
7. The client decrypts the body and stores `data.accessToken` in `session_token` and `data.refreshToken` in `refresh_session_token` (`interceptors.dart:150-152`, `interceptors.dart:177-178`).
8. The original 401 is passed on unchanged (`interceptors.dart:163`). The interceptor does not replay the request.
9. `repository.dart:35-36` maps the 401 to `SessionExpiredException`. The request wrapper `processRequest` re-runs the whole repository call, up to 3 attempts in total (`request_handler.dart:25-31`). The new attempt reads the new token from storage.

Refresh failures:

| Refresh outcome | Server cause | Client result |
| --- | --- | --- |
| HTTP 401 | Refresh token expired or badly signed (`auth.refresh_token_expired`); no `id` claim (`auth.token_expired`); token not in the list (`auth.token_not_found`); user inactive or deleted (`user.user_not_found`); header missing (`authController.ts:660-684`) | Clear `session_token` and `refresh_session_token`, fail with `InvalidSessionException`, forced logout (5.8) (`interceptors.dart:153-156`) |
| HTTP 404 or 409 | Not produced by the current refresh code; handled defensively | Same as 401 |
| Response cannot be decrypted or lacks `data.accessToken` / `data.refreshToken` | | Same as 401 (`interceptors.dart:157-159`) |
| Any other HTTP status, a timeout, or no connection | 500, or network trouble | Tokens are kept. The original 401 goes on to step 8 and is retried; each retry tries to refresh again. After the third attempt the screen gets `SessionExpiredException`, which shows nothing. |

Concurrency:

- Only one refresh call can be in flight, because error handlers are serialized.
- Requests that fail with 401 while a refresh is running wait in the queue. When their turn comes, step 3 sees that the stored token changed and they go straight to the retry.
- The refresh token is single-use: the server deletes the old pair when it issues the new one (`authController.ts:698-699`). Two refresh calls with the same refresh token would make the second fail with 401 and log the user out. This is why the single-flight rule matters.

QUIRKS of the Flutter flow that a native client should not copy blindly:

| Quirk | Detail |
| --- | --- |
| Replay depends on the caller | Only calls made through `processRequest` are replayed after a refresh. A call made directly on a repository gets the 401 and stops. |
| Other HTTP clients do not refresh | Exports and payslip downloads use their own clients without the interceptor (section 8). A 401 there is a plain failure. |
| A 401 that is not about the token loops | `user.inactive_account` from the company check and `role.role_not_found` are 401s that a refresh cannot cure. The client refreshes successfully, replays, gets 401 again, three times, rotating the tokens each time, then stops silently. |
| A 401 on a public endpoint is treated as a dead session | Login answers 401 with `user.inactive_account` when the user is active but the company is deactivated (`checkCompanyPackage.ts:29-31`, called from `authController.ts:125`). There is no stored token, so the interceptor takes the "no refresh token" branch, raises `InvalidSessionException` and the app runs the forced-logout path. The server's message is never shown; the login screen shows no error. |
| The package check in the refresh handler does nothing | `authController.ts:687` calls the package check with a user object that was loaded without `userType` (`backend/src/utils/helper/userHelper.ts:31-40`), so the check returns at once (`checkCompanyPackage.ts:65-66`). Package expiry is enforced by the ordinary request guard instead. |

Recommended native shape, equivalent in outcome: one refresh task shared by all waiters (Swift `actor` holding an optional `Task`, Kotlin `Mutex` around the refresh). On 401: if the token used by the failed request is not the current token, replay once with the current token; otherwise run or join the refresh, then replay once. A second 401 on the replay is final.

### 5.6 Logout started by the user

1. `PATCH {apiBaseUrl}/user/auth/log-out?deviceId=<device id>`, no body, with the access token (`api_client_service.dart:130-132`, `auth_repository.dart:113-120`).
2. The server removes the list element whose `accessToken` matches and deletes the push token row for that `deviceId` (`authController.ts:716-755`). Other sessions of the same account stay valid.
3. On success the app navigates to `/login`, disconnects the socket and runs the local clean-up of 5.8 step 4 (`mobile/lib/src/presentation/ui/profile/profile_view.dart:190-194`).
4. If the call fails (for example offline) the app shows the error and stays logged in (`mobile/lib/src/presentation/ui/profile/logic/profile_bloc.dart:28-42`). QUIRK: logout is impossible without a connection.

The `deviceId` sent here must be the same value that was sent at login.

### 5.7 Signals that force a logout

Server side, "all sessions deleted" means `invalidateAllUserTokens` (`redisHelper.ts:35-42`): the user's Redis list is deleted and all of the user's push-token rows are deleted. "Socket event" means `forceLogout` with payload `{ "reason": "<text>" }` sent to every socket the user has open at that moment (`socketHelper.ts:65-78`). A device that is not connected gets no event; it finds out at its next API call (401, then refresh 401).

| Cause | Sessions | Socket `reason` | Reference |
| --- | --- | --- | --- |
| Password reset through "forgot password" (`POST /user/auth/reset-password`) | All deleted | `Your password has been changed` | `authController.ts:588-591` |
| Password reset by a manager (`POST /user/auth/reset-user-password`) | All deleted | `auth.password_reset_by_admin` (a raw key, never translated) | `authController.ts:864-867` |
| Own password changed (`POST /user/auth/change-password`) | Every session except the one that made the change is removed | None (the emit is commented out) | `authController.ts:625-641` |
| Role switched off or on (the toggle logs out every active user of the role in both directions) | All deleted | `Your Role has been deactivated` | `backend/src/controllers/role/roleController.ts:269-282` |
| Company-role or sub-admin user deleted | All deleted | `Your account has been deactivated` | `backend/src/controllers/role/roleController.ts:566-576` |
| Company-role or sub-admin user deactivated | All deleted | `Your account has been deactivated` | `backend/src/controllers/role/roleController.ts:625-636` |
| Guard email or mobile changed by a manager | All deleted | `Your credentials were updated. Please log in again.` | `backend/src/controllers/guard/guardController.ts:1437-1443` |
| Guard deleted | All deleted | `Your account has been deactivated` | `backend/src/controllers/guard/guardController.ts:1501-1510` |
| Guard deactivated | All deleted | `Your account has been deactivated` | `backend/src/controllers/guard/guardController.ts:1561-1568` |
| `DELETE /gaurd/delete-all-guards-permanently` (bulk permanent deletion; the company filter in the query is commented out at `deleteGuardController.ts:47`, so it selects every guard) | All deleted | `Your account has been permanently deleted.` | `backend/src/controllers/guard/deleteGuardController.ts:46-68` |
| Site Management credentials changed, deactivated or deleted | All deleted | `Your credentials were updated. Please log in again.` / `Your account has been deactivated` | `backend/src/controllers/site/siteController.ts:420-421`, `:486-487`, `:584-585` |
| Site Supervisor credentials changed, deactivated or deleted | All deleted | `Your credentials were updated. Please log in again.` / `Your account has been deactivated` | `backend/src/controllers/siteSupervisor/siteSupervisorController.ts:656-657`, `:688-689`, `:718-719` |
| Account-delete request approved | All deleted | `Your account has been deleted` | `backend/src/utils/helper/accountDeleteRequestHelper.ts:88-94` |
| Company email or mobile changed by the admin | All deleted (company account) | `Your credentials were updated. Please log in again.` | `backend/src/controllers/company/companyController.ts:381-388` |
| Company deactivated or deleted (applies to the company account and every user under it) | All deleted | `Your company account has been deactivated` | `backend/src/controllers/company/companyController.ts:451-461`, `:530-547` |
| Package downgrade leaves more guards or sites than the new limit (the newest extra accounts are deactivated) | All deleted | `Your company account has been deactivated` | `backend/src/controllers/company/companyController.ts:324-366` |
| Company package expired | Deleted for each user at that user's next request; that request gets 401 | None | `checkCompanyPackage.ts:36-46` |
| Nightly clean-up at 00:00 UTC | Any session whose access token has expired is removed, including its still-valid refresh token | None | `backend/src/cronjobs/unsubscribeExpiredTokens.ts:6-58` |

Notes:

- The `reason` text is English and is not shown by the Flutter app. The app reacts to the event itself, whatever the payload, as long as the payload is not null (`main_navigation_bloc.dart:67-71`).
- A role whose name or permissions change does not log anyone out. Its users receive the socket event `roleUpdated` with `{}` (`socketHelper.ts:80-93`, `backend/src/controllers/role/roleController.ts:232`), and a COMPANY_ROLE user reloads the permission list (`main_navigation_bloc.dart:94-98`).
- The nightly clean-up means a session survives midnight UTC only if its access token is still valid at that moment. A device that was idle for longer than `JWT_ACCESS_TIME` across a midnight UTC must log in again even if `JWT_REFRESH_TIME` has not passed. The job runs only when `NODE_ENV` is `production` or `staging` (`backend/src/server.ts:44-48`). The job walks every Redis key with `lrange`; keys of another Redis type (OTP tokens, rate-limit counters) would make it stop early through its outer `catch` (`unsubscribeExpiredTokens.ts:9-13`, `:40-42`): UNVERIFIED at runtime.

Client-side signals:

| Signal | Reaction | Reference |
| --- | --- | --- |
| Socket event `forceLogout` with a non-null payload | Forced logout (5.8) | `main_navigation_bloc.dart:60`, `:67-71` |
| `InvalidSessionException` (refresh failed, 5.5) | Forced logout (5.8) | `bloc_observer.dart:88-90`, `request_handler.dart:33-44` |
| HTTP 403 reaching the global handler | Toast, then local clean-up without calling the logout endpoint | `bloc_observer.dart:91-97` |

### 5.8 What the app does on a forced logout

1. Show the blocking loader (`main_navigation_bloc.dart:100-102`).
2. If `session_token` is still stored, call the logout endpoint of 5.6 and ignore any failure (`main_navigation_bloc.dart:104-111`). After a failed refresh the token is already cleared, so no call is made. After a socket `forceLogout` the call is made and fails with 401, which is ignored.
3. Navigate to `/login` and disconnect the socket (`mobile/lib/src/app/security_saas_app.dart:52-58`).
4. Local clean-up (`mobile/lib/src/presentation/logic/user_profile/user_profile_bloc.dart:84-88`, `user_repository.dart:208-211`, `local_storage_service.dart:13-23`):
   1. Clear all cached screen state (hydrated storage, 9.2).
   2. Delete the Firebase messaging token on the device.
   3. Clear every preference, then write back `show_intro`, `language_code` and `notification_status`.
   4. Mark the user as not authorized, which sends the router to the login flow.

No message explains the logout to the user.

### 5.9 Multi-device rules

| Rule | Reference |
| --- | --- |
| One account can be logged in on any number of devices at once. Each login adds a session; nothing removes older ones. | `authController.ts:144-147` |
| Logging out on one device ends only that device's session and removes only that device's push token. | `authController.ts:730-743` |
| Changing your own password keeps the current device logged in and ends all the others. They are not told by socket; their next API call fails with 401 and the refresh fails with 401. | `authController.ts:625-641` |
| Every other cause in 5.7 ends all devices at once. | `redisHelper.ts:35-42` |
| The socket uses the access token it was given when it connected. It is sent raw, without `Bearer ` (2.2). After a token refresh a reconnecting socket must be given the new token, or the handshake fails. | `mobile/lib/src/data/services/socket_client_service.dart:93-108`, `backend/src/socket/socketHandler.ts:10-31` |
| `deviceId` in Flutter: Android `androidInfo.id`, iOS `identifierForVendor`, falling back to the model name. | `auth_repository.dart:36-47` |

QUIRK: per the `device_info_plus` documentation `androidInfo.id` is `Build.ID`, a firmware build label shared by every phone on the same build, not a per-device id (UNVERIFIED in repo; package source is not vendored). Push-token rows are keyed by user and `deviceId`, so the same user on two such phones overwrites one push token with the other. The native Android app should send an id that is unique per installation and stable until logout.

## 6. Timeouts, retries, connectivity, cancellation

### 6.1 Timeouts

| HTTP client | Connect | Send | Receive | Reference |
| --- | --- | --- | --- | --- |
| API client and refresh client | 60 s | 60 s | 60 s | `data_dependency.dart:34-40` |
| Export client | 60 s | not set | 60 s | `export_service.dart:14-20` |
| S3 upload client | not set | not set | not set | `aws_upload_file_helper.dart:19`, `:67` |
| Payslip download client | not set | not set | not set | `payslips_details_bloc.dart:29` and `release_salary_bloc.dart:43` (full paths in 2.2) |

In Dio the send and receive timeouts limit the gap between two chunks of data, not the whole transfer. Native equivalents: OkHttp `connectTimeout`, `writeTimeout`, `readTimeout` of 60 s each and no `callTimeout`; URLSession `timeoutIntervalForRequest = 60`. Give uploads and downloads explicit timeouts as well; the Flutter app leaves them unlimited.

### 6.2 Retries

Almost every screen calls the API through `processRequest` (`request_handler.dart:15-49`), which wraps the whole repository call in a retry:

| Parameter | Value |
| --- | --- |
| Attempts in total | 3 |
| Retried failures | `SessionExpiredException` (HTTP 401) and `NetworkConnectionException` (connection could not be made, or an `HttpException`/`SocketException` during the call; `repository.dart:62-77`) |
| Not retried | Timeouts, HTTP 403, other 4xx, 5xx, parse failures |
| Delay base | 100 ms (`Durations.short2`) |
| Delay cap | 300 ms (`Durations.medium2`) |
| Delay formula | From the `retry` package: base × 2^attempt with ±25 % jitter, capped. That gives about 150 to 250 ms before attempt 2 and 300 ms before attempt 3. UNVERIFIED in repo (package source is not vendored). |
| HTTP methods | All. POST, PUT, PATCH and DELETE are retried the same way as GET. |

A second wrapper, `processRequestWithRetry`, adds an inner retry of 3 attempts on any exception with a 100 ms base and 500 ms cap (`request_handler.dart:52-69`). Its only caller is the app-version check, which is DEAD (1.2).

QUIRK: a write whose connection drops after the server processed it is sent again, up to three times. The Flutter app accepts this. For the native apps the safe rule is: replay automatically after a 401 refresh (the server rejected the first attempt before doing anything), and retry connection failures automatically only for GET; for writes, show the error and let the user retry. This is a behaviour change to confirm (Appendix C).

### 6.3 Connectivity

| Fact | Reference |
| --- | --- |
| There is no reachability check before a request and no offline queue. A request made offline fails with `NetworkConnectionException` after the retries and the screen shows the "no internet" state with a retry button. | `repository.dart:62-77`, `mobile/lib/src/presentation/components/empty_view.dart:199-217` |
| The home screen listens to connectivity changes. It ignores the first event after it starts listening. On every later event that reports a connection it reloads the home data: dashboard, availability overview and active SOS alerts for company accounts; running schedule, attendance state, today's shifts, location check and active SOS alerts for guards and site supervisors. | `mobile/lib/src/presentation/ui/home/security/home_view.dart:146`, `:181-208` |
| `ConnectivityHelper` is DEAD: nothing uses it. | `mobile/lib/src/utils/connectivity_helper.dart` |
| Cached screen state (9.2) lets some screens show their last data while offline. | section 9.2 |

### 6.4 Cancellation

The Flutter app never cancels an HTTP request: there is no `CancelToken` anywhere in `mobile/lib`. Overlapping work is controlled one level up, per event type (`pagination_list_bloc.dart:10-12`):

| Flutter transformer | Meaning | Native equivalent |
| --- | --- | --- |
| `droppable()` | While one run is active, new triggers of the same kind are ignored. Used for refresh and load-more. | Ignore the trigger while a task is running. |
| `restartable()` | A new trigger abandons the previous run; its result is discarded. The HTTP call itself still completes. Used for the first fetch and for search. | Cancel the previous Swift `Task` or Kotlin `Job` (for example `flatMapLatest`), which also cancels the request. |

### 6.5 Rate limits

Four routes are limited to 5 requests per hour per key (`backend/src/utils/rateLimitConfig.ts:9-35`, `rateLimiter.ts:59-93`):

| Route | Limiter name | Reference |
| --- | --- | --- |
| `POST /user/auth/forgot-password` | `forgotPassword` | `authRoutes.ts:55-61` |
| `POST /user/auth/resend-otp` | `resendOtp` | `authRoutes.ts:68-74` |
| `POST /user/send-otp-old-cred` | `verifyOldCreds` | `backend/src/routes/user/profileRoutes.ts:31-41` |
| `POST /user/change-credential` | `verifyNewCreds` | `backend/src/routes/user/profileRoutes.ts:42-51` |

When the limit is hit the answer is HTTP 429 with the body shown in 4.6 and the headers `RateLimit-Policy`, `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` and `Retry-After`. The key combines the user id (when logged in), the limiter name with a `Mobile` or `Email` suffix taken from the body member `type`, and the client IP (`rateLimiter.ts:72-85`). For `forgot-password` and `resend-otp` a request that ends in an error is not counted (`authController.ts:478-479`, `:526-527`). The Flutter app has no special handling: the 429 body's `error` text is shown as a normal error toast.

## 7. File upload

### 7.1 Which mechanism is used

| Mechanism | Status |
| --- | --- |
| Direct upload to S3 with a presigned PUT URL | The only mechanism in use. Every upload in the app goes through `AmazonRepository` (`aws_upload_file_helper.dart:13-173`). |
| `multipart/form-data` to the API | Not in use. The client method `uploadProfilePicture` (`api_client_service.dart:237-240`, `POST /upload-file`) and the helper `getMultipartFile` (`user_repository.dart:222-246`) are DEAD, and the server route is commented out (`backend/src/routes/index.ts:62`). The server function behind it (`uploadHelper.ts:36-153`) is unreachable. |
| Base64 in JSON | Not used by the app. |

Upload endpoints (all need a valid access token; any account type; bodies are encrypted JSON):

| Endpoint | Request body | Success `data` | Reference |
| --- | --- | --- | --- |
| `POST /upload/get-upload-signed-url` | `{ "files": [ { "fileName": string, "fileType": string, "folderName": string } ] }`. `fileName` and `fileType` are required per file. `fileSize` and `privateBucket` are accepted and ignored. | Array in request order: `[ { "url": string, "fileKey": string } ]`. No `message`. | `backend/src/routes/upload/uploadRouter.ts:9-16`, `uploadHelper.ts:428-461`, `api_client_service.dart:2114-2117` |
| `POST /upload/generate-s3-thumbnail` | `{ "s3Key": string }` | `{ "thumbnail": { "filename": string, "s3Key": string, "s3Url": string } }`, `message` = `Thumbnail generated successfully.` | `backend/src/routes/upload/uploadRouter.ts:25-32`, `uploadHelper.ts:521-680`, `api_client_service.dart:2119-2129` |
| `POST /upload/delete-s3-file` | `{ "fileKey": [string, ...] }`. The server also accepts a single string, or objects with `thumbnail`, `video`, `path`, `fileUrl`, `fileKey` members. | None. `message` = text of `upload.File_removed_successfully` ("Files removed successfully."). | `backend/src/routes/upload/uploadRouter.ts:17-24`, `uploadHelper.ts:463-505`, `api_client_service.dart:2131-2133` |

Errors: a missing `files` array, a file without `fileType` or `fileName`, a missing `s3Key` or a missing `fileKey` give HTTP 400 with the text of `error.Missing_required_parameters` ("Missing required parameters"). Thumbnail failures give HTTP 500.

### 7.2 Upload flow

Flutter has two variants of the same flow. Variant A (`uploadUserImagesToS3`, `aws_upload_file_helper.dart:18-64`) uploads files unchanged; despite its name it is also used for PDFs and videos. Variant B (`uploadUserFilesToS3`, `aws_upload_file_helper.dart:66-121`) first converts images to WebP.

1. Variant B only: for each file whose MIME type (guessed from the file extension) starts with `image/`, convert it to WebP with the settings in 7.4. If conversion fails, keep the original file. Other files are left as they are (`aws_upload_file_helper.dart:72-82`).
2. Build one entry per file: `fileName` = the file's name with extension, `fileType` = MIME type guessed from the extension, `folderName` = the folder for this feature (7.5). If the type cannot be guessed, variant A sends `image/webp` and variant B sends `application/octet-stream` (`aws_upload_file_helper.dart:32-39`, `:85-92`).
3. `POST /upload/get-upload-signed-url` with all entries in one call.
4. For each returned item, in order (item `i` belongs to file `i`): send `PUT <url>` with the raw file bytes as the body and the headers `Content-Type: <same MIME type as in step 2>` and `Content-Length: <byte count>`. No `Authorization` header, no encryption, no API envelope. Uploads run one after another (`aws_upload_file_helper.dart:45-55`, `:98-108`).
5. For each uploaded file whose MIME type starts with `image/` or `video/` and whose key does not contain `/thumbnail/`: `POST /upload/generate-s3-thumbnail` with `{ "s3Key": fileKey }` and keep `data.thumbnail.s3Key`. If this call fails, continue with no thumbnail (`aws_upload_file_helper.dart:133-143`).
6. Hand `fileKey` (and the thumbnail key) to the feature, which puts them into the JSON body of its own endpoint, for example `profileImage: <fileKey>` or a documents array. The API stores keys, not URLs.

Facts about the presigned URL (`s3StorageHelper.ts:166-196`):

| Fact | Value |
| --- | --- |
| Validity | 60 seconds from creation (`expiresIn: 60`) |
| Key format | `<folderName or "images">/<Date.now() in ms>_<md5 of fileName>.<extension>`, extension = lower-cased text after the last `.` of `fileName` |
| Host | The bucket's virtual-hosted S3 endpoint, same host as the display base URL |
| `Content-Type` | Not part of the signature: the installed presigner marks `content-type` as unsignable (`backend/node_modules/@aws-sdk/s3-request-presigner/dist-cjs/index.js:47`). S3 stores whatever `Content-Type` the PUT carries, so send the real MIME type. |
| Size limit | None. The server never sees the bytes. |
| Type limit | None at this endpoint. |

QUIRKS to handle in the native flow:

| Quirk | Detail |
| --- | --- |
| URLs can expire inside a batch | All URLs are requested at once and are valid for 60 s, but uploads run sequentially. If earlier files take more than 60 s in total, later PUTs are rejected by S3 with 403. Request the URL for each file just before uploading it, or upload in parallel. |
| Failed batches leave orphans | If one PUT fails the whole operation throws, but files already uploaded stay in the bucket. Call `POST /upload/delete-s3-file` with the keys that were uploaded. |
| Keys can collide | The key depends only on the millisecond and the file name. Two files with the same name in one request can get the same key if they are processed in the same millisecond. Make file names unique within a batch. |
| No progress | The Flutter app shows only a blocking loader. |

### 7.3 What the thumbnail call does to the original

`POST /upload/generate-s3-thumbnail` is not read-only (`uploadHelper.ts:507-668`):

| Source type | Effect on the original object | Thumbnail |
| --- | --- | --- |
| Raster image (anything that is not SVG and not video) | Overwritten in place: EXIF rotation applied, then resized to exactly 1200 × 1200 px with `fit: cover`, centred, enlarging smaller images. The image is cropped to a square. Format is unchanged. | 300 × 300 px, `cover`, WebP quality 85 |
| SVG | Untouched | 300 × 300 px, `contain` on white, WebP quality 85 |
| Video (`video/*` content type or extension mp4, mkv, mov, avi, webm) | Untouched | Frame at second 1, scaled to 320 × 240, WebP quality 85 |

Thumbnail key: the original's folder plus `/thumbnail/` plus the original base name with extension `.webp` (`uploadHelper.ts:511-519`). Example: `profile/1717482510123_0cc1.jpg` gives `profile/thumbnail/1717482510123_0cc1.webp`.

Because the Flutter app calls this endpoint after every image upload, every uploaded photo, including document scans and selfies, ends up as a centre-cropped 1200 × 1200 square. This is current production behaviour; whether it is wanted for documents is in Appendix C.

### 7.4 Compression and capture settings in the Flutter app

| Where | Setting | Reference |
| --- | --- | --- |
| Variant A upload | No conversion, no resizing. The file is uploaded as picked. | `aws_upload_file_helper.dart:22-29` (conversion commented out) |
| Variant B upload, images | WebP, quality 95, `minWidth` 1920, `minHeight` 1920, EXIF removed. Output file `<name>_<epoch ms>.webp` next to the source. Falls back to the original file on any error. | `aws_upload_file_helper.dart:145-172` |
| Chat images over 5 MB | Re-encoded to WebP at quality 60, then 40, then 25, `minWidth`/`minHeight` 1600, until the file is 5 MB or smaller | `mobile/lib/src/presentation/ui/settings/option/chat/logic/chat_cubit.dart:1721-1735` |
| Camera photos for documents, deliveries, peer verification and chat | `imageQuality: 85`, no size limit | `mobile/lib/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart:299`, `mobile/lib/src/presentation/ui/profile/options/delivery/widgets/delivery_form_sheet.dart:103`, `mobile/lib/src/presentation/ui/profile/options/peer_verification/logic/peer_verification_capture_cubit.dart:47`, `chat_cubit.dart:405`, `:412`, `:1458` |
| Visitor photos from the camera | `maxWidth: 1080`, `maxHeight: 1080`, `imageQuality: 85` | `mobile/lib/src/presentation/ui/profile/options/visitor/security/visitor_entry/logic/visitor_entry_cubit.dart:598-603` |
| Attendance selfie camera | Front camera, `ResolutionPreset.high`, JPEG, audio off | `mobile/lib/src/presentation/ui/qr_attendance/front_camera_capture_view.dart:45-50` |
| Profile photo | Cropper with free aspect ratio, output JPEG | `mobile/lib/src/presentation/ui/profile/options/edit_profile/logic/edit_profile_cubit.dart:104-115` |
| Face check before accepting a profile photo | A temporary JPEG at quality 90 is made for the on-device face detector only. It is not uploaded. | `mobile/lib/src/utils/face_detection_helper.dart:15-32` |

In the image-compression package the `minWidth`/`minHeight` pair is a lower bound for downscaling: the image is scaled by `max(1, min(width / minWidth, height / minHeight))`, keeping its aspect ratio and never enlarging. The pixel size of `ResolutionPreset.high` and the cropper's default JPEG quality come from their packages. All three: UNVERIFIED in repo.

### 7.5 Folder names

`folderName` becomes the first path segment of the key. Some server validators check it (for example delivery documents must match `document/<file>` with an allowed extension, `backend/src/utils/validations/delivery/deliveryValidator.ts:43-50`), so use exactly these names.

| `folderName` | Variant | Used for | Call sites |
| --- | --- | --- | --- |
| `profile` | A | Profile photo of the user, a guard, a site supervisor | `edit_profile_cubit.dart:418`; `mobile/lib/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_cubit.dart:179`; `mobile/lib/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_form_cubit.dart:296-299` |
| `profile` | B | Chat group image | `chat_cubit.dart:1488-1491` |
| `document` | A | Attachments of notes, tasks, guard documents, incident reports and responses, leave, site-supervisor documents, complaints | `attach_notes_document_cubit.dart:46`; `add_task_cubit.dart:373`; `guard_entry_cubit.dart:128`; `company_incident_response_form_cubit.dart:81`; `incident_report_form_cubit.dart:167`; `apply_leave_cubit.dart:712`; `site_supervisor_form_cubit.dart:310`; `update_complaint_cubit.dart:95`; `add_complaint_cubit.dart:181` |
| `document` | B | Delivery documents, visitor photos, employee-note attachments | `mobile/lib/src/presentation/ui/profile/options/delivery/delivery_support.dart:110`; `visitor_entry_cubit.dart:279-282`; `employee_notes_bloc.dart:211` |
| `asset` | A | Asset photos | `asset_details_cubit.dart:71`; `asset_list_bloc.dart:139` |
| `image` | A | Penalty evidence images | `penalty_list_bloc.dart:186` |
| `logo` | A | Company logo | `company_settings_cubit.dart:262` |
| `support` | A | Support-ticket attachments | `ticket_conversation_cubit.dart:294`, `:384` |
| `send-email` | B | Attachments of "send email" | `send_email_form_cubit.dart:149` |
| `announcement` | A | Announcement attachments | `add_announcement_cubit.dart:150` |
| `news` | A | News attachments | `add_news_cubit.dart:150` |
| `attendance-selfie` | A | Attendance selfie | `mobile/lib/src/presentation/ui/home/security/logic/home_bloc.dart:401` |
| `peer-verification/<peerVerificationId>` | A | Peer-verification photo | `peer_verification_capture_cubit.dart:85-88` |
| `chat` | B | Chat media | `chat_cubit.dart:538-541` |

File names without a directory in the table are unique within `mobile/lib/src/presentation/ui`.

### 7.6 Limits

Server side: the upload endpoints enforce no size, count or type limit. Individual feature endpoints may validate the metadata the client declares afterwards; the delivery validator is one example (at most 5 documents, declared size at most 25 MB, extensions png, jpg, jpeg, webp, pdf, doc, docx; `deliveryValidator.ts:8-9`, `:52-55`). The limits users actually meet are in the app:

| Picker | Max files | Max size per file | Extensions | Reference |
| --- | --- | --- | --- | --- |
| Shared file picker `pickFiles` (defaults) | 10 | 30 MB | pdf, jpeg, jpg, png, webp | `mobile/lib/src/presentation/ui/profile/widgets/profile_widgets.dart:361-405` |
| Shared document sheet `onPickDocuments` (defaults; camera or files) | 6 | 30 MB | pdf, jpeg, jpg, png, webp | `mobile/lib/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart:340-378` |
| Task attachments | 5 | default | default | `mobile/lib/src/presentation/ui/profile/options/task/add_task/widgets/widgets.dart:33` |
| Delivery documents | 5 | 25 MB | png, jpg, jpeg, webp, pdf, doc, docx | `delivery_support.dart:15-16`, `delivery_form_sheet.dart:124` |
| Guard documents | 6 | default | default | `mobile/lib/src/presentation/ui/profile/options/add_guard/guard_entry/widgets/guard_entry_form.dart:33` |
| Asset photos | 5 | 5 MB | jpeg, jpg, png, webp | `mobile/lib/src/presentation/ui/profile/options/assets/asset_list/widgets/add_asset_sheet.dart:18-19`, `:162` |
| Incident report files | 5 | default (30 MB) | default | `mobile/lib/src/presentation/ui/profile/options/incident_report/widgets/widgets.dart:31`, `:1081-1088` |
| Penalty images | 5 | 5 MB | jpeg, jpg, png, webp | `mobile/lib/src/presentation/ui/profile/options/penalties/widgets/add_penalty_sheet.dart:77-78`, `:550` |
| Complaint and complaint reply | 6 | 30 MB | default | `mobile/lib/src/presentation/ui/profile/options/complaint/add_complaint/widgets/widgets.dart:22`, `:29`; `mobile/lib/src/presentation/ui/profile/options/complaint/update_complaint/widgets/widgets.dart:19` |
| Employee notes | 5 | 30 MB | pdf, jpeg, jpg, png, webp | `mobile/lib/src/presentation/ui/profile/options/employee_notes/employee_notes_view.dart:815-818` |
| Leave application | 6 | 30 MB | pdf, jpeg, jpg, png, webp | `mobile/lib/src/presentation/ui/profile/options/leave/apply_leave/widgets/apply_leave_form.dart:764-767`, `:797-800` |
| Support tickets | default | default | pdf, jpeg, jpg, png, webp, mp4, mov, mkv | `mobile/lib/src/presentation/ui/settings/option/contact_support/create_ticket/create_ticket_view.dart:245`, `:294` |
| Company logo | 1 | default | svg | `mobile/lib/src/presentation/ui/settings/option/company_settings/widget/widget.dart:387` |
| Visitor document photos | 2 per document (civil ID, passport) | none | jpg, jpeg, png, webp | `mobile/lib/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart:654`, `:721`; `visitor_entry_cubit.dart:606-611` |
| Chat | per chat spec | image 5 MB, video 30 MB, audio 15 MB, pdf 30 MB, document 30 MB | per chat spec | `chat_cubit.dart:76-80` |

The pickers reject files over the size limit and files with another extension, and cut the selection to the remaining count, each with a toast (`profile_widgets.dart:382-404`). The module specs are authoritative for each screen; this table is the cross-module summary.

### 7.7 Deleting uploaded files

`POST /upload/delete-s3-file` with `{ "fileKey": [ ... ] }`. The Flutter helper trims the keys, drops empty ones, removes duplicates, and swallows any error (`aws_upload_file_helper.dart:123-131`). It is called when the user removes an attachment that was already uploaded or replaces a profile photo (`user_repository.dart:213-220`). The server deletes whatever keys it is given; there is no ownership check (`uploadHelper.ts:463-505`).

### 7.8 Building a display URL

`imageBaseUrl` = `https://{env.bucketName}.s3.{env.region}.amazonaws.com/` (`environment.dart:41-43`). Objects are fetched with a plain GET, no `Authorization` header and no signed URL; the bucket must therefore allow public reads (bucket policy is not in the repository: UNVERIFIED).

Rule, combining what the call sites do (for example `mobile/lib/src/presentation/ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart:118-129`, `mobile/lib/src/presentation/ui/profile/widgets/document_view.dart:22-36`, `delivery_support.dart:59-62`):

1. Empty value: no image.
2. Value starts with `http://`, `https://` or `data:`: use it unchanged.
3. Value is the path of an existing local file (an attachment picked but not yet saved): use the local file.
4. Otherwise: remove a leading `/` and prefix `imageBaseUrl`.

Most call sites only do step 4 by string concatenation (`'${imageBaseUrl}$key'`, in about 70 places). One screen adds a missing folder: visitor document images that do not start with `document` get `document/` prefixed (`mobile/lib/src/presentation/ui/profile/options/visitor/security/visitor_detail/visitor_detail_view.dart:895-899`). Videos and PDFs use the same base URL. The thumbnail of an image or video is its own key (7.3).

## 8. Downloads and exports

### 8.1 List exports (Excel and PDF)

One service handles every list export: `ExportService.downloadFile` (`export_service.dart:28-80`).

Request:

| Item | Value |
| --- | --- |
| Method and URL | `GET {apiBaseUrl}<endpoint>` |
| Query | The list's current filters plus `exportType`: `1` = Excel, `2` = PDF (`mobile/lib/src/utils/enum.dart:1720-1728`, `backend/src/utils/enum.ts:573-576`) |
| Headers | `Authorization: Bearer <access token>`, `lang: <language_code or en>`, `env: test` (`export_service.dart:37-41`) |
| Response type | Raw bytes |
| Timeouts | 60 s connect, 60 s receive (`export_service.dart:14-20`) |

Response on success (example `backend/src/controllers/attendance/dailyAttendanceController.ts:636-645`, `:674-679`):

| Format | `Content-Type` | `Content-Disposition` |
| --- | --- | --- |
| Excel | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | `attachment; filename="<name>-<yyyyMMddHHmmss>.xlsx"` |
| PDF | `application/pdf` | `attachment; filename="<name>-<yyyyMMddHHmmss>.pdf"` |

The file content is localized with the `lang` header; PDFs are laid out right-to-left for `ar` and `ur` (`backend/src/utils/helper/exportLanguageHelper.ts:5-23`). On failure the server answers with the usual plain JSON error and a 4xx or 5xx status.

What the app does with the bytes (`export_service.dart:52-79`):

1. Choose the folder: Android `/storage/emulated/0/Download/Security-Saas`, created if missing; iOS the app's Documents directory.
2. Name the file `<fileNamePrefix>-<yyyyMMddHHmmss>.<pdf or xlsx>` using the device clock. The server's `Content-Disposition` name is ignored.
3. Write the bytes.
4. Show a local notification titled `Download Complete` with body `File saved: <file name>` on the Android channel `security-saas-notifications`. Its payload is the JSON `{ "notificationType": "100", "filePath": "<path>" }` (`export_service.dart:82-108`; 100 is `NotificationType.localDownload`, `mobile/lib/src/utils/enum.dart:210`).
5. The screen shows a success toast with an Open action (`mobile/lib/src/presentation/components/export_popup_menu_button.dart:10-20`).
6. Open, from the toast or from tapping the notification (`mobile/lib/src/presentation/logic/notification/notification_bloc.dart:291-297`): open the file with the system's default app; if no app can open it, open the containing folder (`export_service.dart:110-116`).

Export catalog:

| List | Endpoint | `fileNamePrefix` | Call site |
| --- | --- | --- | --- |
| Company attendance | `/attendance/daily-attendance/export-list` | `attendance-list-report` | `company_attendance_bloc.dart:201-220` |
| Task summary | `/task/export-task-summary` | `task-summary` | `task_list_bloc.dart:190-208` |
| Scheduled task detail | `/task/export-scheduled-task-detail` | `scheduled-task-detail` | `task_details_bloc.dart:215-228` |
| Missed selfie actions | `/selfie-reminders/missed/export` | `missed-selfie-actions` | `missed_selfie_actions_bloc.dart:135-153` |
| Visitors | `/visitor/export` | `visitor-report` | `visitor_list_bloc.dart:230-247` |
| Incident reports | `/incident-report/export-incident-reports` | `incident-report-list` | `incident_report_list_bloc.dart:269-285` |
| Leave | `/leave/export` | `leave-list` | `company_leave_list_bloc.dart:232-249` |
| Penalties | `/penalties/export` | `penalties-list` | `penalty_list_bloc.dart:309-333` |
| Complaints | `/complain/export-complain` | `complaints` | `complaint_list_bloc.dart:272-292` |
| Support tickets | `/support/export-ticket` | `support-tickets` | `ticket_list_cubit.dart:102-119` |
| SOS history | `/sos/export` | `sos-history` | `alert_history_bloc.dart:103-115` |

The query members of each export are listed at the call sites and belong to the module specs.

QUIRKS:

| Quirk | Detail |
| --- | --- |
| The file is written before the status is checked | `export_service.dart:67-75` writes the body to disk and only then compares the status with 200. With Dio's default settings a non-2xx status throws earlier, so in practice an error body is not saved; a native client must check the status first and never write an error body to a `.pdf` or `.xlsx` file. |
| No token refresh | This client has no interceptor. An expired access token gives a failed export; the user has to trigger any other API call (which refreshes) and try again. A native client should run exports through the same refresh logic as other calls. |
| `env: test` | Sent on every export. It has no effect on a binary response or on a plain error body. It can be omitted. |
| Error body arrives as bytes | Because the response type is bytes, the JSON error body is not parsed and the user sees a generic failure. A native client should decode a non-2xx body as JSON and show `error`. |

### 8.2 Payslip PDF

Two screens download a payslip with their own bare HTTP client (`payslips_details_bloc.dart:62-96`, `release_salary_bloc.dart:102-145`; full paths in 2.2):

| Item | Value |
| --- | --- |
| Method and URL | `GET {apiBaseUrl}/payroll/download-salary-slip` |
| Query | `guardId`, `month`, `year` |
| Headers | `Authorization: Bearer <access token>`, `env: test`, `Content-Type: application/json`. No `lang`. |
| Response | `application/pdf`, `Content-Disposition: attachment; filename="payslip-<guard number>-<current month>-<current year>.pdf"` (month and year of the download date, not of the payslip) (`backend/src/controllers/payroll/newPayrollController.ts:1629-1634`) |
| Allowed account types | 3, 4 and 5 (`backend/src/routes/payroll/newPayrollRoutes.ts:135-143`) |
| Saved as | `transaction_invoice_<epoch ms>.pdf` in the same folder as exports |
| After saving | Opened at once with the system's default app. No notification. |

QUIRK: the PDF is rendered in the language of the `lang` header (`backend/src/utils/helper/payslipPdfHelper.ts:50-72`), and this call does not send it, so payslips downloaded from the app are always in English. No timeouts are set and there is no token refresh.

DEAD: `ApiClientService.downloadPayrollSlip` (`api_client_service.dart:1762-1764`) is never called.

### 8.3 Site QR code image

Not a network download. The QR card on screen is rendered to a PNG at 3× pixel ratio and saved as `QR_<site name with unsafe characters replaced by _>_<epoch ms>.png` in `/storage/emulated/0/Download` (Android) or the Documents directory (iOS), then opened (`mobile/lib/src/presentation/ui/site_detail/widgets/widgets.dart:405-451`).

### 8.4 Viewing remote files

Images, videos and PDFs attached to records are displayed straight from their S3 URL (7.8); nothing is saved by the app.

### 8.5 Platform facts for the native apps

| Platform | Flutter today | Reference |
| --- | --- | --- |
| Android | Writes with a direct file path into the public Download folder. The manifest declares `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` and `android:requestLegacyExternalStorage="true"`. A `FileProvider` with authority `${applicationId}.fileprovider` exposes the cache directory. | `mobile/android/app/src/main/AndroidManifest.xml:5-6`, `:11`, `:18-26`; `mobile/android/app/src/main/res/xml/file_paths.xml` |
| iOS | Writes into the app's Documents directory, which is visible in the Files app because `UIFileSharingEnabled` and `LSSupportsOpeningDocumentsInPlace` are true. | `mobile/ios/Runner/Info.plist:60-63` |

For the Kotlin app the current equivalent is `MediaStore.Downloads` with relative path `Download/Security-Saas` (no storage permission needed on Android 10 and later) and an `ACTION_VIEW` intent on the returned content URI. For the SwiftUI app keep the Documents directory with the two Info.plist keys, and open the file with Quick Look or the share sheet.

## 9. Local storage

### 9.1 Preferences

One key-value store, opened at start-up as `SharedPreferencesWithCache` (`data_dependency.dart:15-22`) and wrapped by `LocalStorageService`. Every key:

| Key | Type | Value when absent | Holds | Kept at logout | Reference |
| --- | --- | --- | --- | --- | --- |
| `show_intro` | bool | `true` | Whether the intro screens are still to be shown. Set to `false` when the intro is completed. | yes | `local_storage_service.dart:25-29` |
| `language_code` | string | null (readers use `en`) | UI language and the `lang` header: `en`, `ar`, `hi`, `ur`. Writing null stores `en`. | yes | `local_storage_service.dart:31-39` |
| `notification_status` | bool | `true` | The notifications switch in settings. | yes | `local_storage_service.dart:41-49` |
| `auto_unlock` | bool | `false` | Nothing. No code reads or writes it outside the service (DEAD). | no | `local_storage_service.dart:51-59` |
| `session_token` | string | null | Access token. Its presence means "logged in". | no | `local_storage_service.dart:61-69` |
| `refresh_session_token` | string | null | Refresh token. | no | `local_storage_service.dart:71-79` |
| `user` | string | null | JSON text of the current user (`UserData`, `mobile/lib/src/data/model/user_model.dart:20-57`): identity, `userType`, `roleId`, `companyId`, `attendanceTimezone`, `guardDetails`, `companyDetails` and more. Source of the company timezone and of the guard id (`guardDetails.user`). | no | `local_storage_service.dart:81`, `:103-117` |
| `rolePermissionList` | string list | null | Permission names of the user's role, loaded from `GET /role/permission-list` for COMPANY_ROLE users. | no | `local_storage_service.dart:119-127`, `user_repository.dart:67-69` |
| `is_guard_check_in` | bool | null | Whether the guard or site supervisor is currently checked in. | no | `local_storage_service.dart:93-101` |
| `user_already_checkIn` | bool | null | Set to `true` by the home screen after a check-in. | no | `local_storage_service.dart:83-91` |
| `theme_mode` | string | `light` | `light`, `dark` or `system`. | no | `local_storage_service.dart:129-155` |
| `primary_color_key` | string | `themeBlue` | Name of the accent colour. | no | `local_storage_service.dart:157-159` |
| `site_qr_key_<siteId>` | string | null | Last known check-in QR key of a site. | no | `local_storage_service.dart:161-166` |
| `site_qr_date_<siteId>` | string | null | When that QR key was generated, as an ISO-8601 date-time. | no | `local_storage_service.dart:161-168` |

Logout (`clearData`, `local_storage_service.dart:13-23`) clears the whole store and writes back `show_intro`, `language_code` and `notification_status`. QUIRK: the theme and the accent colour are lost at logout.

The tokens are in plain preferences. For the native apps store `session_token` and `refresh_session_token` in the Keychain (iOS) and in Keystore-backed encrypted storage (Android); the rest can stay in `UserDefaults` / DataStore. Where the Flutter plugin keeps this store on disk (file name, key prefix) is not visible in the repository: UNVERIFIED. It matters only if the native apps are to take over an existing Flutter session after an update (Appendix C).

### 9.2 Cached screen state

Fifteen state holders (blocs and cubits) persist their last state so that their screens can show data immediately, also offline, before the fresh response arrives. The store is a Hive box in the temporary directory, created at start-up (`mobile/lib/bootstrap.dart:262-267`); the operating system may delete it at any time. The storage key of an entry is the class name plus an optional id. Everything is deleted at logout (`user_profile_bloc.dart:85`, full path in 5.8).

| Class (storage key) | Id suffix | Cached content | Not cached when | Reference |
| --- | --- | --- | --- | --- |
| `HomeBloc` | none | `attendanceId`, `guardAttendanceId`, `isCheckIn`, `lastCheckInTime` (epoch ms), `guardAttendanceList`, `isSelfieVerificationRequired`, `isSelfieVerificationCompleted`, `selfieVerificationDeadline` (epoch ms), `pendingSelfieAttendanceId`, `fullAddress`, `dashboardData`, `guardShiftList`, `runningScheduleData` | | `mobile/lib/src/presentation/ui/home/security/logic/home_bloc.dart:758-808` |
| `SosBloc` | none | `sosCountInWindow`, `windowStartMs` (the 5-minute SOS rate window) | | `mobile/lib/src/presentation/ui/sos/logic/sos_bloc.dart:68-82` |
| `EmployeeAvailabilityOverviewCubit` | none | `freeGuards`, `freeingGuards`, `assigneeUserType` | | `mobile/lib/src/presentation/ui/home/security/widgets/employee_availability_overview_cubit.dart:84-114` |
| `EmployeeAvailabilityBloc` | none | `data`, `page`, `assigneeUserType`, `reachAtEnd` | A search or a days-left filter is active | `mobile/lib/src/presentation/ui/employee_availability/logic/employee_availability_bloc.dart:130-159` |
| `VisitorListBloc` | none | First page of `data` | A search or filter is active | `visitor_list_bloc.dart:202-224` |
| `EmployeeNotesBloc` | none | `data` | A search, guard or site filter is active | `employee_notes_bloc.dart:279-297` |
| `MarkOrNoteBloc` | none | `data` | | `mobile/lib/src/presentation/ui/profile/options/mark_or_note/logic/mark_or_note_bloc.dart:46-61` |
| `TaskDetailsBloc` | task id | `data` | | `task_details_bloc.dart:41`, `:54-72` |
| `ComplaintDetailsCubit` | complaint id | `complaint`, `history` | | `mobile/lib/src/presentation/ui/profile/options/complaint/complaint_details/complaint_details_cubit.dart:20`, `:44-69` |
| `AssignedPolicyBloc` | none | `data` | A search is active | `mobile/lib/src/presentation/ui/profile/options/policy/assigned_policy/logic/assigned_policy_bloc.dart:64-83` |
| `CompanyPolicyBloc` | none | `data` | A search is active | `mobile/lib/src/presentation/ui/profile/options/policy/company/logic/company_policy_bloc.dart:231-250` |
| `LeavePolicyBloc` | none | `data` (id, name, leave-year type and related fields) | A search or leave-year filter is active | `mobile/lib/src/presentation/ui/settings/option/leave_policy/logic/leave_policy_bloc.dart:79-110` |
| `ProfileUpdateRequestBloc` | none | `data` | A search, status or other filter is active | `mobile/lib/src/presentation/ui/settings/option/profile_update_requests/logic/profile_update_request_bloc.dart:191-210` |
| `AppVersionBloc` | none | `versionData` | | `mobile/lib/src/presentation/logic/app_version/app_version_bloc.dart:69-80` (flow is DEAD) |
| `UserProfileBloc` | none | `isUserAuthorized`, `user` | | `user_profile_bloc.dart:90-110` |

QUIRK: `UserProfileBloc` writes its state but never restores it. Restoring requires a member `userIdentifier` that is never written (`user_profile_bloc.dart:93`, `:109`). Its start state comes from the preferences `session_token` and `user` instead (`user_profile_bloc.dart:17-21`).

A native client is free to implement this cache differently (or to leave it out for a first version); the rule to keep is "delete all cached screen state at logout".

### 9.3 Other storage

| Item | Status | Reference |
| --- | --- | --- |
| Hive box `security-saas-cache` in the temporary directory (`CacheService`) | Opened at start-up, never read or written. DEAD. | `data_dependency.dart:24-30`, `mobile/packages/cache_service/lib/src/storage_cache_service.dart` |
| `HydratedCacheStorage` (in-memory map) | Registered, never used. DEAD. | `mobile/lib/src/core/base/cached_storage.dart`, `mobile/lib/src/core/core_dependency.dart:11-14` |
| Downloaded files | Section 8. | |
| Temporary image files | WebP conversions are written next to the source file; the face-check JPEG goes to the temporary directory. Nothing deletes them. | `aws_upload_file_helper.dart:147-151`, `mobile/lib/src/utils/face_detection_helper.dart:20-21` |
| Firebase messaging token | Kept by the Firebase SDK; deleted at logout (`user_repository.dart:208-211`). | |

## 10. Dates and times

### 10.1 Wire formats

| Kind | Format | Direction | Example | Notes |
| --- | --- | --- | --- | --- |
| Instant | ISO-8601, UTC, milliseconds, suffix `Z` | Server to app | `2026-11-30T09:46:00.000Z` | Every date stored in MongoDB is serialized this way by `JSON.stringify` (`encryptData.ts:8`): `createdAt`, `updatedAt`, check-in and check-out times and so on. |
| Instant | ISO-8601, UTC, suffix `Z` | App to server | `2026-11-30T09:46:00.000Z` | Built with `toUtc().toIso8601String()`, for example `expectedAt` (`api_client_service.dart:2686`), `incidentDate` (`mobile/lib/src/data/repository/task_repository.dart:630`, `:666`), manual attendance times (`mobile/lib/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/widget/widget.dart:629-633`). |
| Calendar date | `yyyy-MM-dd` | Both | `2026-11-30` | List filters `fromDate`, `toDate`, `startDate`, `endDate`, and date-only fields. The server reads a date-only string as a day in the company timezone (`backend/src/utils/helper/attendanceDateHelper.ts:54-66`, `:72-80`). |
| Time of day | `HH:mm`, 24-hour | Both | `08:00`, `20:30` | Shift times. They are wall-clock times in the company timezone (`mobile/packages/common_extensions/lib/src/date_time_extensions.dart:120-177`, `:188-220`). |
| Month and year | Two integers `month` (1-12) and `year` | App to server | `month=11&year=2026` | Payroll calls (`payslips_details_bloc.dart:74`). |
| Epoch milliseconds | Integer | Local cache only | | `home_bloc.dart:797`, `:801` |

The exact format of every date member of every endpoint is in the module specs. Rules that hold everywhere:

1. Parse incoming instants as UTC and convert for display; never display the raw string.
2. Send instants with an explicit `Z`. QUIRK: Dart's `toIso8601String()` on a local value prints no offset (`2026-11-30T12:46:00.000`), and a few Flutter call sites send that form (for example `mobile/lib/src/presentation/ui/profile/options/employee_notes/employee_notes_view.dart:650-652`). The server then reads the value in its own timezone. Do not copy this; the module specs say what each of those fields means.
3. Produce wire strings with a fixed locale: Gregorian calendar, ASCII digits, English. iOS: `Locale(identifier: "en_US_POSIX")` and `Calendar(identifier: .gregorian)` on the formatter. Android: `DateTimeFormatter` with `Locale.ROOT` or `Locale.US`. The Flutter app formats most wire dates with `DateFormat('yyyy-MM-dd')` without a locale argument (44 places), which uses the app's current language because the generated localization code sets `Intl.defaultLocale` (`mobile/lib/src/localization/generated/l10n.dart:34-36`). Whether that ever produces non-ASCII digits for `ar`, `hi` or `ur` depends on the `intl` package data: UNVERIFIED. The server matches date-only strings with the pattern `^\d{4}-\d{2}-\d{2}$` and a strict `YYYY-MM-DD` parse, which accept ASCII digits only (`attendanceDateHelper.ts:63-64`).

### 10.2 Company timezone versus device timezone

| Fact | Reference |
| --- | --- |
| Each company has one IANA timezone, `attendanceTimezone`, stored on the company profile. The server falls back to `UTC` when it is missing or invalid. | `backend/src/utils/helper/userHelper.ts:137-150` |
| The server maps old zone names to current ones (`Asia/Calcutta` to `Asia/Kolkata`, `Asia/Katmandu` to `Asia/Kathmandu`, `Asia/Saigon` to `Asia/Ho_Chi_Minh`, `Asia/Rangoon` to `Asia/Yangon`, `Europe/Kiev` to `Europe/Kyiv`, and six `US/...` names). | `backend/src/utils/helper/timezoneCanonicalHelper.ts:5-17` |
| All day boundaries (attendance day, "today", date filters, deadlines) are computed by the server in the company timezone. A "day" is stored as the UTC instant of that day's start in the company timezone. | `backend/src/utils/helper/attendanceDateHelper.ts:5-6`, `:54-66`, `:93-103` |
| The app reads the company timezone from the stored user: `user.attendanceTimezone`, else `user.companyDetails.attendanceTimezone`, else the empty string. | `mobile/lib/src/data/repository/common_repository.dart:61-65` |
| Login returns `attendanceTimezone` only for account types 3, 6 and 8 (5.1). The profile call `GET /user/get-profile` sets it for types 5, 6 and 8 and returns the whole company record, which contains it, as `companyDetails` for type 3. | `authController.ts:156-169`, `backend/src/controllers/user/profileController.ts:94-143` |
| QUIRK: neither call returns a timezone for account type 4 (COMPANY_ROLE). The field exists only on the company record (`backend/src/models/companyModel.ts:64`). For those users the app's company timezone is empty and every date falls back to the device timezone. | `profileController.ts:102-106` |
| Display helpers convert a UTC instant to the company timezone. With an empty timezone they use the device timezone. With an unknown zone name they fall back to `Asia/Kuwait`, then to the device timezone. `Asia/Calcutta` is treated as `Asia/Kolkata`. | `date_time_extensions.dart:45-80` |
| "Today" and "N days ago" for filters are computed in the company timezone. | `date_time_extensions.dart:82-118` |
| Shift times (`HH:mm` in the company timezone) can be converted to the device timezone for display; the device zone id comes from the platform. | `date_time_extensions.dart:120-220`, `common_repository.dart:67-70` |
| The `timezone` request header carries the device zone abbreviation and is ignored by the server (2.1). | `interceptors.dart:89` |

Rule for the native apps: use the company timezone for anything that is a business date or time (attendance, shifts, tasks, leave, deadlines, "today"), exactly as the server does, and fall back to the device timezone only when the user object carries no company timezone. Use `TimeZone(identifier:)` / `ZoneId.of()` with the alias for `Asia/Calcutta`, and treat an unknown identifier as `Asia/Kuwait`.

### 10.3 Locale effects

| Topic | Flutter behaviour | Reference |
| --- | --- | --- |
| Display formats | Named patterns: date `dd/MM/yyyy`, time `hh:mm a`, date and time `dd/MM/yyyy hh:mm a`, date of birth `yyyy/MM/dd`, transaction and support dates `MMM dd, yyyy`. | `mobile/lib/src/utils/constants.dart:31-36` |
| Default locale of the shared helpers | `en`. `toLocalString`, `toUtcString`, `convertUtcToZone` and `dateFormat` all format with English names and digits unless a language is passed. | `date_time_extensions.dart:7-29`, `:45-57` |
| Localized display | Some screens pass the current language code to the formatter so that month and day names are translated. | For example `delivery_support.dart:49-57` |
| Server text | Follows `lang` (2.4). Exported files use ASCII digits in file names on purpose. | `backend/src/utils/helper/exportLanguageHelper.ts:25-30` |

## 11. Pagination

### 11.1 Request

| Parameter | Type | Meaning | Reference |
| --- | --- | --- | --- |
| `page` | integer, 1-based | Page number | `mobile/lib/src/data/services/network/request/common.dart:8-22` |
| `limit` | integer | Page size. Default 10 (`AppConstants.pageSize`, `mobile/lib/src/utils/constants.dart:23`). | same |
| `startDate`, `endDate` | `yyyy-MM-dd` | Optional date range on the base request model | same |
| Filters | various | `search`, `companyId`, `siteId`, `guardId`, `isActive`, `isCancel`, `status`, `fromDate`, `toDate`, `leaveType`, `type`, `guardTypeId`, `complainType`, `creatorUserType`, `listScope`, `userType`, `checkInTiming`, `isExpire`, `targetType`, `pendingApproval`, `assigneeUserType`. Null members are omitted. | `common.dart:24-109`, `common.g.dart:54-81` (same folder) |

All of these are query parameters of a GET. Conventions:

| Convention | Detail | Reference |
| --- | --- | --- |
| "Give me everything" | Send neither `page` nor `limit`. The server paginates only when both are present. In the Flutter code a request object with `page` 0 or `limit` 0 means this; the two parameters are then removed and the filters are kept. | `api_client_service.dart:300-313`, `:769-781`; `backend/src/controllers/attendance/dailyAttendanceController.ts:386` |
| Older call sites | Some drop the whole query (filters included) when `page` or `limit` is 0. | For example `api_client_service.dart:254-258`, `:628-632` |
| Counting only | `page=1&limit=1` and read `meta.total`. | `api_client_service.dart:2173-2201`, `:2411-2432` |
| Fixed large page | A few look-ups ask for one big page, for example `limit=500` or `limit=200`. | `api_client_service.dart:1693`, `:2621` |

### 11.2 Response

`{ "data": [...], "meta": {...} }` (4.1). `meta` is built by each controller, so its members vary:

| Variant | Members | Used by |
| --- | --- | --- |
| Usual | `total`, `page`, `limit` | Most list endpoints (example `dailyAttendanceController.ts:421-425`) |
| `perPage` instead of `limit` | `page`, `perPage`, `total` | Guard groups, grace configs, policy templates (`backend/src/controllers/guard/guardGroupController.ts:138-148`, `backend/src/controllers/setting/graceConfigController.ts:146`, `backend/src/controllers/policyTemplate/policyTemplateController.ts:75-81`) |
| With page count | adds `totalPages` | Deliveries (`backend/src/controllers/delivery/deliveryController.ts:335-340`) |
| With navigation flags | adds `totalPages`, `hasNextPage`, `hasPreviousPage` | News, announcements, policies (`backend/src/controllers/news/newsController.ts:494-501`, `backend/src/controllers/announcement/announcementController.ts:471-478`, `backend/src/controllers/policy/policyController.ts:582-589`) |

When the request had no `page` and `limit`, typical controllers answer `page: 1` and `limit: <total>` (`dailyAttendanceController.ts:421-425`). Decode `meta` leniently: all members optional, `total` the only one the app uses.

### 11.3 How the Flutter pagination helper works

`PaginationListBloc<T>` (`pagination_list_bloc.dart:7-140`) is the base of nearly every list screen. A subclass supplies `fetchListData(page)`; the page size is fixed per list (default 10).

State (`mobile/lib/src/core/base/base_state.dart:61-88`): `data` (items so far), `loading`, `error`, `reachAtEnd`.

1. First load. On creation the helper requests page 1 with `loading = true`. On success: `data` = the page, `reachAtEnd` = (page length < page size). A new first-load trigger abandons the previous one (`pagination_list_bloc.dart:12-15`, `:96-117`).
2. Pull to refresh. With the loader: reset to an empty loading state, then do step 1. Without the loader: request page 1 quietly and replace `data` when it arrives. Refresh triggers are ignored while one is running (`pagination_list_bloc.dart:10`, `:22-35`).
3. Load more. Ignored when `reachAtEnd` or `loading` is true, or while a load-more is running (`pagination_list_bloc.dart:11`, `:38-39`).
4. Next page number = `floor(data.length / pageSize) + 1` (`pagination_list_bloc.dart:43`).
5. If `data.length` is a multiple of the page size: fetch that page, append only items whose `id` is not already in the list, set `reachAtEnd` = (page length < page size) (`pagination_list_bloc.dart:44-58`, `:119-126`).
6. If it is not a multiple (items were removed locally, so server pages have shifted): fetch pages starting at the number from step 4, skip items already shown, and stop when one page-size worth of new items has been collected, a short or empty page arrives, or 50 pages have been scanned (`pagination_list_bloc.dart:63-94`).
7. Items are identified by their `id` property (the `_id` of the record); items without one are never treated as duplicates (`pagination_list_bloc.dart:128-137`).
8. An error keeps the current `data`, stores `error` and clears `loading` (`pagination_list_bloc.dart:26`, `:47`, `:104`).

The end of a list is detected only by a short page. `meta` is not used for this. A list whose length is an exact multiple of the page size therefore costs one extra request that returns an empty page.

## 12. A native client must

Each item is written so that it can be checked in a test or a network trace. Items marked (changed) differ from the Flutter app on purpose; the reason is in Appendix B. Where a change needs the owner's confirmation, Appendix C lists it; until it is confirmed, the Flutter behaviour described in the section referenced by the item is the fallback.

Configuration and headers

1. Ship a `development` and a `production` build, each with its own `apiBaseUrl`, `socketUrl`, `bucketName`, `region`, request key, request IV, response key and response IV, and build every REST URL as `apiBaseUrl` + path, using the paths exactly as written, including the spelling `/gaurd`.
2. Send `Content-Type: application/json`, `Accept: application/json` and `lang` on every API call. `lang` is the stored language code (`en`, `ar`, `hi` or `ur`), or `en` when none is stored. (changed: also on token refresh, exports and payslip downloads.)
3. Send `Authorization: Bearer <access token>` on every API call once a token is stored, and never send it to an S3 URL.
4. Send a `User-Agent` that contains none of the substrings `Mozilla`, `Chrome` and `Safari`. Test: a guard can log in.
5. Never send the header `env: test`. (changed: the Flutter app sends it on two POST calls and on downloads; the same calls work without it, by code reading of `routehandler.ts:10-14`.)

Encryption

6. Encrypt every non-empty JSON body of a POST, PUT, PATCH or DELETE request as `{"mac","value"}` following 3.6, and reproduce test vectors 1, 2 and 3 of 3.9 byte for byte in a unit test.
7. Send empty bodies, GET requests, query strings and path segments unencrypted, and send S3 uploads as raw bytes.
8. For every 2xx JSON response that has a `mac` member: verify the MAC, decrypt following 3.7, and treat a MAC mismatch, a decryption error or invalid JSON as a failed request. (changed: the Flutter app passes the undecrypted object on.)
9. Accept a 2xx JSON response without a `mac` member as plain JSON. Test: `GET /setting/v2/get-setting`.
10. Send numbers as JSON numbers and booleans as JSON booleans, and omit members whose value is null.

Envelope and errors

11. Decide success or failure by the HTTP status alone.
12. Unwrap a success body as follows: if `data` is present and not null, decode the model from `data`; otherwise decode it from the whole body. Read `message` and `meta` from the top level.
13. Decode failures as follows: `error` as text when it is a string; `error` as a map of field path to message when it is an object (HTTP 422); `message` as the text when `error` is absent; a generic failure when the body is not JSON. Ignore unknown members.
14. Never compare translated `message` or `error` text, except the two machine codes `2fa_enable` and `recalculation_required`.

Session

15. Store the access and refresh tokens in the Keychain (iOS) or Keystore-backed encrypted storage (Android), and never write tokens, keys or decrypted bodies to logs in release builds. (changed: the Flutter app uses plain preferences.)
16. On HTTP 401 from any API call other than the refresh call: obtain new tokens with `GET /user/auth/refresh-token` and header `Authorization: Bearer <refresh token>`, store both new tokens, then repeat the failed request once with the new access token.
17. Never run two refresh calls at the same time. Requests that fail with 401 while a refresh is running wait for it and then repeat once. Test: ten parallel requests with an expired access token produce exactly one refresh call and ten successes.
18. When the refresh call answers 401, 404 or 409, or its response cannot be decoded: delete both tokens and perform the forced logout of 5.8. When it fails for another reason (no connection, timeout, 5xx): keep the tokens and report the original request as failed.
19. Treat a second 401 on the repeated request as final for that request; do not refresh again for it. (changed: the Flutter app loops three times.)
20. Perform the forced logout of 5.8 when the socket delivers `forceLogout` with a non-null payload.
21. On user logout call `PATCH /user/auth/log-out?deviceId=<id>` with no body, using the same `deviceId` that was sent at login, then clean up locally.
22. At any logout delete the tokens, the stored user, the permission list and all cached screen state, delete the push token on the device, disconnect the socket, and keep the language, the intro flag and the notifications switch.
23. Send a `deviceId` at login that is unique per installation and stays the same until logout. (changed on Android: see 5.9.)

Transport behaviour

24. Use a 60 second connect timeout and a 60 second idle (read and write) timeout for API calls, and set explicit timeouts for uploads and downloads as well.
25. Retry a GET that failed because no connection could be made at most twice more, waiting 150 to 300 ms between attempts. Do not automatically retry timeouts, 4xx responses other than the 401 flow, or 5xx responses. (changed: the Flutter app also re-sends writes; see 6.2 and Appendix C.)

Files

26. Upload files only as follows: `POST /upload/get-upload-signed-url`, then `PUT` the raw bytes to the returned `url` with `Content-Type` equal to the declared `fileType`, starting each PUT within 60 seconds of receiving its URL; use the returned `fileKey` in the feature's JSON body; use the folder names of 7.5.
27. After uploading an image or a video, call `POST /upload/generate-s3-thumbnail` with `{ "s3Key": fileKey }`, keep `data.thumbnail.s3Key`, and continue without a thumbnail if the call fails.
28. Build a display URL as in 7.8: values starting with `http://`, `https://` or `data:` unchanged; anything else as `https://{bucketName}.s3.{region}.amazonaws.com/` + key without a leading `/`.
29. Download exports with `GET` + `exportType` (`1` Excel, `2` PDF), check that the status is 2xx before writing anything, save the bytes as `<prefix>-<yyyyMMddHHmmss>.xlsx` or `.pdf` in the Downloads collection (Android) or the Documents directory (iOS), then notify the user and offer to open the file. On a non-2xx status decode the JSON error and show it.

Dates and lists

30. Write every date and time that goes on the wire with a fixed English, Gregorian formatter and ASCII digits, whatever the device language, calendar or numbering system: `yyyy-MM-dd` for days, `HH:mm` for times of day, ISO-8601 UTC with `Z` for instants. Test: with the device set to Arabic and an Islamic calendar the query still reads `fromDate=2026-11-30`. For lists, request `page` (from 1) and `limit` (10 unless the screen says otherwise), stop when a page has fewer items than `limit`, and never show the same `_id` twice.

## Appendix A. Calling conventions found in the Flutter client

All 333 API calls of `api_client_service.dart` follow one of these shapes (29 DELETE, 135 GET, 19 PATCH, 112 POST, 38 PUT).

| Shape | Example | Body on the wire | Reference |
| --- | --- | --- | --- |
| GET, no parameters | `GET /dashboard/get-dashboard` | none | `api_client_service.dart:246-252` |
| GET with query map | `GET /note/get-notes?page=1&limit=10&search=...` | none | `api_client_service.dart:268-286` |
| GET with query written in the path plus a query map (both are merged) | `GET /gaurd/guard-list?isPermission=true&page=1&limit=10` | none | `api_client_service.dart:300-313` |
| GET with a path parameter | `GET /penalties/{id}` | none | `api_client_service.dart:2434-2437` |
| POST with JSON | `POST /user/auth/login` | encrypted | `api_client_service.dart:114-120` |
| POST with JSON and a query | `POST /company-leave-policy/company-add-leave-type?policyId={id}` | encrypted | `api_client_service.dart:1199-1205` |
| POST with an empty object | `POST /user/account-delete-request`, body `{}` | plain `{}` | `api_client_service.dart:134-136` |
| PUT with JSON | `PUT /user/update-personal-profile` | encrypted | `api_client_service.dart:229-231` |
| PUT with no body | `PUT /notification/read-all` | none | `api_client_service.dart:941-943` |
| PUT with a query only | `PUT /notification/read?notificationId={id}` | none | `api_client_service.dart:937-939` |
| PUT with JSON and a query | `PUT /company-leave-policy/company-update-leave-type?leaveTypeId={id}` | encrypted | `api_client_service.dart:1227-1233` |
| PATCH with a query only | `PATCH /gaurd/guard-status?guardId={id}` | none | `api_client_service.dart:349-351` |
| PATCH with JSON | `PATCH /penalties/{id}/review` | encrypted | `api_client_service.dart:2443-2445` |
| DELETE with a query | `DELETE /gaurd/delete-guard?guardId={id}` | none | `api_client_service.dart:341-343` |
| DELETE with a path parameter | `DELETE /visitor/delete-visitor/{visitorId}` | none | `api_client_service.dart:652-654` |
| DELETE with JSON | `DELETE /gaurd/delete-guard-type`, body `{"_id": "{id}"}` | encrypted | `api_client_service.dart:345-347` |
| POST with plain JSON and `env: test` | `POST /feedback/add-feedback`, `POST /incident-report/assign-incident-report` | plain | `api_client_service.dart:104-110`, `:1591-1604` |
| Binary GET outside the API client | Exports, payslip | none | section 8 |
| PUT of raw bytes to S3 | Uploads | file bytes | section 7 |

Notes for the native HTTP layer:

- DELETE and PATCH requests can carry a JSON body. Both URLSession and OkHttp allow this; make sure the request builder does not drop it.
- Path parameters are record ids (24 hexadecimal characters) inserted as they are. One call percent-encodes its id (`api_client_service.dart:1949-1951`).
- The same endpoint is sometimes called with and without `isPermission=true`; it is part of the call, not a constant.

DEAD methods in `api_client_service.dart` (declared, never called; do not port): `uploadProfilePicture` (`:237-240`), `deletePreviousProfilePicture` (`:100-102`), `removeFile` (`:1854-1856`), `downloadPayrollSlip` (`:1762-1764`), `listCountry` (`:164-169`), `getVersionData` (`:1831-1837`, reachable only through an event nothing dispatches).

## Appendix B. Differences and defects found

Flutter client versus backend:

| # | Finding | Client | Server |
| --- | --- | --- | --- |
| B1 | Request MAC | Always computed and sent (`encryption.dart:50-54`). | Never verified (`decryptData.ts:11-18`). |
| B2 | Response decryption failure | Swallowed; the encrypted object is handed to the parser (`interceptors.dart:66-70`). `ResponseDecryptionException` exists (`exceptions.dart:35-42`) but the interceptor never throws it. | Not applicable. |
| B3 | Language of the refresh call | Sends `Accept-Language` (`interceptors.dart:169`). | Reads only `lang` (`i18n.ts:35-37`). |
| B4 | Headers `type` and `timezone` | Sent on every call (`interceptors.dart:88-89`). | Not read. |
| B5 | Login body member `deviceType` | Sent (`auth_repository.dart:71`). | Not read. `loginUserType` is read but not sent (`authController.ts:77-79`). |
| B6 | App version check | `GET /user/auth/get-version` (`api_client_service.dart:1831-1837`). | No such route. The client flow is never started, so nothing breaks. The app has no working forced-update mechanism. |
| B7 | Multipart upload | `POST /upload-file` declared (`api_client_service.dart:237-240`). | Route commented out (`backend/src/routes/index.ts:62`). |
| B8 | `DELETE /remove-file` | Declared with a raw string body (`api_client_service.dart:1854-1856`). | Only `DELETE /user/remove-file` exists (`backend/src/routes/user/profileRoutes.ts:130-134`), and it deletes local files, not S3 objects. |
| B9 | HTTP 403 | Always "account inactive" and logout (`repository.dart:37-38`, `bloc_observer.dart:91-97`). | Used for about 166 unrelated refusals. |
| B10 | HTTP 401 not caused by the token | Refreshes and repeats three times (5.5). | Sends 401 for inactive company and missing role, which a refresh cannot fix (`checkCompanyPackage.ts:29-31`, `userPermission.ts:107-110`). |
| B11 | "No company profile" detection | Compares `message` with the English text `Data not found.` (`api_client_service.dart:2076`). | Sends the translated text of `companySettings.Company_settings_not_found`. |
| B12 | Payslip language | Sends no `lang` (`payslips_details_bloc.dart:71`). | Renders the PDF in the request language, default English (`backend/src/utils/helper/payslipPdfHelper.ts:56`). |
| B13 | Export and payslip calls | No token refresh, error body not decoded (8.1, 8.2). | Sends 401 and JSON errors like any other route. |
| B14 | Presigned URL lifetime | Requests all URLs first, uploads one by one (`aws_upload_file_helper.dart:42-55`). | URLs expire after 60 s (`s3StorageHelper.ts:190`). |
| B15 | Android `deviceId` | A firmware build id, not unique per device (5.9, UNVERIFIED in repo). | Keys push tokens by user and `deviceId`. |
| B16 | Retries of writes | POST, PUT, PATCH and DELETE are re-sent after connection errors (`request_handler.dart:25-31`). | No idempotency keys. |
| B17 | Logout offline | Not possible; the app stays logged in when the call fails (5.6). | Not applicable. |
| B18 | Theme at logout | Theme and accent colour are wiped with the session (`local_storage_service.dart:13-23`). | Not applicable. |
| B19 | Local date-times without offset | A few call sites send `toIso8601String()` of a local time (10.1). | Parses such strings in the server's own timezone. |
| B20 | Company timezone for COMPANY_ROLE users | Falls back to the device timezone when the stored user has no `attendanceTimezone` (`mobile/packages/common_extensions/lib/src/date_time_extensions.dart:45-48`, `:59-62`). | Never sends `attendanceTimezone` to account type 4, at login or with the profile (10.2). |

Server behaviour worth knowing (not a client difference):

| # | Finding | Reference |
| --- | --- | --- |
| S1 | `env: test` disables encryption in every environment. | `decryptData.ts:32`, `responseHandler.ts:17` |
| S2 | The thumbnail endpoint overwrites the original raster image with a 1200 × 1200 centre crop. | `uploadHelper.ts:612-630` |
| S3 | `POST /upload/delete-s3-file` deletes any key it is given; `POST /upload/get-upload-signed-url` signs any folder name. | `uploadHelper.ts:463-505`, `s3StorageHelper.ts:175-180` |
| S4 | The nightly job removes sessions whose access token has expired, even when the refresh token is still valid. | `backend/src/cronjobs/unsubscribeExpiredTokens.ts:15-35` |
| S5 | Tokens issued by a refresh carry only `id`; tokens from 2FA login carry no `deviceId`. Server code that removes a device's push token when its session dies works only for tokens that still have the `deviceId` claim. | `authController.ts:376-378`, `:690-691`, `jwtAuth.ts:64-69` |
| S6 | The package check inside the refresh handler never runs (5.5). | `authController.ts:683-687` |
| S7 | Two success endpoints return plain, unwrapped JSON. | 3.4 |
| S8 | Two error paths return `{ "message" }` instead of `{ "error" }`. | 4.5 |
| S9 | Unknown paths return an HTML 404 page. | 1.2 |
| S10 | Development and production share the same key and IV values; the IV never changes. | 1.1, 3.12 |

Product documentation versus code (the code wins):

| Topic | Documentation | Code |
| --- | --- | --- |
| Transport | The documentation does not describe encryption, the envelope, tokens or headers. | This spec. |
| Incident report attachments | "Up to 5 files ... Each file at most 5 MB" (documentation line 7449). | The phone picker allows 5 files of up to 30 MB each (7.6). |
| Delivery attachments | "Server: accepts files up to 25 MB" (documentation line 5125). | The server never receives the file. It validates the size the client declares in the delivery request (`deliveryValidator.ts:8`). |
| Sessions after company deletion, role switch-off, password change | Described as "signed out" (documentation lines 503, 7979, 8391). | Matches 5.7. The documentation does not mention that devices without a live socket only notice at their next request. |
| Package expiry message | "Company users receive a message indicating that their package has expired" and "Employees and site users are instructed to contact their company" (documentation lines 557-559). | The server sends those two texts (`checkCompanyPackage.ts:39-45`), but the Flutter app never displays them. On a running session the 401 ends in a silent forced logout (5.5, 5.8). At login the 403 is mapped to the generic "account inactive" text (4.8, `mobile/lib/src/presentation/ui/auth/login/login_screen.dart:35-38` shows only string errors). |

## Appendix C. Open questions for the product owner

| # | Question | Why it matters |
| --- | --- | --- |
| C1 | What are the values of `JWT_ACCESS_TIME` and `JWT_REFRESH_TIME` in production? | They decide how often the refresh runs and, with the nightly clean-up (S4), how long an idle device stays logged in. |
| C2 | Is the `/api` prefix removed by a reverse proxy, and are there limits there (body size, timeouts)? | Not in the repository. A proxy limit below the app's 60 s timeout or below typical upload sizes would change client behaviour. |
| C3 | Should the backend recognise the native apps' `User-Agent` so that admin accounts stay blocked on iOS (2.5)? Until then the apps rely on the client-side account-type check. | Parity with the Flutter rule "admins cannot use the app". |
| C4 | Should every HTTP 403 log the user out (B9)? Proposal: log out only on the session signals of 5.7 and show the server's `error` text for a 403, and show the server's text when a session ends because the package expired. | Today a permission refusal can end a session, and the package-expiry message the documentation promises is never shown. |
| C5 | May the native apps stop sending `env: test` (item 5), and can the backend disable that switch in production (S1)? | Removes an encryption bypass. |
| C6 | Should a user who updates from the Flutter app to the native app stay logged in? | Requires reading the Flutter preferences store at first launch; otherwise everyone logs in once more. |
| C7 | Should logout work offline (B17)? Proposal: always clean up locally and call the endpoint best-effort. | Shared devices at sites with poor coverage. |
| C8 | Is the square 1200 × 1200 crop of every uploaded image intended for documents and selfies (S2)? | Affects readability of ID scans; it is server behaviour the apps cannot avoid while they request thumbnails. |
| C9 | Is a forced app update mechanism wanted (B6)? | Needs a new backend endpoint. |
| C10 | Should payslips follow the app language (B12)? Proposal: send `lang`. | One-line client change. |
| C11 | Is a staging environment needed (1.1)? | `staging.json` is empty. |
| C12 | Are the shared, static keys acceptable (S10), and should the native repositories contain them? | Rotation needs a coordinated backend, portal and app release. |
| C13 | May the native apps stop re-sending writes after connection errors (B16, item 25)? | Avoids duplicate check-ins or submissions; users would see an error and retry themselves. |
| C14 | Which stable identifier should the Android app send as `deviceId` (B15)? Proposal: a random id generated at first launch. | Push delivery to the right phone. |
