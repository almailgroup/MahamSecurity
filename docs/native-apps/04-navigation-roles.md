# 04 — App structure, navigation, account types and permissions

Specification of the existing Flutter app ("MAHAM"), written so that the same behaviour can be rebuilt natively in SwiftUI (iOS 17 and later) and in Kotlin with Jetpack Compose. It covers how the app starts, who can sign in, the main shell, every route, the profile and settings menus, the permission model, language, theme, and navigation behaviour.

## 0. How to read this document

| Item | Meaning |
|---|---|
| Paths | Relative to the repository root. `P/` is short for `mobile/lib/src/presentation/`. |
| `routes.dart` | `mobile/lib/src/app/routes/routes.dart` (3,559 lines). |
| `enum.dart` | `mobile/lib/src/utils/enum.dart`. |
| `file:line` | A line in the source at the time of writing. |
| UNVERIFIED | Could not be confirmed in code, or it follows from reading code but was not observed in a running app. |
| "Code" vs "product documentation" | Code is the source of truth. Differences are listed in section 11. |
| Secrets | Never quoted here. They are referred to by setting name only (for example `env.apiEncryptionKey`). |

### 0.1 Names that are easy to confuse

The Flutter code uses older names. Use this table when reading the source.

| In the product | Account type value | Names used in the Flutter code |
|---|---|---|
| Security Company (owner) | 3 | `UserType.company`, "company" |
| Company staff with a role | 4 | `UserType.companyRole`, **"supervisor"**, `isSupervisor`. `SupervisorListScreen` is the list of company staff. Permission keys starting with `supervisor_` are about company staff and their roles. |
| Guard (employee) | 5 | `UserType.guard`, "guard", "security", "employee" |
| Site Management (client site manager) | 6 | `UserType.siteManagement`, "site", "sites management" |
| Site Supervisor | 8 | `UserType.siteSupervisor`, "site supervisor", in some places `isSiteUser` |

So `isSupervisor` in the Flutter code means "company staff role (4)", not "site supervisor (8)".

---

## 1. Startup sequence

### 1.1 From process start to the first screen

1. `main()` creates one global navigator key and calls `bootstrap()` (`mobile/lib/main.dart:5-9`).
2. `bootstrap()` (`mobile/lib/bootstrap.dart:43-244`) does the following, in order:
   1. Builds the dependency container (`DependencyHelper.initialize()`, `bootstrap.dart:47-48`): build-time environment (`mobile/lib/src/core/environment/environment.dart:15-27`, settings `env.baseUrl`, `env.apiBaseUrl`, `env.socketUrl`, `env.apiEncryptionKey`, `env.apiDecryptionKey`, `env.apiEncryptionIvKey`, `env.apiDecryptionIvKey`, `env.googleServerClientId`, `env.bucketName`, `env.region`), local key-value storage, the HTTP client (connect, send and receive timeouts are 1 minute each, `mobile/lib/src/data/data_dependency.dart:34-40`), the Firebase service and the socket client.
   2. Opens a second, disposable state store in the operating system's temporary directory (`bootstrap.dart:262-267`). It holds nothing that must survive (see 1.5).
   3. Sets the system bars to edge-to-edge with transparent status and navigation bars (`bootstrap.dart:246-260`).
   4. Reads the saved theme mode and accent colour (`bootstrap.dart:51-52`).
   5. Starts the UI with these app-wide state holders (`bootstrap.dart:189-233`): language, app version (never used, see 1.7), push notifications, signed-in user profile, main navigation, theme, SOS, dashboard summary (menu badges).
3. The root widget starts (`mobile/lib/src/app/security_saas_app.dart:31-46`):
   1. Installs the global error handler (`mobile/lib/src/app/bloc_observer.dart:57-132`).
   2. Creates the router (`AppRoutes`, `routes.dart:137-183`).
   3. If a session token is stored, requests the profile in the background: `GET /user/get-profile?isPermission=true`.
   4. Initialises push notifications. This asks the operating system for notification permission immediately, before the intro or login is shown (`P/logic/notification/notification_bloc.dart:198-199`), creates the Android channels `security-saas-notifications` and `emergency_channel`, and reads the notification that launched the app, if any.
4. The router opens its initial location `/`, which is the splash screen.
5. The splash screen (`P/ui/splash/splash_screen.dart`) shows the logo, the app name and the tagline, and starts a **3 second** timer (`splash_screen.dart:46-52`). No network request is made and the stored token is not validated.
6. When the timer fires (`splash_screen.dart:62-73`):
   1. If there is no stored session token **and** the intro has not been completed → go to `/intro`.
   2. Else if there is no stored session token → go to `/login`.
   3. Else → go to `/home`.

The two conditions come from `mobile/lib/src/data/repository/common_repository.dart:41-47`:

| Function | Result |
|---|---|
| `shouldShowIntro()` | `session_token == null && show_intro` (the `show_intro` flag defaults to `true`) |
| `shouldShowAuth()` | `session_token == null` |

### 1.2 Intro (first launch only)

1. Screen: `IntroView` (`P/ui/intro_view/intro_view.dart`). Three pages, swipeable.

   | Page | Title key (English) | Image |
   |---|---|---|
   | 1 | `yourSmartSecurityCompanion` ("Your Smart Security Companion") | `AppImages.intro1` |
   | 2 | `trackManageYourDuty` ("Track & Manage Your Duty") | `AppImages.intro2` |
   | 3 | `secureEveryEntry` ("Secure Every Entry") | `AppImages.intro3` |

2. Top row (always laid out left-to-right, `intro_view.dart:111-112`): a language menu on the left listing the four languages by their native names; a "Skip" button on the right, hidden on the third page (`intro_view.dart:188`).
3. Choosing a language applies it at once and saves it (see section 7). No server call.
4. Bottom button: "Continue" on pages 1 and 2 (moves to the next page), "Get Started" on page 3.
5. "Skip" and "Get Started" both save `show_intro = false` and go to `/login` (`intro_view.dart:190-194`, `337-340`).
6. The intro is shown again only if local data is wiped. Logging out keeps `show_intro` (see 1.5).

### 1.3 Sign-in

Screens: `LoginScreen` at `/login`, `GoogleAuthVerify` at `/login/google-auth-verify`. Field rules and the forgot-password flow belong to the authentication spec. Only what drives navigation is described here.

1. The user enters an email or a mobile number, and a password. If the identifier is digits only it is treated as a mobile number (`P/ui/auth/login/logic/login_cubit.dart:67`).
2. The app sends `POST /user/auth/login` with these body fields (`mobile/lib/src/data/services/network/request/auth.dart:16-42`, `mobile/lib/src/data/repository/auth_repository.dart:55-81`):

   | Field | Value |
   |---|---|
   | `type` | `1` mobile, `2` email (`LoginType`, `enum.dart:1089-1096`) |
   | `email` | only when `type` is 2 |
   | `mobile` | only when `type` is 1, formatted `+<country code> <number>` with one space (`login_cubit.dart:71`) |
   | `password` | as typed |
   | `pushToken` | Firebase messaging token (up to 3 attempts, empty string on failure) |
   | `deviceId` | Android: `androidInfo.id`. iOS: `identifierForVendor`, or the model name if that is null |
   | `deviceType` | `"M"` |

   Null fields are omitted.
3. Server checks, in this order (`backend/src/controllers/user/authController.ts:74-194`):

   | # | Check | Failure |
   |---|---|---|
   | 1 | A user with that email or mobile exists and is not deleted | 404 `user.user_not_found` |
   | 2 | Guard (5) with a browser User-Agent (contains `Mozilla`, `Chrome` or `Safari`) | 403 `user.user_not_login_web` (`authController.ts:103-105`) |
   | 3 | Admin (1) or Sub Admin (2) with an app User-Agent (contains `okhttp`, `ReactNative` or `Dart`) | 403 `user.user_not_login_app` (`authController.ts:106-111`) |
   | 4 | Account is active | 403 `user.inactive_account` (`authController.ts:113`) |
   | 5 | For Sub Admin (2) and Company role (4): the role is active | 404 `role.role_inactive` (`authController.ts:115-118`) |
   | 6 | Password matches | 404 `validation.password_miss_match` (`authController.ts:120-122`) |
   | 7 | The company's package has not expired | 403 (`backend/src/middlewares/checkCompanyPackage.ts:39-46`) |
   | 8 | Two-factor is on for the account (`google2faStatus === 1`) | 200 with `message: "2fa_enable"` and **no** tokens (`authController.ts:128-130`) |

   The web panels also send `loginUserType`, which restricts the account types that may use that login page (`backend/src/utils/helper/authHelper.ts:5-24`). The mobile app does not send it.

   On success the response `data` is `{ accessToken, refreshToken, user }` where `user` has `_id`, `name`, `email`, `mobile`, `profileImage`, `userType`, `roleId`, `google2faStatus`, and `attendanceTimezone` for types 3, 6 and 8.
4. Client handling (`login_cubit.dart:62-101`, `P/ui/auth/login/login_screen.dart:24-40`):
   1. If the response `message` equals `"2fa_enable"` → open `/login/google-auth-verify`, passing the typed identifier and password in memory (`login_screen.dart:26-30`).
   2. Otherwise the tokens and the user are saved to local storage at once (`auth_repository.dart:49-53`, `74-76`).
   3. If the account type is one of 3, 4, 5, 8, the app calls `GET /user/get-profile?isPermission=true`, replaces the stored user with the full profile, and keeps the account type from the login response if the profile has none (`login_cubit.dart:35-60`).
   4. If the account type is **not** one of 3, 4, 5, 8 → the error "This user has not logged in through the app." is shown and the user stays on the login screen (`login_cubit.dart:90-96`).
   5. On success → the profile state is set to signed in, and for a Company role (4) the permission list is requested (see 6.2); then the app goes to `/home` (`login_screen.dart:32-33`).
5. Any 403 from the server is shown by the client as "Your account is currently inactive. Please contact support to reactivate your account or for further assistance" (`mobile/lib/src/core/base/repository.dart:37-38`, `bloc_observer.dart:91-97`). This includes checks 2, 3 and 7 above, so the text can be misleading.

**Defect in the Flutter app (do not copy).** In step 4.2 the tokens are stored before the account-type check in step 4.4. When a Site Management (6) account signs in, the server accepts it, the client refuses it, but the session stays in storage. On the next cold start the splash screen sees a token and opens `/home` for an account type the app does not support. The native apps must store the session only after the account type has been accepted, and should call the logout endpoint when they refuse an account.

**Server check 3 depends on the HTTP library.** A native Android client that uses OkHttp sends `okhttp/...` and is treated as an app. A native iOS client that uses `URLSession` sends a `CFNetwork/... Darwin/...` User-Agent, which matches neither list, so the server will not refuse an Admin or Sub Admin on iOS. The client-side allow-list (types 3, 4, 5, 8) is therefore required on both platforms. See open questions.

### 1.4 Two-factor challenge at sign-in

1. Screen: `GoogleAuthVerify` (`P/ui/auth/login/widgets/google_auth_verify.dart`), title "Two-Factor Authentication", one code field (`GoogleAuthForm`) and a "Verify" button that is enabled when the form is valid.
2. The route needs the identifier and password from the login screen: `extra` is a map with `emailMobile` (`EmailMobileInput`) and `password` (`String`) (`routes.dart:216-222`). They are held in memory only. If the app is killed here the user starts again at `/login`.
3. "Verify" sends `POST /user/auth/google2fa-login` with the same body as login plus `otp` (`auth_repository.dart:83-111`).
4. The server repeats checks 1 to 5 and 7 of the login table, then verifies the time-based code with a tolerance of 2 time steps (`authController.ts:328-433`). A wrong code returns 400 `auth.invalid_g2a_otp`. **The server does not check the password on this endpoint** (`authController.ts:330`, the body is read without `password`). This is a server-side weakness; see open questions.
5. Success is handled exactly like step 4.2 to 4.5 of sign-in: tokens stored, profile fetched, account type checked, then go to `/home` (`google_auth_verify.dart:28-37`).

### 1.5 Session restore (cold start while signed in)

1. "Signed in" means only that `session_token` exists in local storage (`mobile/lib/src/data/repository/user_repository.dart:75-77`).
2. The signed-in user object is read from the cached JSON under the key `user` (`mobile/lib/src/data/services/local_storage_service.dart:103-109`). The profile state holder also tries to restore from the disposable store, but its reader requires a key (`userIdentifier`) that the writer never writes, so that path never restores anything (`P/logic/user_profile/user_profile_bloc.dart:91-110`).
3. The permission list is **not** restored from storage into memory at start. It is empty until the request in step 5 finishes (`P/logic/user_profile/user_profile_state.dart:10`).
4. The profile is refreshed in the background (`security_saas_app.dart:42-44`). The splash screen does not wait for it.
5. Every profile refresh publishes the new user object; for a Company role (4) this triggers `GET /role/permission-list` (`user_profile_bloc.dart:64-69`).
6. If the stored token is no longer valid, the first authenticated request gets 401. The HTTP layer then tries `GET /user/auth/refresh-token` with the refresh token; if that fails with 401, 404 or 409, or there is no refresh token, both tokens are removed and a forced logout runs (see 9.5). Details of token refresh belong to the networking spec (`mobile/lib/src/data/services/network/interceptors.dart:132-164`).

Local storage keys (all in one key-value store, `local_storage_service.dart`):

| Key | Type | Default | Kept on logout |
|---|---|---|---|
| `show_intro` | bool | `true` | yes |
| `language_code` | string | `en` | yes |
| `notification_status` | bool | `true` | yes |
| `session_token` | string | none | no |
| `refresh_session_token` | string | none | no |
| `user` | JSON string of the user object | none | no |
| `rolePermissionList` | list of strings | none | no |
| `theme_mode` | `light`, `dark` or `system` | `light` | **no** |
| `primary_color_key` | string | `themeBlue` | **no** |
| `user_already_checkIn`, `is_guard_check_in` | bool | none | no |
| `auto_unlock` | bool | `false` | no |
| `site_qr_key_<siteId>`, `site_qr_date_<siteId>` | string | none | no |

Logout clears the whole store and then writes back `show_intro`, `language_code` and `notification_status` (`local_storage_service.dart:13-23`). The tokens are stored in plain preferences; the native apps should use the Keychain (iOS) and encrypted storage (Android).

### 1.6 Entering the main shell

1. `/home` shows `MainView` (`P/ui/main_view/main_view.dart`).
2. On first display it asks for the current location, which triggers the location permission prompt if not yet decided (`main_view.dart:23-25`, `P/logic/main_navigation/main_navigation_bloc.dart:132-177`). Accuracy "high" with a 15 second limit, then "medium" with 8 seconds, then last known position.
3. The Home tab connects the socket when it is created and again every time the app returns to the foreground (`P/ui/home/security/home_view.dart:68`, `215-219`).
4. On socket connect the server sends `notificationCount` with `{ count }`; the app listens for `forceLogout`, `notificationCount`, `notification` and `roleUpdated` (`main_navigation_bloc.dart:55-65`).

Permission prompts therefore appear in this order on a fresh install: notifications at app start, location on first entry to the shell. Camera and others are asked later by the features that need them (`mobile/lib/src/utils/permission_delegate.dart` holds the camera, storage, photos, notification and location prompts; it is about operating-system permissions and has nothing to do with role permissions).

### 1.7 Version check, forced update, maintenance mode, remote config: present in code, not active

| Piece | Where | State |
|---|---|---|
| Version check state holder | `P/logic/app_version/app_version_bloc.dart` | Registered in `bootstrap.dart:197` but its `FetchAppVersion` event is never dispatched anywhere. |
| Client call | `GET /user/auth/get-version?platform=<android or ios>` (`mobile/lib/src/data/services/api_client_service.dart:1831-1837`) | Never called. |
| Server endpoint | none | `backend/src/routes/user/authRoutes.ts` has no `get-version` route. The call would fail. |
| Expected response shape | `version`, `supportedVersion`, `buildNumber`, `supportedBuildNumber` (`mobile/lib/src/data/model/app_version_model.dart`) | Unused. |
| Comparison rule | current version < `supportedVersion` → forced update; else current < `version` → update available; else compare build numbers the same way (`app_version_bloc.dart:45-67`) | Unused. |
| `ForceUpdateScreen`, `UpdateAvailableBottomSheet` | `P/ui/common/update/update_screen.dart` | Not referenced by any route or widget. |
| `MaintenanceScreen` | `P/ui/common/maintenance/maintenance_screen.dart` | Not referenced. |
| Store links | `AppConstants.playStoreDeepLink`, `playStoreUniversalLink`, `appStoreDeepLink`, `appStoreUniversalLink` (`mobile/lib/src/utils/constants.dart:38-42`) | All four are empty strings. |
| Firebase Remote Config | `FirebaseService.getConfigString` (`mobile/lib/src/data/services/firebase_service.dart:63-66`) | Never called. |
| Router flags `hasForceUpdate`, `isUnderMaintenance` | `routes.dart:153-165` | Never set. |

Result: the shipped app has no version gate, no forced update and no maintenance mode. Whether the native apps need one is a product decision (see open questions).

### 1.8 Every redirect rule in the router

The router is created once (`routes.dart:171-183`) with `initialLocation: '/'`, `overridePlatformDefaultLocation: true` (a start location supplied by the operating system is ignored) and an error screen for unknown paths.

| # | Where | Rule | Effect today |
|---|---|---|---|
| 1 | Global redirect, `routes.dart:176-181` | If `_hasForceUpdate` → `/force-update` | Never fires. The flag is never set and `/force-update` is not a declared route. |
| 2 | Global redirect | If `_isUnderMaintenance` → `/maintenance` | Never fires. Same reason; `/maintenance` is not declared. |
| 3 | Global redirect | `if (!_userAuthorized) return '/login'` | **Commented out** (`routes.dart:179`). The router does not protect any route by sign-in state. |
| 4 | Route redirect on `/intro`, `routes.dart:199-209` | If the intro should show → stay. Else if not signed in → `/login`. Else → `/home`. | Active. |
| 5 | Unknown path, `routes.dart:183` | Show `MissingRouteScreen` (`splash_screen.dart:140-162`): app bar "Page Not Found", the error text, and a "Home" button that goes to `/login` when there is no session token, else `/home`. Text is English only. | Active. Reached by the faulty pushes listed in 4.6. |

Everything else that looks like a redirect is an explicit navigation call in a screen: the splash timer (1.1 step 6), the login success handler (`/home`), logout and forced logout (`/login`, see 9.5).

The router is told to re-evaluate redirects when the signed-in flag changes (`security_saas_app.dart:48-50`, `routes.dart:148-151`), but because rule 3 is commented out nothing happens.

### 1.9 Summary flow

```
process start
  └─ splash "/" (3 s)
       ├─ no token, intro not done ──► /intro ──(Skip | Get Started)──► /login
       ├─ no token ──────────────────► /login
       │                                 ├─ response message "2fa_enable" ──► /login/google-auth-verify ──► /home
       │                                 ├─ account type not in {3,4,5,8} ──► error, stay on /login
       │                                 └─ success ────────────────────────► /home
       └─ token present ─────────────► /home   (profile and permissions refresh in the background)
```

---

## 2. Account types

### 2.1 Enum values

The account type is an integer field `userType` on the user object. The value 7 is not used.

| Value | Flutter `UserType` case (`enum.dart:47-54`) | Flutter `name` string | Label key shown in the app (English) | Backend `UserType` (`backend/src/utils/enum.ts:1-9`) | Can sign in on mobile |
|---|---|---|---|---|---|
| 1 | `admin` | `Admin` | `admin` ("Admin") | `ADMIN` | No. Refused by the client; refused by the server for an app User-Agent. |
| 2 | `subAdmin` | `Sub Admin` | `subAdmin` ("Sub Admin") | `SUB_ADMIN` | No. Same as Admin. |
| 3 | `company` | `Company Management` | `companyManagement` ("Company Management") | `COMPANY` | Yes. Sees every company module. |
| 4 | `companyRole` | `Company Role` | `companyRole` ("Company Role") | `COMPANY_ROLE` | Yes. Same screens as the company, limited by the permissions of the role (section 6). |
| 5 | `guard` | `Security Guard` | `securityEmployee` ("Security Employee") | `GUARD` | Yes. Mobile is the only client (the server refuses a browser). |
| 6 | `siteManagement` | `Site Management` | `sitesManagement` ("Site Management") | `SITE_MANAGEMENT` | No. Refused by the client only (see the defect in 1.3). |
| 8 | `siteSupervisor` | `Site Supervisor` | `siteSupervisor` ("Site Supervisor") | `SITE_SUPERVISOR` | Yes. |

The client allow-list is `UserType.allowsMobileAppLogin` (`enum.dart:80-94`): exactly `{3, 4, 5, 8}`. It accepts the value as an integer, a number, or a numeric string.

Related small enums:

| Enum | Values | Where |
|---|---|---|
| `LoginType` | `mobile` = 1, `email` = 2 | `enum.dart:1089-1096` |
| `MainNavDestination` | `home`, `tasks`, `shift`, `shifting`, `instruction`, `setting` | `enum.dart:672-678` |
| Backend `RolePermissionType` | `ADMIN` = 1, `COMPANY` = 2 | `backend/src/utils/enum.ts:303-306` |

### 2.2 Type-based switches defined on the enum

These getters (`enum.dart:110-131`) are used across feature screens. They are listed here because they are part of the account-type model.

| Getter | True for |
|---|---|
| `showsSiteFilterInLists` | 3, 4 |
| `showsTaskAssigneeTypeFilter` | 3, 4, 8 |
| `showsIncidentReportTypeTabs` | 3, 4, 8 |
| `showsComplaintTypeTabs` | 3, 4, 8 |
| `showsSelfieReminderSettings` | every type except 8 |
| `appliesLeaveOnBehalfOfEmployee` | 3, 4, 8 |

### 2.3 Screens that pick a variant by account type

Four entry screens contain a switch on the account type and build a different inner screen. Types 1, 2 and 6 throw "unimplemented" in all four.

| Entry screen | Company (3) and Company role (4) | Site supervisor (8) | Guard (5) | File |
|---|---|---|---|---|
| `AttendanceView` | `CompanyAttendanceView` | `CompanyAttendanceView`, or `SecurityAttendanceView` when opened with `personalAttendance: true` | `SecurityAttendanceView` | `P/ui/profile/options/attendance/attendance_view.dart:22-33` |
| `LeaveView` | `CompanyLeaveScreen` | `SiteSupervisorLeaveScreen` | `SecurityLeaveScreen` | `P/ui/profile/options/leave/leave_view.dart:22-28` |
| `VisitorLogView` | `CompanyVisitorListView` | `CompanyVisitorListView` | `SecurityVisitorListView` | `P/ui/profile/options/visitor/visitor_log_view.dart:22-28` |
| `InstructionView` | `CompanyInstructionView` | `CompanyInstructionView` | throws | `P/ui/profile/options/instruction/instruction_view.dart:18-27` |

### 2.4 Leftover Site Management (6) code in the mobile app

Site Management cannot sign in, but some code still handles it: a three-item profile menu (`P/ui/profile/profile_view.dart:626`), branches in support-ticket helpers, and the Home screen falls through to the guard layout for any type that is not 3, 4 or 8 (`P/ui/home/security/home_view.dart:464`, `531-607`). None of it is reachable in normal use. Do not port it.

---

## 3. The main shell

### 3.1 Structure

1. `/home` is one page: `MainView` (`P/ui/main_view/main_view.dart`). It has a body and a bottom bar.
2. The body shows exactly one tab screen, chosen by `MainNavigationState.destination` (`main_view.dart:65-79`). The initial destination is `home` (`P/logic/main_navigation/main_navigation_bloc.dart:27`).
3. Tabs are **not** kept alive. Switching tabs disposes the old tab screen and builds the new one from scratch, so scroll position, filters and loaded lists are lost on every switch.
4. Every other screen is a separate page pushed on top of the shell page. A pushed screen covers the bottom bar. There is a single navigation stack for the whole app; tabs do not have their own stacks.
5. The selected tab is remembered while other screens are pushed, because the shell page stays mounted underneath.

### 3.2 Bottom bar per account type

Source: `P/components/bottom_bar.dart:42-93`. Order is left to right in a left-to-right language.

| Position | Company (3) | Company role (4) | Site supervisor (8) | Guard (5) | Destination | Icon (normal / selected) |
|---|---|---|---|---|---|---|
| 1 | Home | Home | Home | Home | `home` | `SvgIcons.icnHome` / `icnHomeFill` |
| 2 | Shifting | Shifting | Tasks/Logs | Tasks/Logs | `shifting` or `tasks` | `icnShift` / `icnShiftFill`, or `icnTask` / `icnTaskFill` |
| 3 | Instruction | Instruction | Shift | Shift | `instruction` or `shift` | `icnInstruction` / `icnInstructionFill`, or `icnShift` / `icnShiftFill` |
| 4 | Setting | Setting | Setting | Setting | `setting` | `icnSetting` / `icnSettingFill` |

While the user object is not loaded yet, or for any other account type, only Home and Setting are shown.

The Company role sees the Shifting and Instruction tabs even without the matching permission. The tab screen itself then shows the access-denied view (3.3).

Appearance facts (`bottom_bar.dart:16-36`, `119-176`):

| Property | Value |
|---|---|
| Height | 70 logical pixels plus the bottom safe-area inset |
| Background | theme primary colour, top corners rounded, shadow `black12` blur 50 |
| Icon | 24 × 24, tinted with the theme "secondary" colour (white in both themes) |
| Label | Shown only under the selected tab, small text, followed by a 14 × 7 half-pill marker. Label keys: `home` ("Home"), `taskslogs` ("Tasks/Logs"), `shift` ("Shift"), `shifting` ("Shifting"), `instruction` ("Instruction"), `setting` ("Setting") |
| Item width | 50; a selected Tasks, Instruction or Shifting item is 90 wide |
| Shell content inset | The shell scaffold draws behind the bar. Home content adds `AppBottomBar.occupiedHeight` (70 + bottom inset) as bottom padding (`bottom_bar.dart:20`) |

### 3.3 What each tab hosts

| Destination | Screen built | File | Notes |
|---|---|---|---|
| `home` | `HomeView` | `P/ui/home/security/home_view.dart` | Dashboard. Content differs by account type (other spec). Top bar: avatar on the left opens the profile menu (`/home/profile`, `home_view.dart:359`); bell opens the notification list (`/home/notification-screen`, `home_view.dart:399`); for types 5 and 8 an SOS button opens `/home/sos-screen` (`home_view.dart:411-430`). |
| `tasks` | `TasksView(args: TasksLogsArgument(isShowLeading: false))` | `P/ui/tasks_logs/tasks_logs_view.dart` | Assigned tasks and logs. Opens `/employee-task-details` (root-level route, see 4.3). |
| `shift` | `ShiftScreen(args: ShiftArgument(isShowLeading: false))` | `P/ui/profile/options/shift/shift_screen.dart` | Own shifts. Opens `/home/shift-details`. |
| `shifting` | `ShiftingListView(fromHomeView: true)` | `P/ui/profile/options/shifting_list/shifting_list_view.dart` | Shift definitions. Company role needs `shifting_list`; without it an access-denied view with a "Go back" button that selects the Home tab (`shifting_list_view.dart:84-92`). Opens `/home/create-shifting`. |
| `instruction` | `InstructionView(showLeading: false)` | `P/ui/profile/options/instruction/instruction_view.dart` | Instructions. Company role needs `instruction_list`. Opens `/home/instruction-entry`. |
| `setting` | `SettingsScreen` | `P/ui/settings/settings_view.dart` | Settings menu (section 5.2). |

The dashboard cards on the Home tab are the second entry into most modules. Card to route mapping (`P/ui/home/security/widgets/widgets.dart:784-826`), all pushed as children of `/home`:

| Card | Route | Shown to | Company role needs |
|---|---|---|---|
| Site | `/home/create-site-list` | 3, 4 | `site_list` |
| Site Supervisor | `/home/site-supervisor-list` | 3, 4 | `site_supervisor_list` |
| Employee | `/home/guard-list` | 3, 4 | `employee_list` |
| Shifting | `/home/shifting-list` | 3, 4, 8 | `shifting_list` |
| Scheduling List | `/home/schedule-list` | 3, 4, 8 | `scheduling_list` |
| Task | `/home/task-list` | 3, 4, 8 | `task_main_list` |
| Task Penalties | `/home/task-penalties` | 8 | not applicable |
| Penalties | `/home/attendance-hub` | 3, 4 | `penalty_list` |
| Leave | `/home/leave` | 3, 4, 8 | `leave_list` |
| Visitor | `/home/visitor-log` | 8 | not applicable |
| Delivery | `/home/delivery` | 3, 4, 8 | `delivery_list` |
| Types | `/home/delivery/types` | 3, 4 | `delivery_type_list` |

Card order for types 3 and 4: Site, Site Supervisor, Employee, Shifting, Scheduling List, Task, Penalties, Leave, Delivery, Types. Card order for type 8: Task, Task Penalties, Leave, Visitor, Delivery, Shifting, Scheduling List. The card list and its permission filter are in `home_view.dart:239-351`. The whole dashboard is replaced by an access-denied view for a Company role without `company_dashboard` (`home_view.dart:468-476`). For the guard, the Home tab has six buttons: "Tasks & logs" (switches to the Tasks tab), Incident report (`/home/incident-reports`), Visitor log (`/home/visitor-log`), Chat (`/home/chat`), Assets (`/home/assets`), Delivery (`/home/delivery`) (`home_view.dart:546-602`).

### 3.4 Badges

| Badge | Where it is shown | Source of the number |
|---|---|---|
| Bottom bar | Nowhere. The bar item has a badge slot but it is hard-coded invisible (`bottom_bar.dart:142`). | none |
| Unread notifications | Bell in the Home top bar. Hidden at 0, shows `99+` above 99 (`home_view.dart:400-408`). | Socket event `notificationCount` with payload `{ "count": <int> }`, sent on connect and whenever notifications change (`main_navigation_bloc.dart:73-77`, `backend/src/socket/socketProvider.ts:41-43`). The profile response also carries `notificationCount`, but the bell does not use it. |
| Profile menu rows | See 5.1. Hidden at 0, `99+` above 99 (`P/components/menu_list.dart:90-98`). | `GET /dashboard/today-attendance-summary`, model `DashboardSummaryModel` (`mobile/lib/src/data/model/dashboard_summary_model.dart`). Not requested for a guard (`P/logic/dashboard_summary/dashboard_summary_bloc.dart:49-54`). |
| Support row in Settings | See 5.2. | Same summary: `pendingEmployeeSupportTickets` + site ticket counts (`pendingSupportTicketsMenuCount`). |
| Chat row in the profile menu | Unread chat count | `ChatSocketBus.instance.unreadCount` (chat spec). |

The summary is re-requested when the profile menu opens, when the user returns to it, when the Settings tab is built, and when a push or socket notification of a relevant type arrives (`notificationRefreshesPendingCounts`, `enum.dart:386-472`).

Summary fields and the menu counts built from them (`dashboard_summary_model.dart:159-196`):

| Menu count | Formula (missing fields count as 0) |
|---|---|
| `pendingApprovalsCount` | `pendingApprovals` + `pendingApprovalsSiteSupervisors` |
| `pendingLeaveRequestsCount` | `pendingLeaveRequests` + `pendingLeaveRequestsSiteSupervisors` |
| `pendingManualEntriesCount` | `pendingManualEntries` + `pendingManualEntriesSiteSupervisors` |
| `pendingAttendanceMenuCount` | `pendingApprovalsCount` + `pendingManualEntriesCount` |
| `pendingPenaltiesMenuCount` | `pendingPenalties` + `pendingPenaltiesSiteSupervisors` + `pendingPenaltyAttendanceApprovals` + `pendingPenaltyManualEntries` |
| `pendingComplaintsMenuCount` | `pendingEmployeeComplaints` + (`pendingSiteManagementComplaints` + `pendingSiteSupervisorComplaints` when either is present, else `pendingSiteComplaints`) |
| `pendingIncidentReportsMenuCount` | `pendingSiteManagementIncidentReports` + `pendingSiteSupervisorIncidentReports` + `pendingGuardIncidentReports` |
| `pendingTasksMenuCount` | `pendingSiteTasks` + `pendingEmployeeTasks` |
| `pendingSupportTicketsMenuCount` | `pendingEmployeeSupportTickets` + (`pendingSiteManagementSupportTickets` + `pendingSiteSupervisorSupportTickets` when either is present, else `pendingSiteSupportTickets`) |

---

## 4. Routes

### 4.1 How routing works in the Flutter app

1. All routes are declared in one file, `routes.dart`, with the `go_router` package. There are **366** route declarations; three helper functions (`buildDeliveryRoute`, `buildIncidentReportsRoute`, `buildAssetsRoute`, `routes.dart:3472-3559`) are mounted in more than one place, which gives **374** concrete routes.
2. **No route has a name.** Routes are identified by path only. The "route name" column asked for in a classic route table does not exist; the path is the identifier.
3. Two routes are at the root: `/employee-task-details` (`routes.dart:185-191`) and `/` (`routes.dart:192`). Everything else is nested under `/`, so the splash page is the bottom page of every navigation stack (consequences in 9.4).
4. Screens navigate **relative to the current path**. The usual call is "push current path + `/segment`" (`context.currentPath` is defined in `routes.dart:84-86`). 286 of the 380 navigation calls have this form; 63 use an absolute path; the rest compute a path (4.5).
5. Because navigation is relative, the same screen has to be declared under every parent it can be opened from. That is why the document viewer appears 62 times and the option picker 28 times, and why the leave, task, complaint, visitor and site sub-trees are repeated under `/home`, `/home/profile` and `/home/notification-screen`.
6. Arguments are passed as an in-memory object (`state.extra`), not in the URL. The only route that reads URL query parameters is `/home/chat` (`commonId`, `senderId`, `routes.dart:3102-3113`). An `extra` object does not survive a process restart.
7. Most builders tolerate a missing or wrong `extra` and fall back to an empty value. Six screens cast without a check and crash if the argument is missing (`EmployeeTaskDetailsView`, `GoogleAuthVerify`, `GuardChangePasswordView`, `QrScanView` at `/home/qr-scan`, `SiteDetailView`, `VisitorDetailView`); they are marked in bold in the tables.
8. Results are returned by popping with a value. Examples: the option picker returns the selected string or list of strings; the map picker returns a map; the visitor QR scanner returns a visitor id; many add and edit screens return `true` so the list behind them reloads; the change-credential screen returns `ChangeCredentialResult`.
9. Pushed pages cover the bottom bar (3.1).

For the native apps there is no reason to copy the path scheme. A typed destination per screen (4.3 lists the argument types) with one stack is equivalent. What must be kept is the behaviour: which screen opens from where, with which argument, and what comes back.

### 4.2 Where each top-level area is entered from

| Path | Opened from |
|---|---|
| `/intro`, `/login`, `/home` | Splash timer (1.1). `/login` also from logout and forced logout. |
| `/login/forgot-password`, `/login/google-auth-verify` | Login screen |
| `/home/profile` | Avatar in the Home top bar |
| `/home/notification-screen` | Bell in the Home top bar; also the parent of every push-notification target (9.3) |
| `/home/sos-screen`, `/home/alert-details`, `/home/qr-scan`, `/home/selfie-verification`, `/home/attendance-info`, `/home/shift-details`, `/home/employee-availability` | Home tab widgets |
| `/home/guard-list`, `/home/create-site-list`, `/home/site-supervisor-list`, `/home/shifting-list`, `/home/schedule-list`, `/home/task-list`, `/home/task-penalties`, `/home/attendance-hub`, `/home/leave`, `/home/visitor-log`, `/home/delivery`, `/home/incident-reports`, `/home/assets` | Home dashboard cards and guard buttons (3.3); several also from the site detail screen |
| `/home/create-shifting`, `/home/instruction-entry` | Shifting and Instruction tabs |
| `/employee-task-details` | Tasks tab and the site tab of the task list, by absolute push (`P/ui/tasks_logs/tasks_logs_view.dart:102-103`, `P/ui/profile/options/task/task_list_site_tab_body.dart:156-157`) |
| `/home/2fa-status`, `/home/my-policy`, `/home/my-leave-policy`, `/home/language`, `/home/change-password`, `/home/ticket-list`, `/home/feedback`, `/home/legal`, `/home/common-setting`, `/home/attendance-grace-settings`, `/home/company-settings`, `/home/selfie-reminder-settings`, `/home/holiday-setting`, `/home/send-notifications`, `/home/send-emails`, `/home/policy` | Settings tab (5.2) |
| `/home/news`, `/home/my-news`, `/home/announcements`, `/home/my-announcements`, `/home/chat` | Profile menu, by absolute push; announcements and chat also from notifications |
| `/home/profile/**` | Profile menu (5.1) and the site detail screen |

### 4.3 Argument types passed as `state.extra`

Types that exist only to carry navigation arguments. API models used as arguments (for example `GuardResponseData`, `LeaveResponseData`, `SiteData`, `TaskResponseData`, `VisitorData`, `NewsData`) are described in the feature specs.

| Type | Fields | Declared in (`mobile/lib/src/`) |
|---|---|---|
| `AuthNavigationDataModel` | `token: String?`, `resetByMobile: bool?`, `emailMobileInput: String?`, `isFromEditProfile: bool?`, `type: int?`, `verifyType: int?` | `data/model/auth_navigation_data_model.dart:7` |
| `CommonListArgs` | `data: List<String>?`, `title: String?`, `selectedItem: String?`, `multipleSelectedItems: List<String>?`, `isMultiSelect: bool`, `otherOption: String?`, `otherLabel: String?`, `otherHint: String?`, `initialOtherText: String?` | `presentation/ui/common/list/list_screen.dart:14` |
| `LocationArgs` | `position: List<double>?`, `address: String?`, `isPicker: bool` | `presentation/ui/common/location_provider/widgets/widgets.dart:1` |
| `AttendanceArgs` | `attendanceId: String?` | `presentation/ui/attendance/widgets/widgets.dart:17` |
| `SelfieVerificationRouteExtra` | `attendanceId: String?`, `selfieReminderId: String?`, `isWarning: bool` | `presentation/ui/qr_attendance/selfie_verification_route_extra.dart:3` |
| `EmployeeTaskDetailsArgs` | `data: ScheduleTaskResponse`, `onTaskUpdated: (ScheduleTaskResponse) -> void`, `onRefreshList: () -> void` | `presentation/ui/tasks_logs/tasks/employee_task_details_view.dart:18` |
| `AttachDocumentArgs` | `taskId: String?`, `scheduledTaskDocuments: List<DocumentResponseModel>?`, `notes: String?`, `status: int?`, `hasExistingNotes: bool` | `presentation/ui/tasks_logs/notes_documents/widgets/widgets.dart:19` |
| `ShiftArgument`, `TasksLogsArgument` | `isShowLeading: bool` (set by the route, not by the caller) | `presentation/ui/profile/options/shift/shift_screen.dart:30`, `presentation/ui/tasks_logs/tasks_logs_view.dart:19` |
| `TaskDetailsArgs` | `id: String?` | `presentation/ui/profile/options/task/task_details/widgets/widgets.dart:23` |
| `AccountDeleteRequestListArgs` | `requesterUserType: int` | `presentation/ui/profile/options/account_delete_request/account_delete_request_list_view.dart:22` |
| `ComplaintListArgument` | `complainType: int?`, `creatorUserType: int?`, `listScope: String?` (`own` or `assigned`) | `presentation/ui/profile/options/complaint/complaint_flow.dart:5` |
| `SupportTicketListArgument` | `filterUserType: int?`, `listScope: String?` (`own` or `assigned`), `adminTickets: bool`. A bare `int` is also accepted and read as `filterUserType`. | `presentation/ui/settings/option/contact_support/ticket_list/support_ticket_flow.dart:7` |
| `TicketConversationArgument` | `status: int?`, `ticketId: String?`, `subject: String?`, `eventId: String?`, `propertyBookingId: String?`, `senderType: String?`, `participantId: String?`, `userImage: String?`, `userType: int?`, `isChat: bool?`, `canClose: bool?` | `presentation/ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart:21` |
| `IncidentReportDetailsRouteArgs` | `report: IncidentReportResponseData`, `reportType: int?` | `presentation/ui/profile/options/incident_report/widgets/widgets.dart:168` |
| `MissedSelfieActionDetailArgs` | `item: MissedSelfieActionModel` | `presentation/ui/profile/options/missed_selfie_actions/missed_selfie_action_detail_view.dart:24` |
| `AddSiteArgs` | `siteId`, `moduleType`, `name`, `email`, `mobile`, `mobileCode`, `password`, `street`, `city`, `state`, `country`, `zipcode`, `address`, `countryId`, `stateId`, `cityId` (all `String?`), `coordinates: List<double>?`, `radius: double?`, `displayAddress: String`, `latLng` | `presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart:31` |
| `AddInstructionArgs` | `instructionId`, `site`, `title`, `description`, `moduleType` (all `String?`) | `presentation/ui/profile/options/instruction/company/add_instruction/widgets/widgets.dart:29` |
| `CreateShiftingArgs` | `selectShiftingType`, `siteId`, `fromTime`, `toTime`, `createShiftingType`, `shiftingId` (all `String?`) | `presentation/ui/profile/options/shifting_list/create_shifting/create_shifting_screen.dart:23` |
| `ChangeSchedulePeriodArgs` | `assigneeUserType: int`, `schedulingId`, `assigneeId`, `assigneeName`, `siteId`, `siteName`, `scheduleFromDate`, `scheduleToDate`, `shiftStartTime` (all `String?`), `lockedToSchedule: bool` | `presentation/ui/profile/options/assign_guard/change_period/change_schedule_period_view.dart:22` |
| `ViewAttendanceInfoArgs` | `attendanceResponse: AttendanceResponse?`, `moduleType: String?` | `presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart:29` |
| `AddVisitorArgs` | `visitorId`, `moduleType`, `name`, `mobile`, `mobileCode`, `vehicleNo`, `civilId`, `passportNumber`, `reason`, `notes`, `email` (all `String?`), `checkIn: DateTime?`, `checkOut: DateTime?`, `purpose: int?`, `documentImage: VisitorFileData?`, `hasVehicle: bool`, `existingVehicles: List<ExistingVehicleArg>`, `passportImages: List<VisitorFileData>?`, `civilIdImages: List<VisitorFileData>?` | `presentation/ui/profile/options/visitor/visitor_log_view.dart:51` |
| `AddRoleArgs` | `roleId: String?`, `roleName: String?`, `moduleType: String?` | `presentation/ui/profile/options/role_permission/role_list/role_list_view.dart:33` |
| `AddMarkOrNoteArgs` | `moduleType`, `noteId`, `title`, `description`, `date` (all `String?`) | `presentation/ui/profile/options/mark_or_note/add_mark_or_note/add_mark_or_note_view.dart:25` |
| `PaySlipsDetailsArgs`, `CreatePaySlipArgs` | `guardId: String?`, `month: int?`, `year: int?` | `presentation/ui/profile/options/payslips/payslips_details/widgets/widgets.dart:108`, `.../company_payroll/release_salary/create_pay_slip/widgets/widgets.dart:12` |
| `ManagePayslipsArgs` | `assigneeUserType: int?` | `presentation/ui/profile/options/company_payroll/manage_payslips/manage_payslips_args.dart:1` |
| `ReleaseSalaryArgs` | `guardId: String?`, `assigneeUserType: int?` | `presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart:17` |
| `BankBonusOvertimeArgs`, `ProcessPayrollArgs` | `id: String?`, `month: int?`, `year: int?`, `assigneeUserType: int?` | `.../manage_payslips/options/bank_bonus_overtime/widgets/widgets.dart:14`, `.../process_payroll/widgets/widgets.dart:18` |
| `MonthlySalaryArgs` | `month: int?`, `year: int?`, `assigneeUserType: int?` | `.../manage_payslips/options/review_all_employees/widgets/widgets.dart:385` |
| `LeaveSummaryArgs` | `startDate: String?`, `endDate: String?`, `assigneeUserType: int?` | `.../manage_payslips/options/leave_summary/leave_summary_view.dart:22` |
| `PayrollPenaltyListArgs` | `month: int`, `year: int`, `assigneeUserType: int?` (the route defaults to the current month and year) | `.../manage_payslips/options/payroll_penalty_list/payroll_penalty_list_view.dart:31` |
| `UpdateAttendanceSettingArgs` | `address: int?`, `type: String?` | `presentation/ui/settings/option/common_setting/widgets/widgets.dart:901` |
| `ChangeCredentialExtra` | `args: ChangeCredentialArgs` (`credentialType: int`, 1 mobile, 2 email), `oldCredToken: String` | `presentation/ui/profile/options/edit_profile/edit_profile_view.dart:1115` |
| `ChangeCredentialResult` (returned, not passed) | `credentialType: int`, `verifiedToken: String`, `newValue: String` | `presentation/ui/profile/options/edit_profile/change_credential/change_credential_screen.dart:23` |

### 4.4 Full route table

Columns:

- **Path**: the full path. Routes have no names.
- **Line**: line of the declaration in `routes.dart`. "via `helper()` @N" means the route comes from a helper function that is mounted at line N.
- **Screen widget** and **Widget file**: the class built by the route and the file that declares it, relative to `mobile/lib/src/presentation/`.
- **`state.extra`**: the argument object the builder reads. "—" means none. **Bold** means the builder casts without checking, so the route crashes when the argument is missing. "or" lists alternative accepted types.
- **Navigated to**: "yes" when some navigation call in the app can produce this path; "**no**" when no call does (details in 4.6).

#### 4.4.1 Routes outside the shell (startup, onboarding, sign-in, and the one root-level detail screen)

8 routes.

| # | Path | Line | Screen widget | Widget file | `state.extra` | Feature area | Navigated to |
|---|---|---|---|---|---|---|---|
| 1 | `/employee-task-details` | 185 | `EmployeeTaskDetailsView` | `ui/tasks_logs/tasks/employee_task_details_view.dart` | **EmployeeTaskDetailsArgs** | Tasks & logs (assignee) | yes |
| 2 | `/` | 192 | `SplashScreen` | `ui/splash/splash_screen.dart` | — | Startup | yes |
| 3 | `/intro` | 196 | `IntroView (has route redirect)` | `ui/intro_view/intro_view.dart` | — | Onboarding | yes |
| 4 | `/login` | 211 | `LoginScreen` | `ui/auth/login/login_screen.dart` | — | Auth | yes |
| 5 | `/login/google-auth-verify` | 215 | `GoogleAuthVerify` | `ui/auth/login/widgets/google_auth_verify.dart` | **Map{'emailMobile': EmailMobileInput, 'password': String}** | Auth | yes |
| 6 | `/login/forgot-password` | 224 | `ForgotPasswordScreen` | `ui/auth/forgot_password/forgot_password_screen.dart` | — | Auth | yes |
| 7 | `/login/forgot-password/verify-otp` | 228 | `OtpVerificationScreen` | `ui/auth/otp_verification/otp_verification_screen.dart` | AuthNavigationDataModel | Auth | yes |
| 8 | `/login/forgot-password/reset-password` | 246 | `ResetPasswordScreen` | `ui/auth/reset_password/reset_password_screen.dart` | AuthNavigationDataModel | Auth | yes |

#### 4.4.2 The shell

1 routes.

| # | Path | Line | Screen widget | Widget file | `state.extra` | Feature area | Navigated to |
|---|---|---|---|---|---|---|---|
| 9 | `/home` | 262 | `MainView` | `ui/main_view/main_view.dart` | — | Main shell | yes |

#### 4.4.3 Sub-tree `/home/notification-screen/**` (screens opened from the notification list or from a push tap)

75 routes.

| # | Path | Line | Screen widget | Widget file | `state.extra` | Feature area | Navigated to |
|---|---|---|---|---|---|---|---|
| 10 | `/home/notification-screen` | 267 | `NotificationListScreen` | `ui/notifications/notifications_screen.dart` | — | Notifications | yes |
| 11 | `/home/notification-screen/alert-details` | 272 | `AlertDetailsView` | `ui/sos/alert_history/alert_details/alert_details_view.dart` | String | SOS | yes |
| 12 | `/home/notification-screen/leave` | 284 | `LeaveView` | `ui/profile/options/leave/leave_view.dart` | — | Leave | yes |
| 13 | `/home/notification-screen/leave/apply-leave` | 288 | `ApplyLeaveScreen` | `ui/profile/options/leave/apply_leave/apply_leave_screen.dart` | LeaveResponseData | Leave | yes |
| 14 | `/home/notification-screen/leave/apply-leave/common-list` | 298 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 15 | `/home/notification-screen/leave/apply-leave/document-view` | 308 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 16 | `/home/notification-screen/leave/leave-balance` | 320 | `LeaveBalanceScreen` | `ui/profile/options/leave/security/leave_balances/leave_balance_screen.dart` | — | Leave | yes |
| 17 | `/home/notification-screen/leave/leave-balance/apply-leave` | 324 | `ApplyLeaveScreen` | `ui/profile/options/leave/apply_leave/apply_leave_screen.dart` | LeaveResponseData | Leave | yes |
| 18 | `/home/notification-screen/leave/leave-balance/apply-leave/common-list` | 334 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 19 | `/home/notification-screen/leave/leave-balance/apply-leave/document-view` | 344 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 20 | `/home/notification-screen/leave/leave-balance/leave-details` | 356 | `LeaveDetailsScreen` | `ui/profile/options/leave/leave_details/leave_details_screen.dart` | String | Leave | yes |
| 21 | `/home/notification-screen/leave/leave-balance/leave-details/document-view` | 366 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 22 | `/home/notification-screen/leave/leave-details` | 380 | `LeaveDetailsScreen` | `ui/profile/options/leave/leave_details/leave_details_screen.dart` | String | Leave | yes |
| 23 | `/home/notification-screen/leave/leave-details/document-view` | 390 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 24 | `/home/notification-screen/task-list` | 406 | `TaskListScreen` | `ui/profile/options/task/task_list_view.dart` | — | Tasks (management) | yes |
| 25 | `/home/notification-screen/task-list/task-details` | 410 | `TaskDetailsView` | `ui/profile/options/task/task_details/task_details_view.dart` | TaskDetailsArgs | Tasks (management) | yes |
| 26 | `/home/notification-screen/task-list/add-task` | 420 | `AddTaskView` | `ui/profile/options/task/add_task/add_task_view.dart` | TaskResponseData | Tasks (management) | yes |
| 27 | `/home/notification-screen/task-list/add-task/document-view` | 430 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 28 | `/home/notification-screen/task-list/add-task/common-list` | 440 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 29 | `/home/notification-screen/task-penalties` | 455 | `TaskPenaltyListScreen` | `ui/profile/options/penalties/task_penalty_list_view.dart` | — | Penalties | **no** |
| 30 | `/home/notification-screen/shift-list` | 460 | `ShiftScreen (ShiftArgument(isShowLeading: true))` | `ui/profile/options/shift/shift_screen.dart` | — | Shifts (own) | yes |
| 31 | `/home/notification-screen/shift-list/shift-details` | 465 | `ShiftDetailsView` | `ui/profile/options/shift/shift_details/shift_details_view.dart` | GuardShiftData | Shifts (own) | yes |
| 32 | `/home/notification-screen/assign-task-list` | 478 | `TasksView (TasksLogsArgument(isShowLeading: true))` | `ui/tasks_logs/tasks_logs_view.dart` | — | Tasks & logs (assignee) | yes |
| 33 | `/home/notification-screen/assign-task-list/notes-documents` | 483 | `AttachNotesDocumentsView` | `ui/tasks_logs/notes_documents/attach_notes_document_view.dart` | AttachDocumentArgs | Tasks & logs (assignee) | **no** |
| 34 | `/home/notification-screen/assign-task-list/notes-documents/document-view` | 493 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | **no** |
| 35 | `/home/notification-screen/ticket-list` | 509 | `SupportTicketEntryView` | `ui/settings/option/contact_support/ticket_list/ticket_list_view.dart` | — | Support tickets | yes |
| 36 | `/home/notification-screen/ticket-list/list` | 513 | `TicketListView` | `ui/settings/option/contact_support/ticket_list/ticket_list_view.dart` | SupportTicketListArgument or int (filterUserType) | Support tickets | yes |
| 37 | `/home/notification-screen/ticket-list/list/create-ticket` | 519 | `CreateTicketView` | `ui/settings/option/contact_support/create_ticket/create_ticket_view.dart` | — | Support tickets | yes |
| 38 | `/home/notification-screen/ticket-list/list/ticket-conversation` | 525 | `TicketConversationView` | `ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart` | TicketConversationArgument | Support tickets | yes |
| 39 | `/home/notification-screen/ticket-list/create-ticket` | 537 | `CreateTicketView` | `ui/settings/option/contact_support/create_ticket/create_ticket_view.dart` | — | Support tickets | yes |
| 40 | `/home/notification-screen/ticket-list/ticket-conversation` | 543 | `TicketConversationView` | `ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart` | TicketConversationArgument | Support tickets | yes |
| 41 | `/home/notification-screen/complaint` | 557 | `ComplaintListScreen` | `ui/profile/options/complaint/complaint_list_view.dart` | SiteData or ComplaintListArgument | Complaints | yes |
| 42 | `/home/notification-screen/complaint/list` | 570 | `ComplaintListScreen` | `ui/profile/options/complaint/complaint_list_view.dart` | ComplaintListArgument | Complaints | yes |
| 43 | `/home/notification-screen/complaint/add-complaint` | 576 | `AddComplaintView` | `ui/profile/options/complaint/add_complaint/add_complaint_view.dart` | ComplaintResponseData | Complaints | yes |
| 44 | `/home/notification-screen/complaint/add-complaint/document-view` | 586 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 45 | `/home/notification-screen/complaint/update-complaint` | 598 | `UpdateComplaintView` | `ui/profile/options/complaint/update_complaint/update_complaint_view.dart` | ComplaintResponseData | Complaints | yes |
| 46 | `/home/notification-screen/complaint/update-complaint/document-view` | 608 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 47 | `/home/notification-screen/complaint/complaint-details` | 620 | `ComplaintDetailsView` | `ui/profile/options/complaint/complaint_details/complaint_details_view.dart` | ComplaintResponseData | Complaints | yes |
| 48 | `/home/notification-screen/complaint/complaint-details/document-view` | 630 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 49 | `/home/notification-screen/complaint/complaint-details/update-complaint` | 640 | `UpdateComplaintView` | `ui/profile/options/complaint/update_complaint/update_complaint_view.dart` | ComplaintResponseData | Complaints | yes |
| 50 | `/home/notification-screen/complaint/complaint-details/update-complaint/document-view` | 650 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 51 | `/home/notification-screen/complaint/complaint-details/add-complaint` | 662 | `AddComplaintView` | `ui/profile/options/complaint/add_complaint/add_complaint_view.dart` | ComplaintResponseData | Complaints | yes |
| 52 | `/home/notification-screen/complaint/complaint-details/add-complaint/document-view` | 672 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 53 | `/home/notification-screen/complaint/document-view` | 686 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 54 | `/home/notification-screen/selfie-verification` | 700 | `SelfieVerificationView` | `ui/qr_attendance/selfie_verification_view.dart` | HomeBloc or SelfieVerificationRouteExtra | Check-in (QR / selfie) | yes |
| 55 | `/home/notification-screen/profile-update-request-details` | 703 | `ProfileUpdateRequestDetailsScreen` | `ui/settings/option/profile_update_requests/profile_update_request_details_screen.dart` | Map{'requestId': String?, 'bloc': ProfileUpdateRequestBloc?, 'item': ProfileUpdateRequestModel?} | Profile update requests | yes |
| 56 | `/home/notification-screen/account-delete-requests` | 724 | `AccountDeleteRequestListScreen` | `ui/profile/options/account_delete_request/account_delete_request_list_view.dart` | AccountDeleteRequestListArgs | Account delete requests | yes |
| 57 | `/home/notification-screen/peer-verifications` | 734 | `PeerVerificationListScreen` | `ui/profile/options/peer_verification/peer_verification_list_view.dart` | — | Peer verification | yes |
| 58 | `/home/notification-screen/incident-reports` | 737 | `IncidentReportListScreen` | `ui/profile/options/incident_report/incident_report_list_view.dart` | SiteData | Incident reports | yes |
| 59 | `/home/notification-screen/incident-reports/incident-report-details` | 747 | `IncidentReportDetailsView` | `ui/profile/options/incident_report/incident_report_details_view.dart` | IncidentReportDetailsRouteArgs or IncidentReportResponseData | Incident reports | yes |
| 60 | `/home/notification-screen/incident-reports/incident-report-details/document-view` | 765 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 61 | `/home/notification-screen/incident-reports/document-view` | 777 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 62 | `/home/notification-screen/edit-profile` | 791 | `EditProfileView` | `ui/profile/options/edit_profile/edit_profile_view.dart` | — | Own profile | yes |
| 63 | `/home/notification-screen/guard-details` | 794 | `GuardDetailsView` | `ui/profile/options/add_guard/guard_details_view.dart` | GuardResponseData | Employees | yes |
| 64 | `/home/notification-screen/guard-details/document-view` | 804 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 65 | `/home/notification-screen/guard-details/payroll-guard-detail` | 814 | `PayrollGuardDetailsView` | `ui/profile/options/company_payroll/guard_details/payroll_guard_details_view.dart` | String | Payroll (company) | yes |
| 66 | `/home/notification-screen/policy` | 828 | `CompanyPolicyView` | `ui/profile/options/policy/company/company_policy_view.dart` | — | Policy | yes |
| 67 | `/home/notification-screen/policy/add-update-policy` | 832 | `AddPolicyView` | `ui/profile/options/policy/company/add_policy/add_policy_view.dart` | PolicyResponse | Policy | yes |
| 68 | `/home/notification-screen/my-policy` | 846 | `MyPolicyView` | `ui/profile/options/policy/assigned_policy/assigned_policy_view.dart` | — | Policy | yes |
| 69 | `/home/notification-screen/news` | 849 | `CompanyNewsView` | `ui/settings/option/news/news_list_view.dart` | — | News | **no** |
| 70 | `/home/notification-screen/news/add-news` | 853 | `AddNewsView` | `ui/settings/option/news/add/add_news_view.dart` | NewsData | News | **no** |
| 71 | `/home/notification-screen/my-news` | 867 | `MyNewsView` | `ui/settings/option/news/news_list_view.dart` | — | News | **no** |
| 72 | `/home/notification-screen/announcements` | 870 | `CompanyAnnouncementView` | `ui/settings/option/announcement/announcement_list_view.dart` | — | Announcements | **no** |
| 73 | `/home/notification-screen/announcements/add-announcement` | 874 | `AddAnnouncementView` | `ui/settings/option/announcement/add/add_announcement_view.dart` | NewsData | Announcements | **no** |
| 74 | `/home/notification-screen/my-announcements` | 888 | `MyAnnouncementView` | `ui/settings/option/announcement/announcement_list_view.dart` | — | Announcements | **no** |
| 75 | `/home/notification-screen/attendance-hub` | 891 | `CompanyAttendanceHubScreen` | `ui/profile/options/attendance/company/company_attendance_hub_view.dart` | — | Attendance | yes |
| 76 | `/home/notification-screen/attendance-approval` | 892 | `AttendanceApprovalListScreen` | `ui/profile/options/attendance_approval/attendance_approval_list_view.dart` | — | Attendance approval | yes |
| 77 | `/home/notification-screen/manual-entry` | 896 | `ManualEntryListScreen` | `ui/profile/options/manual_entry/manual_entry_list_view.dart` | — | Manual entry | yes |
| 78 | `/home/notification-screen/missed-selfie-actions` | 897 | `MissedSelfieActionsScreen` | `ui/profile/options/missed_selfie_actions/missed_selfie_actions_view.dart` | — | Missed selfie actions | yes |
| 79 | `/home/notification-screen/missed-selfie-actions/details` | 901 | `MissedSelfieActionDetailScreen` | `ui/profile/options/missed_selfie_actions/missed_selfie_action_detail_view.dart` | MissedSelfieActionDetailArgs | Missed selfie actions | yes |
| 80 | `/home/notification-screen/company-penalties` | 913 | `CompanyAttendanceHubScreen` | `ui/profile/options/attendance/company/company_attendance_hub_view.dart` | — | Attendance | **no** |
| 81 | `/home/notification-screen/delivery` | 3535 via `buildDeliveryRoute()` @914 | `DeliveryListScreen` | `ui/profile/options/delivery/delivery_list_view.dart` | — | Delivery | yes |
| 82 | `/home/notification-screen/delivery/types` | 3539 via `buildDeliveryRoute()` @914 | `DeliveryTypeListView` | `ui/profile/options/delivery/types/delivery_type_list_view.dart` | — | Delivery | **no** |
| 83 | `/home/notification-screen/delivery/delivery-details` | 3540 via `buildDeliveryRoute()` @914 | `DeliveryDetailsView` | `ui/profile/options/delivery/delivery_details_view.dart` | DeliveryRecord or String | Delivery | yes |
| 84 | `/home/notification-screen/delivery/delivery-details/document-view` | 3548 via `buildDeliveryRoute()` @914 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |

#### 4.4.4 Children of `/home` declared before `profile` (opened from the Home tab and its dashboard cards)

84 routes.

| # | Path | Line | Screen widget | Widget file | `state.extra` | Feature area | Navigated to |
|---|---|---|---|---|---|---|---|
| 85 | `/home/shift-details` | 919 | `ShiftDetailsView` | `ui/profile/options/shift/shift_details/shift_details_view.dart` | GuardShiftData | Shifts (own) | yes |
| 86 | `/home/sos-screen` | 931 | `SosScreen` | `ui/sos/sos_screen.dart` | — | SOS | yes |
| 87 | `/home/sos-screen/alert-history` | 936 | `AlertHistoryView` | `ui/sos/alert_history/alert_history_view.dart` | — | SOS | yes |
| 88 | `/home/sos-screen/alert-history/alert-details` | 940 | `AlertDetailsView` | `ui/sos/alert_history/alert_details/alert_details_view.dart` | String | SOS | yes |
| 89 | `/home/alert-history` | 956 | `AlertHistoryView` | `ui/sos/alert_history/alert_history_view.dart` | — | SOS | **no** |
| 90 | `/home/alert-history/alert-details` | 960 | `AlertDetailsView` | `ui/sos/alert_history/alert_details/alert_details_view.dart` | String | SOS | **no** |
| 91 | `/home/alert-details` | 974 | `AlertDetailsView` | `ui/sos/alert_history/alert_details/alert_details_view.dart` | String | SOS | yes |
| 92 | `/home/qr-scan` | 986 | `QrScanView` | `ui/qr_attendance/qr_scan_view.dart` | **HomeBloc** | Check-in (QR / selfie) | yes |
| 93 | `/home/selfie-verification` | 993 | `SelfieVerificationView` | `ui/qr_attendance/selfie_verification_view.dart` | HomeBloc or SelfieVerificationRouteExtra | Check-in (QR / selfie) | yes |
| 94 | `/home/leave` | 996 | `LeaveView` | `ui/profile/options/leave/leave_view.dart` | — | Leave | yes |
| 95 | `/home/leave/apply-leave` | 1000 | `ApplyLeaveScreen` | `ui/profile/options/leave/apply_leave/apply_leave_screen.dart` | LeaveResponseData | Leave | yes |
| 96 | `/home/leave/apply-leave/common-list` | 1010 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 97 | `/home/leave/apply-leave/document-view` | 1020 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 98 | `/home/leave/leave-balance` | 1032 | `LeaveBalanceScreen` | `ui/profile/options/leave/security/leave_balances/leave_balance_screen.dart` | — | Leave | yes |
| 99 | `/home/leave/leave-balance/apply-leave` | 1036 | `ApplyLeaveScreen` | `ui/profile/options/leave/apply_leave/apply_leave_screen.dart` | LeaveResponseData | Leave | yes |
| 100 | `/home/leave/leave-balance/apply-leave/common-list` | 1046 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 101 | `/home/leave/leave-balance/apply-leave/document-view` | 1056 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 102 | `/home/leave/leave-balance/leave-details` | 1068 | `LeaveDetailsScreen` | `ui/profile/options/leave/leave_details/leave_details_screen.dart` | String | Leave | yes |
| 103 | `/home/leave/leave-balance/leave-details/document-view` | 1078 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 104 | `/home/leave/leave-details` | 1092 | `LeaveDetailsScreen` | `ui/profile/options/leave/leave_details/leave_details_screen.dart` | String | Leave | yes |
| 105 | `/home/leave/leave-details/document-view` | 1102 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 106 | `/home/delivery` | 3535 via `buildDeliveryRoute()` @1117 | `DeliveryListScreen` | `ui/profile/options/delivery/delivery_list_view.dart` | — | Delivery | yes |
| 107 | `/home/delivery/types` | 3539 via `buildDeliveryRoute()` @1117 | `DeliveryTypeListView` | `ui/profile/options/delivery/types/delivery_type_list_view.dart` | — | Delivery | yes |
| 108 | `/home/delivery/delivery-details` | 3540 via `buildDeliveryRoute()` @1117 | `DeliveryDetailsView` | `ui/profile/options/delivery/delivery_details_view.dart` | DeliveryRecord or String | Delivery | yes |
| 109 | `/home/delivery/delivery-details/document-view` | 3548 via `buildDeliveryRoute()` @1117 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 110 | `/home/incident-reports` | 3473 via `buildIncidentReportsRoute()` @1118 | `IncidentReportListScreen` | `ui/profile/options/incident_report/incident_report_list_view.dart` | SiteData | Incident reports | yes |
| 111 | `/home/incident-reports/incident-report-details` | 3483 via `buildIncidentReportsRoute()` @1118 | `IncidentReportDetailsView` | `ui/profile/options/incident_report/incident_report_details_view.dart` | IncidentReportDetailsRouteArgs or IncidentReportResponseData | Incident reports | yes |
| 112 | `/home/incident-reports/incident-report-details/document-view` | 3498 via `buildIncidentReportsRoute()` @1118 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 113 | `/home/incident-reports/document-view` | 3507 via `buildIncidentReportsRoute()` @1118 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 114 | `/home/assets` | 3519 via `buildAssetsRoute()` @1119 | `AssetListScreen` | `ui/profile/options/assets/asset_list/asset_list_view.dart` | — | Assets | yes |
| 115 | `/home/assets/asset-details` | 3523 via `buildAssetsRoute()` @1119 | `AssetDetailsView` | `ui/profile/options/assets/asset_list/asset_details_view.dart` | AssetModel | Assets | yes |
| 116 | `/home/visitor-log` | 1122 | `VisitorLogView` | `ui/profile/options/visitor/visitor_log_view.dart` | SiteData | Visitors | yes |
| 117 | `/home/visitor-log/visitor-qr-scan` | 1129 | `QrScanView (purpose: QrScanPurpose.visitor)` | `ui/qr_attendance/qr_scan_view.dart` | — | Check-in (QR / selfie) | yes |
| 118 | `/home/visitor-log/visitor-entry` | 1133 | `VisitorEntryScreen` | `ui/profile/options/visitor/security/visitor_entry/visitor_entry_view.dart` | AddVisitorArgs | Visitors | yes |
| 119 | `/home/visitor-log/visitor-entry/document-view` | 1143 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 120 | `/home/visitor-log/visitor-entry/common-list` | 1153 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 121 | `/home/visitor-log/visitor-detail` | 1165 | `VisitorDetailView` | `ui/profile/options/visitor/security/visitor_detail/visitor_detail_view.dart` | **VisitorData** | Visitors | yes |
| 122 | `/home/visitor-log/visitor-detail/document-view` | 1172 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 123 | `/home/visitor-log/visitor-detail/visitor-entry` | 1182 | `VisitorEntryScreen` | `ui/profile/options/visitor/security/visitor_entry/visitor_entry_view.dart` | AddVisitorArgs | Visitors | yes |
| 124 | `/home/visitor-log/visitor-detail/visitor-entry/document-view` | 1192 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 125 | `/home/visitor-log/visitor-detail/visitor-entry/common-list` | 1202 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 126 | `/home/employee-availability` | 1220 | `EmployeeAvailabilityView` | `ui/employee_availability/employee_availability_view.dart` | — | Scheduling: availability | yes |
| 127 | `/home/guard-list` | 1223 | `GuardListScreen` | `ui/profile/options/add_guard/guard_list_view.dart` | SiteData | Employees | yes |
| 128 | `/home/guard-list/2fa-status` | 1230 | `GoogleAuthView` | `ui/settings/option/google_auth/google_auth_view.dart` | — | Two-factor authentication | yes |
| 129 | `/home/guard-list/guard-entry` | 1231 | `GuardEntryScreen` | `ui/profile/options/add_guard/guard_entry/guard_entry_view.dart` | GuardResponseData | Employees | yes |
| 130 | `/home/guard-list/guard-entry/document-view` | 1241 | `DocumentView (isPdfFromStorage: true)` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 131 | `/home/guard-list/guard-entry/location-view` | 1251 | `LocationView` | `logic/location_provider/location_provider_view.dart` | — | Shared: map picker | **no** |
| 132 | `/home/guard-list/guard-entry/common-list` | 1252 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 133 | `/home/guard-list/guard-entry/week-off-selection` | 1262 | `MultiDateSelectionView` | `ui/profile/options/add_guard/guard_entry/widgets/multi_date_selection_view.dart` | List<DateTime> | Employees | **no** |
| 134 | `/home/guard-list/change-password` | 1274 | `GuardChangePasswordView` | `ui/profile/options/add_guard/guard_change_password_view.dart` | **Map{'userId': String, 'userName': String}** | Employees | yes |
| 135 | `/home/guard-list/guard-details` | 1286 | `GuardDetailsView` | `ui/profile/options/add_guard/guard_details_view.dart` | GuardResponseData | Employees | yes |
| 136 | `/home/guard-list/guard-details/document-view` | 1296 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 137 | `/home/guard-list/guard-details/payroll-guard-detail` | 1306 | `PayrollGuardDetailsView` | `ui/profile/options/company_payroll/guard_details/payroll_guard_details_view.dart` | String | Payroll (company) | yes |
| 138 | `/home/create-site-list` | 1322 | `CreateSiteListView` | `ui/profile/options/create_site_list/create_site_list_view.dart` | — | Sites | yes |
| 139 | `/home/create-site-list/2fa-status` | 1326 | `GoogleAuthView` | `ui/settings/option/google_auth/google_auth_view.dart` | — | Two-factor authentication | yes |
| 140 | `/home/create-site-list/add-site` | 1327 | `AddSiteView` | `ui/profile/options/create_site_list/add_site/add_site_view.dart` | AddSiteArgs | Sites | yes |
| 141 | `/home/create-site-list/add-site/common-list` | 1360 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 142 | `/home/create-site-list/add-site/location-view` | 1370 | `LocationView` | `logic/location_provider/location_provider_view.dart` | — | Shared: map picker | yes |
| 143 | `/home/create-site-list/change-password` | 1373 | `GuardChangePasswordView` | `ui/profile/options/add_guard/guard_change_password_view.dart` | **Map{'userId': String, 'userName': String}** | Employees | yes |
| 144 | `/home/create-site-list/site-detail` | 1385 | `SiteDetailView` | `ui/site_detail/site_detail_view.dart` | **SiteData** | Sites | yes |
| 145 | `/home/site-supervisor-list` | 1395 | `SiteSupervisorListScreen` | `ui/profile/options/site_supervisor/site_supervisor_list_view.dart` | — | Site supervisors | yes |
| 146 | `/home/site-supervisor-list/2fa-status` | 1399 | `GoogleAuthView` | `ui/settings/option/google_auth/google_auth_view.dart` | — | Two-factor authentication | yes |
| 147 | `/home/site-supervisor-list/add` | 1400 | `SiteSupervisorFormScreen` | `ui/profile/options/site_supervisor/site_supervisor_form_view.dart` | String | Site supervisors | yes |
| 148 | `/home/site-supervisor-list/add/document-view` | 1407 | `DocumentView (isPdfFromStorage: true)` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 149 | `/home/site-supervisor-list/add/common-list` | 1414 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 150 | `/home/site-supervisor-list/details` | 1423 | `SiteSupervisorDetailsScreen` | `ui/profile/options/site_supervisor/site_supervisor_details_view.dart` | String | Site supervisors | yes |
| 151 | `/home/site-supervisor-list/details/document-view` | 1430 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 152 | `/home/site-supervisor-list/change-password` | 1439 | `GuardChangePasswordView` | `ui/profile/options/add_guard/guard_change_password_view.dart` | **Map{'userId': String, 'userName': String}** | Employees | yes |
| 153 | `/home/shifting-list` | 1453 | `ShiftingListView` | `ui/profile/options/shifting_list/shifting_list_view.dart` | SiteData | Shifting | yes |
| 154 | `/home/shifting-list/create-shifting` | 1460 | `CreateShiftingScreen` | `ui/profile/options/shifting_list/create_shifting/create_shifting_screen.dart` | CreateShiftingArgs | Shifting | yes |
| 155 | `/home/instruction` | 1474 | `InstructionView` | `ui/profile/options/instruction/instruction_view.dart` | — | Instructions | yes |
| 156 | `/home/instruction/instruction-entry` | 1478 | `AddInstructionView` | `ui/profile/options/instruction/company/add_instruction/add_instruction_view.dart` | AddInstructionArgs | Instructions | yes |
| 157 | `/home/schedule-list` | 1492 | `ScheduleListScreen` | `ui/profile/options/assign_guard/schedule_list_view.dart` | SiteData | Scheduling | yes |
| 158 | `/home/schedule-list/assign-guard` | 1499 | `AssignGuardView` | `ui/profile/options/assign_guard/add_schedule/assign_guard_view.dart` | ScheduleResponseData | Scheduling | yes |
| 159 | `/home/schedule-list/assign-guard/common-list` | 1509 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 160 | `/home/schedule-list/change-period` | 1521 | `ChangeSchedulePeriodView` | `ui/profile/options/assign_guard/change_period/change_schedule_period_view.dart` | ChangeSchedulePeriodArgs | Scheduling | **no** |
| 161 | `/home/schedule-list/change-period/common-list` | 1530 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 162 | `/home/task-list` | 1546 | `TaskListScreen` | `ui/profile/options/task/task_list_view.dart` | SiteData | Tasks (management) | yes |
| 163 | `/home/task-list/task-details` | 1553 | `TaskDetailsView` | `ui/profile/options/task/task_details/task_details_view.dart` | TaskDetailsArgs | Tasks (management) | yes |
| 164 | `/home/task-list/add-task` | 1563 | `AddTaskView` | `ui/profile/options/task/add_task/add_task_view.dart` | TaskResponseData | Tasks (management) | yes |
| 165 | `/home/task-list/add-task/document-view` | 1573 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 166 | `/home/task-list/add-task/common-list` | 1583 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 167 | `/home/task-penalties` | 1598 | `TaskPenaltyListScreen` | `ui/profile/options/penalties/task_penalty_list_view.dart` | — | Penalties | yes |
| 168 | `/home/attendance-hub` | 1604 | `CompanyAttendanceHubScreen` | `ui/profile/options/attendance/company/company_attendance_hub_view.dart` | — | Attendance | yes |

#### 4.4.5 Sub-tree `/home/profile/**` (screens opened from the profile menu)

151 routes.

| # | Path | Line | Screen widget | Widget file | `state.extra` | Feature area | Navigated to |
|---|---|---|---|---|---|---|---|
| 169 | `/home/profile` | 1607 | `ProfileView` | `ui/profile/profile_view.dart` | — | Profile menu | yes |
| 170 | `/home/profile/profile-update-requests` | 1611 | `ProfileUpdateRequestsScreen` | `ui/settings/option/profile_update_requests/profile_update_requests_screen.dart` | — | Profile update requests | yes |
| 171 | `/home/profile/profile-update-requests/profile-update-request-details` | 1615 | `ProfileUpdateRequestDetailsScreen` | `ui/settings/option/profile_update_requests/profile_update_request_details_screen.dart` | Map{'bloc': ProfileUpdateRequestBloc?, 'item': ProfileUpdateRequestModel?} | Profile update requests | yes |
| 172 | `/home/profile/account-delete-requests` | 1634 | `AccountDeleteRequestListScreen` | `ui/profile/options/account_delete_request/account_delete_request_list_view.dart` | AccountDeleteRequestListArgs | Account delete requests | yes |
| 173 | `/home/profile/missed-selfie-actions` | 1644 | `MissedSelfieActionsScreen` | `ui/profile/options/missed_selfie_actions/missed_selfie_actions_view.dart` | — | Missed selfie actions | yes |
| 174 | `/home/profile/missed-selfie-actions/details` | 1648 | `MissedSelfieActionDetailScreen` | `ui/profile/options/missed_selfie_actions/missed_selfie_action_detail_view.dart` | MissedSelfieActionDetailArgs | Missed selfie actions | yes |
| 175 | `/home/profile/attendance-approval` | 1660 | `AttendanceApprovalListScreen` | `ui/profile/options/attendance_approval/attendance_approval_list_view.dart` | — | Attendance approval | yes |
| 176 | `/home/profile/manual-entry` | 1664 | `ManualEntryListScreen` | `ui/profile/options/manual_entry/manual_entry_list_view.dart` | Map{'initialSearch': String?, 'status': int?, 'fromDate': String?, 'toDate': String?} | Manual entry | yes |
| 177 | `/home/profile/company-penalties` | 1679 | `CompanyAttendanceHubScreen` | `ui/profile/options/attendance/company/company_attendance_hub_view.dart` | — | Attendance | **no** |
| 178 | `/home/profile/attendance-hub` | 1680 | `CompanyAttendanceHubScreen` | `ui/profile/options/attendance/company/company_attendance_hub_view.dart` | — | Attendance | yes |
| 179 | `/home/profile/penalty-options` | 1681 | `PenaltyOptionListView` | `ui/profile/options/penalties/penalty_options/penalty_option_list_view.dart` | — | Penalties | yes |
| 180 | `/home/profile/penalty-options/add` | 1685 | `AddPenaltyOptionView` | `ui/profile/options/penalties/penalty_options/add_penalty_option_view.dart` | PenaltyOptionModel or Map{'option': PenaltyOptionModel?, 'readOnly': bool?} | Penalties | yes |
| 181 | `/home/profile/assets` | 1705 | `AssetListScreen` | `ui/profile/options/assets/asset_list/asset_list_view.dart` | — | Assets | yes |
| 182 | `/home/profile/assets/asset-details` | 1709 | `AssetDetailsView` | `ui/profile/options/assets/asset_list/asset_details_view.dart` | AssetModel | Assets | yes |
| 183 | `/home/profile/asset-categories` | 1718 | `AssetCategoryListView` | `ui/profile/options/assets/asset_category/asset_category_list_view.dart` | — | Assets | yes |
| 184 | `/home/profile/delivery` | 3535 via `buildDeliveryRoute()` @1719 | `DeliveryListScreen` | `ui/profile/options/delivery/delivery_list_view.dart` | — | Delivery | yes |
| 185 | `/home/profile/delivery/types` | 3539 via `buildDeliveryRoute()` @1719 | `DeliveryTypeListView` | `ui/profile/options/delivery/types/delivery_type_list_view.dart` | — | Delivery | yes |
| 186 | `/home/profile/delivery/delivery-details` | 3540 via `buildDeliveryRoute()` @1719 | `DeliveryDetailsView` | `ui/profile/options/delivery/delivery_details_view.dart` | DeliveryRecord or String | Delivery | yes |
| 187 | `/home/profile/delivery/delivery-details/document-view` | 3548 via `buildDeliveryRoute()` @1719 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 188 | `/home/profile/edit-profile` | 1722 | `EditProfileView` | `ui/profile/options/edit_profile/edit_profile_view.dart` | — | Own profile | yes |
| 189 | `/home/profile/edit-profile/common-list` | 1726 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 190 | `/home/profile/edit-profile/add-mobile-email` | 1736 | `AddMobileEmailView` | `ui/profile/options/edit_profile/add_mobile_email/add_mobile_email_view.dart` | — | Own profile | **no** |
| 191 | `/home/profile/edit-profile/add-mobile-email/verify-otp` | 1740 | `OtpVerificationScreen` | `ui/auth/otp_verification/otp_verification_screen.dart` | AuthNavigationDataModel | Auth | **no** |
| 192 | `/home/profile/edit-profile/change-credential` | 1761 | `ChangeCredentialScreen` | `ui/profile/options/edit_profile/change_credential/change_credential_screen.dart` | ChangeCredentialExtra | Own profile | yes |
| 193 | `/home/profile/my-attendance` | 1776 | `AttendanceView (personalAttendance: true)` | `ui/profile/options/attendance/attendance_view.dart` | — | Attendance | yes |
| 194 | `/home/profile/attendance` | 1782 | `AttendanceView` | `ui/profile/options/attendance/attendance_view.dart` | SiteData | Attendance | yes |
| 195 | `/home/profile/attendance/location-provider` | 1789 | `LocationProviderView` | `ui/common/location_provider/location_provider_view.dart` | LocationArgs | Shared: map viewer | **no** |
| 196 | `/home/profile/attendance/create-manual-attendance` | 1801 | `AddManualAttendanceView` | `ui/profile/options/attendance/company/add_manual_attendance/add_manual_attendance_view.dart` | ViewAttendanceInfoArgs | Attendance | **no** |
| 197 | `/home/profile/attendance/create-manual-attendance/common-list` | 1811 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | **no** |
| 198 | `/home/profile/attendance/view-attendance-info` | 1825 | `ViewAttendanceInfoScreen` | `ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart` | ViewAttendanceInfoArgs | Attendance | yes |
| 199 | `/home/profile/attendance/view-attendance-info/create-manual-attendance` | 1836 | `AddManualAttendanceView` | `ui/profile/options/attendance/company/add_manual_attendance/add_manual_attendance_view.dart` | ViewAttendanceInfoArgs | Attendance | yes |
| 200 | `/home/profile/attendance/view-attendance-info/create-manual-attendance/common-list` | 1846 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 201 | `/home/profile/leave` | 1864 | `LeaveView` | `ui/profile/options/leave/leave_view.dart` | SiteData | Leave | yes |
| 202 | `/home/profile/leave/apply-leave` | 1871 | `ApplyLeaveScreen` | `ui/profile/options/leave/apply_leave/apply_leave_screen.dart` | LeaveResponseData | Leave | yes |
| 203 | `/home/profile/leave/apply-leave/common-list` | 1881 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 204 | `/home/profile/leave/apply-leave/document-view` | 1891 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 205 | `/home/profile/leave/leave-balance` | 1903 | `LeaveBalanceScreen` | `ui/profile/options/leave/security/leave_balances/leave_balance_screen.dart` | — | Leave | yes |
| 206 | `/home/profile/leave/leave-balance/apply-leave` | 1907 | `ApplyLeaveScreen` | `ui/profile/options/leave/apply_leave/apply_leave_screen.dart` | LeaveResponseData | Leave | yes |
| 207 | `/home/profile/leave/leave-balance/apply-leave/common-list` | 1917 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 208 | `/home/profile/leave/leave-balance/apply-leave/document-view` | 1927 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 209 | `/home/profile/leave/leave-balance/leave-details` | 1939 | `LeaveDetailsScreen` | `ui/profile/options/leave/leave_details/leave_details_screen.dart` | String | Leave | yes |
| 210 | `/home/profile/leave/leave-balance/leave-details/document-view` | 1949 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 211 | `/home/profile/leave/leave-details` | 1963 | `LeaveDetailsScreen` | `ui/profile/options/leave/leave_details/leave_details_screen.dart` | String | Leave | yes |
| 212 | `/home/profile/leave/leave-details/document-view` | 1973 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 213 | `/home/profile/visitor-log` | 1989 | `VisitorLogView` | `ui/profile/options/visitor/visitor_log_view.dart` | — | Visitors | yes |
| 214 | `/home/profile/visitor-log/visitor-qr-scan` | 1993 | `QrScanView (purpose: QrScanPurpose.visitor)` | `ui/qr_attendance/qr_scan_view.dart` | — | Check-in (QR / selfie) | yes |
| 215 | `/home/profile/visitor-log/visitor-entry` | 1997 | `VisitorEntryScreen` | `ui/profile/options/visitor/security/visitor_entry/visitor_entry_view.dart` | AddVisitorArgs | Visitors | yes |
| 216 | `/home/profile/visitor-log/visitor-entry/document-view` | 2007 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 217 | `/home/profile/visitor-log/visitor-entry/common-list` | 2017 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 218 | `/home/profile/visitor-log/visitor-detail` | 2029 | `VisitorDetailView` | `ui/profile/options/visitor/security/visitor_detail/visitor_detail_view.dart` | **VisitorData** | Visitors | yes |
| 219 | `/home/profile/visitor-log/visitor-detail/document-view` | 2036 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 220 | `/home/profile/visitor-log/visitor-detail/visitor-entry` | 2046 | `VisitorEntryScreen` | `ui/profile/options/visitor/security/visitor_entry/visitor_entry_view.dart` | AddVisitorArgs | Visitors | yes |
| 221 | `/home/profile/visitor-log/visitor-detail/visitor-entry/document-view` | 2056 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 222 | `/home/profile/visitor-log/visitor-detail/visitor-entry/common-list` | 2066 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 223 | `/home/profile/sos-screen` | 2084 | `SosScreen` | `ui/sos/sos_screen.dart` | — | SOS | yes |
| 224 | `/home/profile/sos-screen/alert-history` | 2089 | `AlertHistoryView` | `ui/sos/alert_history/alert_history_view.dart` | — | SOS | yes |
| 225 | `/home/profile/sos-screen/alert-history/alert-details` | 2093 | `AlertDetailsView` | `ui/sos/alert_history/alert_details/alert_details_view.dart` | String | SOS | yes |
| 226 | `/home/profile/alert-history` | 2109 | `AlertHistoryView` | `ui/sos/alert_history/alert_history_view.dart` | — | SOS | yes |
| 227 | `/home/profile/alert-history/alert-details` | 2113 | `AlertDetailsView` | `ui/sos/alert_history/alert_details/alert_details_view.dart` | String | SOS | yes |
| 228 | `/home/profile/instruction` | 2127 | `InstructionView` | `ui/profile/options/instruction/instruction_view.dart` | — | Instructions | yes |
| 229 | `/home/profile/instruction/instruction-entry` | 2131 | `AddInstructionView` | `ui/profile/options/instruction/company/add_instruction/add_instruction_view.dart` | AddInstructionArgs | Instructions | yes |
| 230 | `/home/profile/payslips` | 2145 | `PayrollScreen` | `ui/profile/options/payslips/payslips_view.dart` | — | Payslips (own) | yes |
| 231 | `/home/profile/payslips/payroll-history` | 2149 | `PayrollHistoryView` | `ui/profile/options/payslips/payroll_history/payroll_history_view.dart` | — | Payslips (own) | **no** |
| 232 | `/home/profile/payslips/payroll-details` | 2154 | `PayslipsDetailsView` | `ui/profile/options/payslips/payslips_details/payslips_details_view.dart` | PaySlipsDetailsArgs | Payslips (own) | yes |
| 233 | `/home/profile/company-payroll` | 2168 | `PayrollListScreen` | `ui/profile/options/company_payroll/payroll_list_view.dart` | — | Payroll (company) | yes |
| 234 | `/home/profile/company-payroll/manage-payslips` | 2172 | `ManagePayslipsView` | `ui/profile/options/company_payroll/manage_payslips/manage_payslips_view.dart` | ManagePayslipsArgs | Payroll (company) | yes |
| 235 | `/home/profile/company-payroll/manage-payslips/leave-summary` | 2180 | `LeaveSummaryView` | `ui/profile/options/company_payroll/manage_payslips/options/leave_summary/leave_summary_view.dart` | LeaveSummaryArgs | Payroll (company) | yes |
| 236 | `/home/profile/company-payroll/manage-payslips/review-all-employees` | 2190 | `ReviewAllEmployeesView` | `ui/profile/options/company_payroll/manage_payslips/options/review_all_employees/review_all_employees_view.dart` | MonthlySalaryArgs | Payroll (company) | yes |
| 237 | `/home/profile/company-payroll/manage-payslips/bank-bonus-overtime` | 2200 | `BankBonusOvertimeListScreen` | `ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/bank_bonus_overtime_view.dart` | BankBonusOvertimeArgs | Payroll (company) | yes |
| 238 | `/home/profile/company-payroll/manage-payslips/payroll-penalty-list` | 2210 | `PayrollPenaltyListScreen` | `ui/profile/options/company_payroll/manage_payslips/options/payroll_penalty_list/payroll_penalty_list_view.dart` | PayrollPenaltyListArgs | Payroll (company) | yes |
| 239 | `/home/profile/company-payroll/manage-payslips/process-payroll` | 2221 | `ProcessPayrollScreen` | `ui/profile/options/company_payroll/manage_payslips/options/process_payroll/process_payroll_view.dart` | ProcessPayrollArgs | Payroll (company) | yes |
| 240 | `/home/profile/company-payroll/add-payroll` | 2233 | `AddPayrollView` | `ui/profile/options/company_payroll/add_payroll/add_payroll_view.dart` | PayrollResponseData | Payroll (company) | yes |
| 241 | `/home/profile/company-payroll/add-payroll/common-list` | 2243 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 242 | `/home/profile/company-payroll/payroll-guard-detail` | 2255 | `PayrollGuardDetailsView` | `ui/profile/options/company_payroll/guard_details/payroll_guard_details_view.dart` | String | Payroll (company) | yes |
| 243 | `/home/profile/company-payroll/release-salary` | 2265 | `ReleaseSalaryView` | `ui/profile/options/company_payroll/release_salary/release_salary_view.dart` | ReleaseSalaryArgs | Payroll (company) | yes |
| 244 | `/home/profile/company-payroll/release-salary/create-pay-slip` | 2275 | `CreatePaySlipView` | `ui/profile/options/company_payroll/release_salary/create_pay_slip/create_pay_slip_view.dart` | CreatePaySlipArgs | Payroll (company) | **no** |
| 245 | `/home/profile/mark-or-note` | 2291 | `MarkOrNoteView` | `ui/profile/options/mark_or_note/mark_or_note_view.dart` | — | Notes (legacy mark-or-note) | **no** |
| 246 | `/home/profile/mark-or-note/add-mark-or-note` | 2295 | `AddMarkOrNoteView` | `ui/profile/options/mark_or_note/add_mark_or_note/add_mark_or_note_view.dart` | AddMarkOrNoteArgs | Notes (legacy mark-or-note) | **no** |
| 247 | `/home/profile/shift` | 2317 | `ShiftScreen (ShiftArgument(isShowLeading: false))` | `ui/profile/options/shift/shift_screen.dart` | — | Shifts (own) | yes |
| 248 | `/home/profile/shift/shift-details` | 2321 | `ShiftDetailsView` | `ui/profile/options/shift/shift_details/shift_details_view.dart` | GuardShiftData | Shifts (own) | yes |
| 249 | `/home/profile/shifting-list` | 2335 | `ShiftingListView` | `ui/profile/options/shifting_list/shifting_list_view.dart` | — | Shifting | yes |
| 250 | `/home/profile/shifting-list/create-shifting` | 2339 | `CreateShiftingScreen` | `ui/profile/options/shifting_list/create_shifting/create_shifting_screen.dart` | CreateShiftingArgs | Shifting | yes |
| 251 | `/home/profile/schedule-list` | 2353 | `ScheduleListScreen` | `ui/profile/options/assign_guard/schedule_list_view.dart` | — | Scheduling | yes |
| 252 | `/home/profile/schedule-list/assign-guard` | 2357 | `AssignGuardView` | `ui/profile/options/assign_guard/add_schedule/assign_guard_view.dart` | ScheduleResponseData | Scheduling | yes |
| 253 | `/home/profile/schedule-list/assign-guard/common-list` | 2367 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 254 | `/home/profile/schedule-list/change-period` | 2379 | `ChangeSchedulePeriodView` | `ui/profile/options/assign_guard/change_period/change_schedule_period_view.dart` | ChangeSchedulePeriodArgs | Scheduling | **no** |
| 255 | `/home/profile/schedule-list/change-period/common-list` | 2388 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 256 | `/home/profile/employee-availability` | 2404 | `EmployeeAvailabilityView` | `ui/employee_availability/employee_availability_view.dart` | — | Scheduling: availability | yes |
| 257 | `/home/profile/employee-notes` | 2407 | `EmployeeNotesScreen` | `ui/profile/options/employee_notes/employee_notes_view.dart` | SiteData | Notes | yes |
| 258 | `/home/profile/employee-notes/document-view` | 2417 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 259 | `/home/profile/guard-list` | 2431 | `GuardListScreen` | `ui/profile/options/add_guard/guard_list_view.dart` | — | Employees | yes |
| 260 | `/home/profile/guard-list/2fa-status` | 2435 | `GoogleAuthView` | `ui/settings/option/google_auth/google_auth_view.dart` | — | Two-factor authentication | yes |
| 261 | `/home/profile/guard-list/guard-entry` | 2436 | `GuardEntryScreen` | `ui/profile/options/add_guard/guard_entry/guard_entry_view.dart` | GuardResponseData | Employees | yes |
| 262 | `/home/profile/guard-list/guard-entry/document-view` | 2446 | `DocumentView (isPdfFromStorage: true)` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 263 | `/home/profile/guard-list/guard-entry/location-view` | 2456 | `LocationView` | `logic/location_provider/location_provider_view.dart` | — | Shared: map picker | **no** |
| 264 | `/home/profile/guard-list/guard-entry/common-list` | 2457 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 265 | `/home/profile/guard-list/guard-entry/week-off-selection` | 2467 | `MultiDateSelectionView` | `ui/profile/options/add_guard/guard_entry/widgets/multi_date_selection_view.dart` | List<DateTime> | Employees | **no** |
| 266 | `/home/profile/guard-list/change-password` | 2479 | `GuardChangePasswordView` | `ui/profile/options/add_guard/guard_change_password_view.dart` | **Map{'userId': String, 'userName': String}** | Employees | yes |
| 267 | `/home/profile/guard-list/guard-details` | 2491 | `GuardDetailsView` | `ui/profile/options/add_guard/guard_details_view.dart` | GuardResponseData | Employees | yes |
| 268 | `/home/profile/guard-list/guard-details/document-view` | 2501 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 269 | `/home/profile/guard-list/guard-details/payroll-guard-detail` | 2511 | `PayrollGuardDetailsView` | `ui/profile/options/company_payroll/guard_details/payroll_guard_details_view.dart` | String | Payroll (company) | yes |
| 270 | `/home/profile/create-site-list` | 2527 | `CreateSiteListView` | `ui/profile/options/create_site_list/create_site_list_view.dart` | — | Sites | yes |
| 271 | `/home/profile/create-site-list/2fa-status` | 2531 | `GoogleAuthView` | `ui/settings/option/google_auth/google_auth_view.dart` | — | Two-factor authentication | yes |
| 272 | `/home/profile/create-site-list/add-site` | 2532 | `AddSiteView` | `ui/profile/options/create_site_list/add_site/add_site_view.dart` | AddSiteArgs | Sites | yes |
| 273 | `/home/profile/create-site-list/add-site/common-list` | 2565 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 274 | `/home/profile/create-site-list/add-site/location-view` | 2575 | `LocationView` | `logic/location_provider/location_provider_view.dart` | — | Shared: map picker | yes |
| 275 | `/home/profile/create-site-list/change-password` | 2578 | `GuardChangePasswordView` | `ui/profile/options/add_guard/guard_change_password_view.dart` | **Map{'userId': String, 'userName': String}** | Employees | yes |
| 276 | `/home/profile/create-site-list/site-detail` | 2590 | `SiteDetailView` | `ui/site_detail/site_detail_view.dart` | **SiteData** | Sites | yes |
| 277 | `/home/profile/site-supervisor-list` | 2600 | `SiteSupervisorListScreen` | `ui/profile/options/site_supervisor/site_supervisor_list_view.dart` | — | Site supervisors | yes |
| 278 | `/home/profile/site-supervisor-list/2fa-status` | 2604 | `GoogleAuthView` | `ui/settings/option/google_auth/google_auth_view.dart` | — | Two-factor authentication | yes |
| 279 | `/home/profile/site-supervisor-list/add` | 2605 | `SiteSupervisorFormScreen` | `ui/profile/options/site_supervisor/site_supervisor_form_view.dart` | String | Site supervisors | yes |
| 280 | `/home/profile/site-supervisor-list/add/document-view` | 2612 | `DocumentView (isPdfFromStorage: true)` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 281 | `/home/profile/site-supervisor-list/add/common-list` | 2619 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 282 | `/home/profile/site-supervisor-list/details` | 2628 | `SiteSupervisorDetailsScreen` | `ui/profile/options/site_supervisor/site_supervisor_details_view.dart` | String | Site supervisors | yes |
| 283 | `/home/profile/site-supervisor-list/details/document-view` | 2635 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 284 | `/home/profile/site-supervisor-list/change-password` | 2644 | `GuardChangePasswordView` | `ui/profile/options/add_guard/guard_change_password_view.dart` | **Map{'userId': String, 'userName': String}** | Employees | yes |
| 285 | `/home/profile/create-guard-type-list-view` | 2658 | `CreateGuardTypeView` | `ui/profile/options/create_guard_type/create_guard_type_view.dart` | — | Employee types | yes |
| 286 | `/home/profile/task-list` | 2664 | `TaskListScreen` | `ui/profile/options/task/task_list_view.dart` | — | Tasks (management) | yes |
| 287 | `/home/profile/task-list/task-details` | 2668 | `TaskDetailsView` | `ui/profile/options/task/task_details/task_details_view.dart` | TaskDetailsArgs | Tasks (management) | yes |
| 288 | `/home/profile/task-list/add-task` | 2678 | `AddTaskView` | `ui/profile/options/task/add_task/add_task_view.dart` | TaskResponseData | Tasks (management) | yes |
| 289 | `/home/profile/task-list/add-task/document-view` | 2688 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 290 | `/home/profile/task-list/add-task/common-list` | 2698 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 291 | `/home/profile/task-penalties` | 2713 | `TaskPenaltyListScreen` | `ui/profile/options/penalties/task_penalty_list_view.dart` | — | Penalties | yes |
| 292 | `/home/profile/role-permission` | 2719 | `RolePermissionView` | `ui/profile/options/role_permission/role_permission_view.dart` | — | Roles & permissions | yes |
| 293 | `/home/profile/role-permission/supervisor-list` | 2724 | `SupervisorListScreen` | `ui/profile/options/role_permission/supervisor_list/supervisor_list_view.dart` | — | Roles & permissions | yes |
| 294 | `/home/profile/role-permission/supervisor-list/2fa-status` | 2728 | `GoogleAuthView` | `ui/settings/option/google_auth/google_auth_view.dart` | — | Two-factor authentication | yes |
| 295 | `/home/profile/role-permission/supervisor-list/add-supervisor` | 2729 | `AddSupervisorScreen` | `ui/profile/options/role_permission/supervisor_list/add_supervisor/add_supervisor_view.dart` | SupervisorResponseData | Roles & permissions | yes |
| 296 | `/home/profile/role-permission/supervisor-list/change-password` | 2739 | `GuardChangePasswordView` | `ui/profile/options/add_guard/guard_change_password_view.dart` | **Map{'userId': String, 'userName': String}** | Employees | yes |
| 297 | `/home/profile/role-permission/role-list` | 2755 | `RoleListView` | `ui/profile/options/role_permission/role_list/role_list_view.dart` | — | Roles & permissions | yes |
| 298 | `/home/profile/role-permission/role-list/add-role` | 2759 | `AddRoleView` | `ui/profile/options/role_permission/role_list/add_role/add_role_view.dart` | AddRoleArgs | Roles & permissions | yes |
| 299 | `/home/profile/complaint` | 2775 | `ComplaintListScreen` | `ui/profile/options/complaint/complaint_list_view.dart` | SiteData or ComplaintListArgument | Complaints | yes |
| 300 | `/home/profile/complaint/list` | 2788 | `ComplaintListScreen` | `ui/profile/options/complaint/complaint_list_view.dart` | ComplaintListArgument | Complaints | yes |
| 301 | `/home/profile/complaint/add-complaint` | 2794 | `AddComplaintView` | `ui/profile/options/complaint/add_complaint/add_complaint_view.dart` | ComplaintResponseData | Complaints | yes |
| 302 | `/home/profile/complaint/add-complaint/document-view` | 2804 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 303 | `/home/profile/complaint/update-complaint` | 2816 | `UpdateComplaintView` | `ui/profile/options/complaint/update_complaint/update_complaint_view.dart` | ComplaintResponseData | Complaints | yes |
| 304 | `/home/profile/complaint/update-complaint/document-view` | 2826 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 305 | `/home/profile/complaint/complaint-details` | 2838 | `ComplaintDetailsView` | `ui/profile/options/complaint/complaint_details/complaint_details_view.dart` | ComplaintResponseData | Complaints | yes |
| 306 | `/home/profile/complaint/complaint-details/document-view` | 2848 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 307 | `/home/profile/complaint/complaint-details/update-complaint` | 2858 | `UpdateComplaintView` | `ui/profile/options/complaint/update_complaint/update_complaint_view.dart` | ComplaintResponseData | Complaints | yes |
| 308 | `/home/profile/complaint/complaint-details/update-complaint/document-view` | 2868 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 309 | `/home/profile/complaint/complaint-details/add-complaint` | 2880 | `AddComplaintView` | `ui/profile/options/complaint/add_complaint/add_complaint_view.dart` | ComplaintResponseData | Complaints | yes |
| 310 | `/home/profile/complaint/complaint-details/add-complaint/document-view` | 2890 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 311 | `/home/profile/complaint/document-view` | 2904 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 312 | `/home/profile/peer-verifications` | 2918 | `PeerVerificationListScreen` | `ui/profile/options/peer_verification/peer_verification_list_view.dart` | — | Peer verification | yes |
| 313 | `/home/profile/incident-reports` | 2921 | `IncidentReportListScreen` | `ui/profile/options/incident_report/incident_report_list_view.dart` | SiteData | Incident reports | yes |
| 314 | `/home/profile/incident-reports/incident-report-details` | 2931 | `IncidentReportDetailsView` | `ui/profile/options/incident_report/incident_report_details_view.dart` | IncidentReportDetailsRouteArgs or IncidentReportResponseData | Incident reports | yes |
| 315 | `/home/profile/incident-reports/incident-report-details/document-view` | 2949 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 316 | `/home/profile/incident-reports/document-view` | 2961 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 317 | `/home/profile/leave-policy` | 2975 | `LeavePolicyView` | `ui/settings/option/leave_policy/leave_policy_view.dart` | — | Leave policy | yes |
| 318 | `/home/profile/leave-policy/add-leave-policy` | 2979 | `AddLeavePolicyView` | `ui/settings/option/leave_policy/add_leave_policy/add_leave_policy_view.dart` | CustomLeavePolicy | Leave policy | yes |
| 319 | `/home/profile/leave-policy/details` | 2989 | `LeavePolicyDetailsView` | `ui/settings/option/leave_policy/details/leave_policy_details_view.dart` | CustomLeavePolicy | Leave policy | yes |

#### 4.4.6 Children of `/home` declared after `profile` (opened from the Settings tab, the Tasks/Shift/Shifting/Instruction tabs, and absolute pushes)

55 routes.

| # | Path | Line | Screen widget | Widget file | `state.extra` | Feature area | Navigated to |
|---|---|---|---|---|---|---|---|
| 320 | `/home/attendance-info` | 3011 | `AttendanceInfoView` | `ui/attendance/attendance_info_view.dart` | AttendanceArgs | Attendance (own record) | yes |
| 321 | `/home/attendance-info/location-provider` | 3021 | `LocationProviderView` | `ui/common/location_provider/location_provider_view.dart` | LocationArgs | Shared: map viewer | yes |
| 322 | `/home/attendance-info/attendance` | 3031 | `AttendanceView (personalAttendance: true)` | `ui/profile/options/attendance/attendance_view.dart` | — | Attendance | yes |
| 323 | `/home/attendance-info/attendance/location-provider` | 3035 | `LocationProviderView` | `ui/common/location_provider/location_provider_view.dart` | LocationArgs | Shared: map viewer | **no** |
| 324 | `/home/create-shifting` | 3051 | `CreateShiftingScreen` | `ui/profile/options/shifting_list/create_shifting/create_shifting_screen.dart` | CreateShiftingArgs | Shifting | yes |
| 325 | `/home/instruction-entry` | 3063 | `AddInstructionView` | `ui/profile/options/instruction/company/add_instruction/add_instruction_view.dart` | AddInstructionArgs | Instructions | yes |
| 326 | `/home/policy` | 3075 | `CompanyPolicyView` | `ui/profile/options/policy/company/company_policy_view.dart` | — | Policy | yes |
| 327 | `/home/policy/add-update-policy` | 3079 | `AddPolicyView` | `ui/profile/options/policy/company/add_policy/add_policy_view.dart` | PolicyResponse | Policy | yes |
| 328 | `/home/my-policy` | 3093 | `MyPolicyView` | `ui/profile/options/policy/assigned_policy/assigned_policy_view.dart` | — | Policy | yes |
| 329 | `/home/my-leave-policy` | 3096 | `GuardLeavePolicyView` | `ui/settings/option/leave_policy/guard_leave_policy/guard_leave_policy_view.dart` | — | Leave policy | yes |
| 330 | `/home/language` | 3099 | `LanguageScreen` | `ui/settings/option/language/language_view.dart` | — | Language | yes |
| 331 | `/home/chat` | 3102 | `ChatFlowView` | `ui/settings/option/chat/chat_flow_view.dart` | query: commonId, senderId | Chat | yes |
| 332 | `/home/change-password` | 3116 | `ChangePasswordView` | `ui/settings/option/change_password/change_password_view.dart` | — | Change password | yes |
| 333 | `/home/site-qr-code` | 3119 | `SiteQrCodeView` | `ui/settings/option/site_qr_code_view.dart` | — | Site QR code | **no** |
| 334 | `/home/feedback` | 3122 | `FeedbackScreen` | `ui/settings/option/feedback/feedback_view.dart` | — | Feedback | yes |
| 335 | `/home/leave-setting` | 3125 | `LeaveSettingView` | `ui/settings/option/leave_setting/leave_setting_view.dart` | — | Settings: leave | **no** |
| 336 | `/home/2fa-status` | 3126 | `GoogleAuthView` | `ui/settings/option/google_auth/google_auth_view.dart` | — | Two-factor authentication | yes |
| 337 | `/home/legal` | 3128 | `LegalDataView` | `ui/settings/option/legal/legal_data_view.dart` | — | Legal | yes |
| 338 | `/home/legal/add-legal-data` | 3132 | `AddLegalDataView` | `ui/settings/option/legal/add_legal_data/add_legal_data_view.dart` | LegalDataRequest | Legal | yes |
| 339 | `/home/legal/legal-data-details` | 3142 | `LegalDataDetailsView` | `ui/settings/option/legal/legal_data_details.dart` | LegalDataRequest | Legal | yes |
| 340 | `/home/holiday-setting` | 3156 | `HolidayListView` | `ui/settings/option/holiday_setting/holiday_list_view.dart` | — | Settings: holidays | yes |
| 341 | `/home/holiday-setting/add-holiday` | 3160 | `AddHolidayView` | `ui/settings/option/holiday_setting/add_holiday/add_holiday_view.dart` | HolidayResponseData | Settings: holidays | yes |
| 342 | `/home/ticket-list` | 3174 | `SupportTicketEntryView` | `ui/settings/option/contact_support/ticket_list/ticket_list_view.dart` | — | Support tickets | yes |
| 343 | `/home/ticket-list/list` | 3178 | `TicketListView` | `ui/settings/option/contact_support/ticket_list/ticket_list_view.dart` | SupportTicketListArgument or int (filterUserType) | Support tickets | yes |
| 344 | `/home/ticket-list/list/create-ticket` | 3184 | `CreateTicketView` | `ui/settings/option/contact_support/create_ticket/create_ticket_view.dart` | — | Support tickets | yes |
| 345 | `/home/ticket-list/list/ticket-conversation` | 3190 | `TicketConversationView` | `ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart` | TicketConversationArgument | Support tickets | yes |
| 346 | `/home/ticket-list/create-ticket` | 3202 | `CreateTicketView` | `ui/settings/option/contact_support/create_ticket/create_ticket_view.dart` | — | Support tickets | yes |
| 347 | `/home/ticket-list/ticket-conversation` | 3208 | `TicketConversationView` | `ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart` | TicketConversationArgument | Support tickets | yes |
| 348 | `/home/availability-setting` | 3222 | `AvailabilitySettingView` | `ui/settings/option/availability_setting/availability_setting_view.dart` | — | Settings: availability | **no** |
| 349 | `/home/common-setting` | 3224 | `CommonSettingView` | `ui/settings/option/common_setting/common_setting_view.dart` | UpdateAttendanceSettingArgs | Settings: common | yes |
| 350 | `/home/selfie-reminder-settings` | 3235 | `SelfieReminderSettingsScreen` | `ui/settings/option/selfie_reminder_settings/selfie_reminder_settings_screen.dart` | — | Settings: selfie reminder | yes |
| 351 | `/home/attendance-grace-settings` | 3240 | `AttendanceGraceSettingsView` | `ui/settings/option/attendance_grace/attendance_grace_settings_view.dart` | — | Settings: attendance grace | yes |
| 352 | `/home/send-notifications` | 3246 | `SendNotificationListScreen` | `ui/settings/option/send_notification/send_notification_list_view.dart` | — | Send notification | yes |
| 353 | `/home/send-notifications/add-send-notification` | 3250 | `AddSendNotificationView` | `ui/settings/option/send_notification/add/send_notification_form_view.dart` | — | Send notification | yes |
| 354 | `/home/send-emails` | 3255 | `SendEmailListScreen` | `ui/settings/option/send_email/send_email_list_view.dart` | — | Send email | yes |
| 355 | `/home/send-emails/add-send-email` | 3258 | `AddSendEmailView` | `ui/settings/option/send_email/add/send_email_form_view.dart` | — | Send email | yes |
| 356 | `/home/news` | 3262 | `MyNewsView / CompanyNewsView` | `ui/settings/option/news/news_list_view.dart` | NewsListType | News | yes |
| 357 | `/home/news/add-news` | 3272 | `AddNewsView` | `ui/settings/option/news/add/add_news_view.dart` | NewsData | News | yes |
| 358 | `/home/news/add-news/document-view` | 3282 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 359 | `/home/news/document-view` | 3294 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | **no** |
| 360 | `/home/my-news` | 3308 | `MyNewsView` | `ui/settings/option/news/news_list_view.dart` | — | News | yes |
| 361 | `/home/my-news/document-view` | 3312 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | **no** |
| 362 | `/home/announcements` | 3326 | `MyAnnouncementView / CompanyAnnouncementView` | `ui/settings/option/announcement/announcement_list_view.dart` | NewsListType | Announcements | yes |
| 363 | `/home/announcements/add-announcement` | 3336 | `AddAnnouncementView` | `ui/settings/option/announcement/add/add_announcement_view.dart` | NewsData | Announcements | yes |
| 364 | `/home/announcements/add-announcement/document-view` | 3346 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 365 | `/home/announcements/document-view` | 3358 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | **no** |
| 366 | `/home/my-announcements` | 3372 | `MyAnnouncementView` | `ui/settings/option/announcement/announcement_list_view.dart` | — | Announcements | yes |
| 367 | `/home/my-announcements/document-view` | 3376 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | **no** |
| 368 | `/home/company-settings` | 3390 | `CompanySettingsView` | `ui/settings/option/company_settings/company_settings_view.dart` | — | Settings: company | yes |
| 369 | `/home/company-settings/common-list` | 3394 | `CommonListScreen` | `ui/common/list/list_screen.dart` | CommonListArgs | Shared: option picker | yes |
| 370 | `/home/company-settings/document-view` | 3404 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | yes |
| 371 | `/home/shift-details` | 3418 | `ShiftDetailsView` | `ui/profile/options/shift/shift_details/shift_details_view.dart` | GuardShiftData | Shifts (own) | yes |
| 372 | `/home/notes-documents` | 3430 | `AttachNotesDocumentsView` | `ui/tasks_logs/notes_documents/attach_notes_document_view.dart` | AttachDocumentArgs | Tasks & logs (assignee) | **no** |
| 373 | `/home/notes-documents/document-view` | 3440 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | **no** |
| 374 | `/home/document-view` | 3454 | `DocumentView` | `ui/profile/widgets/document_view.dart` | String | Shared: document viewer | **no** |

### 4.5 Navigation calls that compute their path

These are the calls that are neither "current path + segment" nor a fixed absolute path. A native implementation needs the intent, not the string handling.

| Where | What it computes | Intent |
|---|---|---|
| `P/ui/site_detail/site_detail_view.dart:17-24`, `53-108` | `basePath` = the part of the current path before `create-site-list` (so `/home` or `/home/profile`); `profilePrefix` = `basePath` if it already ends in `/profile`, else `basePath/profile`. Pushes `basePath/guard-list`, `/shifting-list`, `/schedule-list`, `/task-list`, `/visitor-log` and `profilePrefix/leave`, `/attendance`, `/incident-reports`, `/employee-notes`, `/complaint`, each with the `SiteData` as argument. | From a site's detail screen, open the ten module lists pre-filtered to that site. |
| `P/ui/profile/options/complaint/complaint_flow.dart:15-20` | `complaintActionPath`: strips a trailing `/list` from the current path, then appends the child (`complaint-details`, `add-complaint`, `update-complaint`, `document-view`). | The complaint list is shown at both `…/complaint` and `…/complaint/list`; children are declared only under `…/complaint`. |
| `P/ui/profile/options/task/task_details/task_details_view.dart:345-349` | Replaces `/task-details` with `/add-task` in the current path. | "Add extra task" from task details opens the add-task form as a sibling. |
| `P/ui/profile/options/leave/leave_details/leave_details_screen.dart:68-72` | Replaces a trailing `/leave-details` with `/apply-leave`. | Edit a leave from its details. |
| `P/ui/profile/options/penalties/task_penalty_list_view.dart:287-293` | Removes the `task-penalties` segment and appends `/task-list/task-details`. | Open the task behind a task penalty. Fails when the list is embedded elsewhere (4.6). |
| `P/ui/profile/options/attendance/company/view_info/widget/widget.dart:368-370` | Current path up to `/attendance`, then `/manual-entry`, with `{ initialSearch, status: 1 }`. | From an attendance record, open the manual-entry list filtered to that employee. |
| `P/ui/profile/options/assign_guard/schedule_list_view.dart:456-458` and `.../change_period/change_schedule_period_view.dart:575-581` | The change-period form is shown as a dialog over the schedule list and is given `…/schedule-list/change-period/common-list` as the path of its people picker. | The `change-period` page route itself is never opened; only its picker child is. |
| `P/ui/settings/option/legal/legal_data_view.dart:51-55` | Guard → `…/legal/legal-data-details`; every other type → `…/legal/add-legal-data`. | Guards read legal texts; other types open the editor screen (which applies its own permission checks). |
| `P/ui/profile/profile_view.dart:781`, `789` | `/home/news` or `/home/announcements`; `/home/my-news` or `/home/my-announcements`. | Absolute pushes from the profile menu. |
| `mobile/lib/src/core/helper/notification_helper.dart:305-313` | `/home/chat?commonId=…&senderId=…` | Open a chat conversation from a push. |

### 4.6 Declared routes that nothing navigates to

Found by resolving every navigation call in the app (380 calls, comments excluded) against the route table, starting from `/` and following each screen's own calls. 40 of the 374 routes are never produced. They can be left out of the native apps unless the product owner wants the feature back.

| Route(s) | Screen | Why it is unreachable |
|---|---|---|
| `/home/profile/mark-or-note`, `/home/profile/mark-or-note/add-mark-or-note` | `MarkOrNoteView`, `AddMarkOrNoteView` | The menu item "Mark or Note" pushes `employee-notes` instead (`P/ui/profile/profile_view.dart:1082-1084`). |
| `/home/profile/payslips/payroll-history` | `PayrollHistoryView` | No call pushes `payroll-history`. |
| `/home/profile/company-payroll/release-salary/create-pay-slip` | `CreatePaySlipView` | No call pushes `create-pay-slip`. |
| `/home/profile/edit-profile/add-mobile-email` and its `verify-otp` child | `AddMobileEmailView`, `OtpVerificationScreen` | No call pushes `add-mobile-email`. Changing email or mobile uses `change-credential`. |
| `/home/profile/attendance/create-manual-attendance` and its `common-list` child | `AddManualAttendanceView` | Only the copy under `view-attendance-info` is pushed. |
| `/home/profile/attendance/location-provider`, `/home/attendance-info/attendance/location-provider` | `LocationProviderView` | Only `/home/attendance-info/location-provider` is pushed. |
| `/home/guard-list/guard-entry/location-view`, `/home/profile/guard-list/guard-entry/location-view` | `LocationView` | The calls are inside a commented-out block (`P/ui/profile/options/add_guard/guard_entry/widgets/guard_entry_form.dart:1649-1702`). |
| `/home/guard-list/guard-entry/week-off-selection`, `/home/profile/guard-list/guard-entry/week-off-selection` | `MultiDateSelectionView` | No call pushes `week-off-selection`. |
| `/home/schedule-list/change-period`, `/home/profile/schedule-list/change-period` | `ChangeSchedulePeriodView` | The form is shown as a dialog (4.5). The `common-list` child of this route **is** used. |
| `/home/alert-history` and its `alert-details` child | `AlertHistoryView` | Alert history is pushed only under `/home/profile` and under `sos-screen`. |
| `/home/site-qr-code` | `SiteQrCodeView` | No call. The comment in `routes.dart:3118` says it was for the site account type. |
| `/home/leave-setting`, `/home/availability-setting` | `LeaveSettingView`, `AvailabilitySettingView` | The two settings rows are commented out (`P/ui/settings/settings_view.dart:308-319`). |
| `/home/notes-documents` and child, `/home/notification-screen/assign-task-list/notes-documents` and child | `AttachNotesDocumentsView` | The screen is opened with a plain page push from the task detail screen, not through a route (`P/ui/tasks_logs/tasks/employee_task_details_view.dart:89-92`). |
| `/home/document-view` | `DocumentView` | No tab screen opens a document directly. |
| `/home/news/document-view`, `/home/my-news/document-view`, `/home/announcements/document-view`, `/home/my-announcements/document-view` | `DocumentView` | The news and announcement lists do not open documents. Only the add forms do. |
| `/home/profile/company-penalties`, `/home/notification-screen/company-penalties` | `CompanyAttendanceHubScreen` | No call. `attendance-hub` is the route in use. |
| `/home/notification-screen/task-penalties` | `TaskPenaltyListScreen` | No call from the notification list. |
| `/home/notification-screen/news` and child, `/home/notification-screen/my-news`, `/home/notification-screen/announcements` and child, `/home/notification-screen/my-announcements` | news and announcement screens | Notifications use the absolute paths `/home/announcements` and `/home/my-announcements`. |
| `/home/notification-screen/delivery/types` | `DeliveryTypeListView` | Not pushed from the notification sub-tree. |

Also duplicated: `/home/shift-details` is declared twice (`routes.dart:919` and `routes.dart:3418`) with the same screen. The first declaration wins.

### 4.7 Navigation calls whose target route is not declared

These calls produce a path that has no route. The result is the "Page Not Found" screen (rule 5 in 1.8), or an exception when the call is made from a sheet. Confirmed by reading the code; UNVERIFIED at runtime. The native apps should make the intended screen open.

| Call site | Path produced | What is missing | Intended behaviour |
|---|---|---|---|
| `mobile/lib/src/core/helper/notification_helper.dart:279`; `P/ui/notifications/notifications_screen.dart:1003` | `/home/notification-screen/attendance-info` with `extra: {'initialIndex': 0}` | `attendance-info` is declared only under `/home` (`routes.dart:3011`). | A guard taps a penalty notification (types 36, 43, 44, 60) → open the guard's own attendance/penalty screen. Note the argument is a map, while the screen expects `AttendanceArgs`. |
| `P/ui/notifications/notifications_screen.dart:850` | `/home/notification-screen/schedule-list` | Only `shift-list` is declared under the notification sub-tree. | A non-guard, non-site-supervisor user taps a "scheduling created" notification → open the schedule list. |
| `P/ui/profile/options/policy/company/widgets/policy_card_widget.dart:783` | `…/policy/document-view` and `…/my-policy/document-view` | `policy` has only `add-update-policy`; `my-policy` has no children. | Tap an attachment in the policy detail sheet → open the document viewer. |
| `P/ui/profile/options/edit_profile/edit_profile_view.dart:594`, `691`, `750` when the screen was opened at `/home/notification-screen/edit-profile` | `…/edit-profile/common-list`, `…/edit-profile/change-credential` | That copy of `edit-profile` has no children (`routes.dart:791`); the copy under `/home/profile` has them. | Nationality picker and change email/mobile must work wherever edit-profile was opened from. |
| `P/ui/profile/options/penalties/task_penalty_list_view.dart:229`, `287-293` when the list is embedded as a tab of the payroll penalty screen (`.../payroll_penalty_list/payroll_penalty_list_view.dart:424`) | `/home/profile/company-payroll/manage-payslips/payroll-penalty-list/task-list/task-details` | Not declared. | Tap a task penalty → open the task details. |
| `P/ui/auth/otp_verification/otp_verification_screen.dart:31` | `<current>/edit-profile` after OTP success when `isFromEditProfile` is true | Not declared. Only reachable through the dead `add-mobile-email` flow. | None; dead. |

---

## 5. Profile menu and settings menu

Conventions for both tables:

- "Label" is the English text of the localisation key. All four languages have the key.
- For the Company role (4) the column shows the permission key or keys that must be in the role for the row to appear. "always" means no permission is checked. "any of" means one is enough.
- The Company (3), Site supervisor (8) and Guard (5) never have permission checks. A row is either in their list or not.
- Target paths are written for the normal case where the profile menu is at `/home/profile` and the settings menu is a tab at `/home`.

### 5.1 Profile menu (`/home/profile`)

Source: `P/ui/profile/profile_view.dart`. The menu enum is `DrawerOptionEnum` (`profile_view.dart:27-76`).

Header, top to bottom (`profile_view.dart:653-731`, `1159-1195`):

| Element | Content | Rule |
|---|---|---|
| Back arrow | Pops the page | always |
| Avatar | Shield-shaped, 90 × 90. Profile image from `<image base URL> + profileImage`; if there is no image, the initials of the name on the primary colour. | always |
| Name | `name`, or `-` | always |
| Email | `email`, or `-` | always |
| Company name | `companyDetails.companyName`, else `companyName` | only when not empty |
| Account type chip | Localised account type label (2.1) | always |
| "User Profile" button | Opens `/home/profile/edit-profile` | Company role needs `company_profile_view` (`profile_view.dart:269-272`); always for the others |

Opening the menu, and every return to it from a child screen, re-requests the dashboard summary (badges) and, for the Company role, the permission list (`profile_view.dart:231-263`).

#### 5.1.1 Company (3) and Company role (4)

List order is fixed (`profile_view.dart:519-551`); rows are then removed for a Company role without the permission (`profile_view.dart:553-625`).

| # | Label | Enum case | Kind | Target | Badge | Company role needs |
|---|---|---|---|---|---|---|
| 1 | Dashboard | `dashboard` | row | Pops back to the shell (or goes to `/home` if it cannot pop) | — | always |
| 2 | Employee Type | `guardType` | row | `/home/profile/create-guard-type-list-view` | — | `employee_type_list` |
| 3 | Employee | `guard` | row | `/home/profile/guard-list` | — | `employee_list` |
| 4 | Site | `site` | row | `/home/profile/create-site-list` | — | `site_list` |
| 5 | Site Supervisors | `siteSupervisor` | row | `/home/profile/site-supervisor-list` | — | `site_supervisor_list` |
| 6 | Shifting | `shifting` | row | `/home/profile/shifting-list` | — | `shifting_list` |
| 7 | Instruction | `instruction` | row | `/home/profile/instruction` | — | `instruction_list` |
| 8 | Scheduling | `schedulingModule` | group | — | — | any of `scheduling_list`, `employee_availability_list` |
| 8a | · Scheduling List | `assignGuard` | child | `/home/profile/schedule-list` | — | `scheduling_list` |
| 8b | · Availability | `employeeAvailability` | child | `/home/profile/employee-availability` | — | `employee_availability_list` |
| 9 | Leave Management | `leaveModule` | group | — | `pendingLeaveRequestsCount` (only if the user can see the leave list) | any of `leave_list`, `leave_policy_list` |
| 9a | · Leave Policy | `leavePolicy` | child | `/home/profile/leave-policy` | — | `leave_policy_list` |
| 9b | · Leave | `leave` | child | `/home/profile/leave` | `pendingLeaveRequestsCount` | `leave_list` |
| 10 | Payroll | `payroll` | row | `/home/profile/company-payroll` | — | `payroll_setting_list` |
| 11 | Penalties | `penalties` | row | `/home/profile/attendance-hub` | `pendingPenaltiesMenuCount` | `penalty_list` |
| 12 | Penalty Options | `penaltyOptions` | row | `/home/profile/penalty-options` | — | `penalty_option_list` |
| 13 | Assets | `assetsModule` | group | — | — | any of `asset_list`, `asset_category_list` |
| 13a | · Assets | `assets` | child | `/home/profile/assets` | — | `asset_list` |
| 13b | · Categories | `assetCategories` | child | `/home/profile/asset-categories` | — | `asset_category_list` |
| 14 | Incident Reports | `incidentReports` | row | `/home/profile/incident-reports` | `pendingIncidentReportsMenuCount` | `incident_report_list` |
| 15 | Deliveries | `deliveryModule` | group | — | — | any of `delivery_list`, `delivery_type_list` |
| 15a | · Deliveries | `deliveryModule` | child | `/home/profile/delivery` | — | `delivery_list` |
| 15b | · Types | `deliveryTypes` | child | `/home/profile/delivery/types` | — | `delivery_type_list` |
| 16 | Visitor | `visitor` | row | `/home/profile/visitor-log` | — | `visitor_list` |
| 17 | Attendance | `attendanceModule` | group | — | `pendingAttendanceMenuCount` | any of `attendance_list`, `attendance_approval_list`, `manual_entry_list` |
| 17a | · Attendance | `attendance` | child | `/home/profile/attendance` | — | `attendance_list` |
| 17b | · Attendance Approval | `attendanceApproval` | child | `/home/profile/attendance-approval` | `pendingApprovalsCount` | `attendance_approval_list` |
| 17c | · Manual entry | `manualEntryList` | child | `/home/profile/manual-entry` | `pendingManualEntriesCount` | `manual_entry_list` |
| 18 | Selfie Request | `missedSelfieActions` | row | `/home/profile/missed-selfie-actions` | `pendingMissedSelfieActions` | `missed_selfie_list` |
| 19 | Peer Verification | `peerVerification` | row | `/home/profile/peer-verifications` | — | `peer_verification_list` |
| 20 | Task | `task` | group | — | `pendingTasksMenuCount` | `task_main_list` |
| 20a | · Task List | — | child | `/home/profile/task-list` | — | always (when the group shows) |
| 20b | · Task Penalties | — | child | `/home/profile/task-penalties` | — | `penalty_list` |
| 21 | Complain | `complaint` | group | — | `pendingComplaintsMenuCount` | `complaint_list` |
| 21a | · Employee | — | child | `/home/profile/complaint/list` with `ComplaintListArgument(complainType: 1)` | `pendingEmployeeComplaints` | always (when the group shows) |
| 21b | · Site Management | — | child | same route with `complainType: 2, creatorUserType: 6` | `pendingSiteManagementComplaints` (falls back to `pendingSiteComplaints`) | always |
| 21c | · Site Supervisor | — | child | same route with `complainType: 3, creatorUserType: 8` | `pendingSiteSupervisorComplaints` | always |
| 22 | SOS Alerts | `sosAlertHistory` | row | `/home/profile/alert-history` | — | `sos_list` |
| 23 | Notes | `employeeNotes` | row | `/home/profile/employee-notes` | — | any of `employee_list_notes`, `add_notes`, `edit_notes`, `delete_notes` |
| 24 | Profile Update Requests | `profileUpdateRequests` | row | `/home/profile/profile-update-requests` | `pendingProfileRequests` | `view_request_profile_list` |
| 25 | Account Delete Request | `accountDeleteRequests` | group | — | sum of the child counts (falls back to `pendingAccountDeleteRequests` when the server sends no split) | `account_delete_req_list` |
| 25a | · Employee | — | child | `/home/profile/account-delete-requests` with `AccountDeleteRequestListArgs(requesterUserType: 5)` | `pendingAccountDeleteRequestsEmployee` | always (when the group shows) |
| 25b | · Site Management | — | child | same, `requesterUserType: 6` | `pendingAccountDeleteRequestsSiteManagement` | always |
| 25c | · Site Supervisor | — | child | same, `requesterUserType: 8` | `pendingAccountDeleteRequestsSiteSupervisor` | always |
| 25d | · Company Role | — | child | same, `requesterUserType: 4` | `pendingAccountDeleteRequestsCompanyRole` | **never shown to a Company role**; Company (3) only (`profile_view.dart:319`, `346-353`) |
| 26 | News | `news` | group | — | — | always |
| 26a | · Create News | — | child | `/home/news` (absolute) | — | `news_create_list` |
| 26b | · My News | `myNews` | child | `/home/my-news` (absolute) | — | always |
| 27 | Announcement | `announcements` | group | — | — | always |
| 27a | · Create Announcement | — | child | `/home/announcements` (absolute) | — | `announcement_create_list` |
| 27b | · My Announcements | `myAnnouncements` | child | `/home/my-announcements` (absolute) | — | always |
| 28 | Chat | `chat` | row | `/home/chat` (absolute) | unread chat count | always |
| 29 | Role & Permission | `rolePermission` | row | `/home/profile/role-permission` | — | any of `supervisor_role_list`, `supervisor_list` |
| 30 | Delete Account | `deActiveAccount` | row | Confirmation dialog, see 5.1.4 | — | always |
| 31 | Logout | `logOut` | row | Confirmation dialog, see 9.5 | — | always |

The Role & Permission screen (`P/ui/profile/options/role_permission/role_permission_view.dart:27-70`) then shows two rows: "Member List" → `…/role-permission/supervisor-list` (Company role needs `supervisor_list`) and "Role List" → `…/role-permission/role-list` (Company role needs `supervisor_role_list`).

#### 5.1.2 Site supervisor (8)

List order: `profile_view.dart:491-518`. No permission checks.

| # | Label | Enum case | Kind | Target | Badge |
|---|---|---|---|---|---|
| 1 | Employee | `guard` | row | `/home/profile/guard-list` | — |
| 2 | Shifting | `shifting` | row | `/home/profile/shifting-list` | — |
| 3 | Scheduling List | `assignGuard` | row | `/home/profile/schedule-list` | — |
| 4 | Instruction | `instruction` | row | `/home/profile/instruction` | — |
| 5 | Leave | `leave` | row | `/home/profile/leave` | `pendingLeaveRequestsCount` |
| 6 | Attendance | `attendanceModule` | group | — | `pendingAttendanceMenuCount` |
| 6a | · Attendance | — | child | `/home/profile/my-attendance` (own attendance) | — |
| 6b | · Employee Attendance | `attendance` | child | `/home/profile/attendance` | — |
| 6c | · Attendance Approval | `attendanceApproval` | child | `/home/profile/attendance-approval` | `pendingApprovalsCount` |
| 6d | · Manual entry | `manualEntryList` | child | `/home/profile/manual-entry` | `pendingManualEntriesCount` |
| 7 | Selfie Request | `missedSelfieActions` | row | `/home/profile/missed-selfie-actions` | `pendingMissedSelfieActions` |
| 8 | Penalties | `penalties` | row | `/home/profile/attendance-hub` | `pendingPenaltiesMenuCount` |
| 9 | Peer Verification | `peerVerification` | row | `/home/profile/peer-verifications` | — |
| 10 | Assets | `assets` | row | `/home/profile/assets` | — |
| 11 | Delivery | `delivery` | row | `/home/profile/delivery` | — |
| 12 | Task | `task` | group | — | `pendingTasksMenuCount` |
| 12a | · Task List | — | child | `/home/profile/task-list` | — |
| 12b | · Task Penalties | — | child | `/home/profile/task-penalties` | — |
| 13 | Visitor | `visitor` | row | `/home/profile/visitor-log` | — |
| 14 | Incident Reports | `incidentReports` | row | `/home/profile/incident-reports` | `pendingSiteSupervisorIncidentReports` + `pendingGuardIncidentReports` |
| 15 | Complain | `complaint` | group | — | `pendingComplaintsMenuCount` |
| 15a | · Site Supervisor | — | child | `/home/profile/complaint/list` with `ComplaintListArgument(complainType: 3, listScope: 'own')` | — |
| 15b | · Employee | — | child | same route with `complainType: 1, listScope: 'assigned'` | `pendingEmployeeComplaints` |
| 16 | SOS | `sos` | row | `/home/profile/sos-screen`, after the location permission is granted. No check-in needed. | — |
| 17 | SOS Alerts | `sosAlertHistory` | row | `/home/profile/alert-history` | — |
| 18 | Notes | `employeeNotes` | row | `/home/profile/employee-notes` | — |
| 19 | Profile Update Requests | `profileUpdateRequests` | row | `/home/profile/profile-update-requests` | `pendingProfileRequests` |
| 20 | Account Delete Request | `accountDeleteRequests` | row | `/home/profile/account-delete-requests` (no argument) | `pendingAccountDeleteRequests` |
| 21 | My News | `myNews` | row | `/home/my-news` (absolute) | — |
| 22 | My Announcements | `myAnnouncements` | row | `/home/my-announcements` (absolute) | — |
| 23 | Chat | `chat` | row | `/home/chat` (absolute) | unread chat count |
| 24 | Payslips | `payslips` | row | `/home/profile/payslips` | — |
| 25 | Delete Account | `deActiveAccount` | row | Confirmation dialog | — |
| 26 | Logout | `logOut` | row | Confirmation dialog | — |

#### 5.1.3 Guard (5)

List order: `profile_view.dart:471-490`. No permission checks. The dashboard summary is not requested for a guard, so no row has a badge except Chat.

| # | Label | Enum case | Target |
|---|---|---|---|
| 1 | Attendance | `attendance` | `/home/profile/attendance` |
| 2 | Peer Verification | `peerVerification` | `/home/profile/peer-verifications` |
| 3 | Penalties | `penalties` | `/home/profile/attendance-hub` |
| 4 | Leave | `leave` | `/home/profile/leave` |
| 5 | Complain | `complaint` | `/home/profile/complaint` (plain row, no argument) |
| 6 | Incident Reports | `incidentReports` | `/home/profile/incident-reports` |
| 7 | Delivery | `delivery` | `/home/profile/delivery` |
| 8 | Assets | `assets` | `/home/profile/assets` |
| 9 | Visitor | `visitor` | `/home/profile/visitor-log` |
| 10 | SOS | `sos` | `/home/profile/sos-screen`, after the location permission is granted **and** only when the guard is checked in (`is_guard_check_in`); otherwise the error "To send an SOS alert, please ensure you have checked in first." (`profile_view.dart:1048-1060`) |
| 11 | SOS Alerts | `sosAlertHistory` | `/home/profile/alert-history` |
| 12 | Payslips | `payslips` | `/home/profile/payslips` |
| 13 | Mark or Note | `mark` | `/home/profile/employee-notes` (not `mark-or-note`; see 4.6) |
| 14 | My News | `myNews` | `/home/my-news` (absolute) |
| 15 | My Announcements | `myAnnouncements` | `/home/my-announcements` (absolute) |
| 16 | Chat | `chat` | `/home/chat` (absolute), unread chat count badge |
| 17 | Delete Account | `deActiveAccount` | Confirmation dialog |
| 18 | Logout | `logOut` | Confirmation dialog |

Two enum cases are defined but never shown in any menu: `shift` and `employeeRequests`.

#### 5.1.4 Delete Account

1. Dialog titled "Delete Account" with the text "Are you sure you want to request account deletion? This will be sent for approval." and a field labelled `Type "DELETE" to confirm your action` (`P/ui/profile/widgets/profile_widgets.dart:225-329`).
2. The field accepts letters only and forces upper case. The red confirm button is enabled only when the text is exactly `DELETE`.
3. Confirm sends `POST /user/account-delete-request` with an empty JSON object (`mobile/lib/src/data/services/api_client_service.dart:134-136`).
4. On success a message "Your account deletion request has been submitted successfully." is shown. The user stays signed in. Approval happens elsewhere; an approved deletion arrives as a forced logout (9.5).

### 5.2 Settings menu (the Setting tab)

Source: `P/ui/settings/settings_view.dart`. Screen title "Settings", no back arrow. Three sections, each a card with dividers. While the user object is not loaded, only the first section is shown (`settings_view.dart:381-383`).

#### Section "Privacy & Security" (all account types)

| # | Label | Control | Action | Company role needs |
|---|---|---|---|---|
| 1 | Two-Factor Authentication | Switch, on when `google2faStatus == 1` | Off → on: opens `/home/2fa-status` (set-up flow). On → off: opens the disable dialog (`DisableGoogleAuthModal`, not dismissible by tapping outside). The switch only reflects the server value. (`settings_view.dart:82-124`) | always |

#### Section "App Settings"

Order for Company (3) and Company role (4): rows 1 to 8, then 11 to 13. Order for Site supervisor (8) and Guard (5): rows 9, 10 (guard only), then 11 to 13. (`settings_view.dart:381-405`)

| # | Label | Target | Company (3) | Company role (4) needs | Site supervisor (8) | Guard (5) |
|---|---|---|---|---|---|---|
| 1 | Common Setting | `/home/common-setting` | yes | `common_setting_view` | no | no |
| 2 | Attendance Grace Settings | `/home/attendance-grace-settings` | yes | `grace_setting_view` | no | no |
| 3 | Company Settings | `/home/company-settings` | yes | `company_setting_view` | no | no |
| 4 | Selfie Reminder Settings | `/home/selfie-reminder-settings` | yes | `selfie_reminder_setting_view` | no | no |
| 5 | Holiday Setting | `/home/holiday-setting` | yes | `holiday_setting_view` | no | no |
| 6 | Send Notification | `/home/send-notifications` | yes | `company_send_notification_list` | no | no |
| 7 | Send Email | `/home/send-emails` | yes | `company_send_email_list` | no | no |
| 8 | Policy (group) | — | yes | always | no | no |
| 8a | · Create Policy | `/home/policy` | yes | any of `policy_create_list`, `policy_list`, `policy_List` (`settings_view.dart:25-29`) | no | no |
| 8b | · My Policy | `/home/my-policy` | yes | always | no | no |
| 9 | My Policy | `/home/my-policy` | no | no | yes | yes |
| 10 | Leave Policy | `/home/my-leave-policy` | no | no | no | only when the profile field `guardLeavePolicyVisible` is true (`settings_view.dart:134`) |
| 11 | Language | `/home/language` | yes | always (see note) | yes | yes |
| 12 | Change Password | `/home/change-password` | yes | always (see note) | yes | yes |
| 13 | Change Theme | Expands in place: four accent swatches and a "Dark Mode" switch (section 8) | yes | always | yes | yes |

Two rows that existed are commented out for everyone: "Leave Setting" (`/home/leave-setting`) and "Availability Setting" (`/home/availability-setting`) (`settings_view.dart:308-319`).

#### Section "Help & Legal"

| # | Label | Target | Badge | Company (3) | Company role (4) needs | Site supervisor (8) | Guard (5) |
|---|---|---|---|---|---|---|---|
| 1 | Support | `/home/ticket-list` | `pendingSupportTicketsMenuCount` | yes | always | yes | yes |
| 2 | Give Feedback | `/home/feedback` | — | yes | always | yes | yes |
| 3 | Legal | `/home/legal` | — | yes | `company_cms_page_view` | yes | yes |

Notes on rows that are shown without a check but are refused by the server for a Company role that lacks the permission (the request fails with HTTP 406 and the message for `permission.module_access_denied`):

| Row | Server requirement for Company role | Reference |
|---|---|---|
| Change Password (`POST /user/auth/change-password`) | `company_changes_password` | `backend/src/routes/user/authRoutes.ts:82-90` |
| Language (`PUT /user/update-personal-profile`) | `company_profile_view` and `company_profile_update` | `backend/src/routes/user/profileRoutes.ts:22-30` |

The native apps should hide or disable these rows for a Company role without the permission, or at least handle the 406 cleanly. For Language, the local language still changes even when the server call is refused.

---

## 6. Permission model

### 6.1 The model in one paragraph

Permissions apply to exactly one mobile account type: the **Company role (4)**. A company-role user has one role (`roleId`); a role is a name plus a list of permission ids; each permission has a unique string key (`permissionName`, for example `employee_list`). The client holds the list of keys of the signed-in user's role and shows or hides screens and actions by checking whether a key is in the list. The Company (3), the Site supervisor (8) and the Guard (5) are never checked against permissions on the client or on the server; what they can do is decided by account type alone.

### 6.2 Server side

| Item | Detail | Reference |
|---|---|---|
| Permission record | `permissionName` (the key), localised `showName` and `moduleName` in `en`, `ar`, `hi`, `ur`, `type` (1 admin list, 2 company list), `status` (1 active, 2 inactive), `isDeleted` | `backend/src/models/permissionModel.ts` |
| Role record | `userId` (the owning company), `roleName`, `roleCode` (optional), `permissionIds`, `status` (1 active, 2 inactive), `isDeleted` | `backend/src/models/roleModel.ts` |
| Catalogue | Stored in the database. Only 15 keys are seeded by code at server start (`grace_setting_view`, `grace_setting_update`, `site_supervisor_list`, `site_supervisor_view`, `site_supervisor_add`, `site_supervisor_update`, `site_supervisor_delete`, `site_supervisor_changes_password`, `peer_verification_list`, `peer_verification_view`, `peer_verification_add`, `peer_verification_update`, `peer_verification_close`, `missed_selfie_list`, `missed_selfie_send`). The rest were created through the admin API and are not in the repository. | `backend/src/utils/helper/permissionSeeder.ts:91-197` |
| Default roles of a new company | `CEO`, `HR`, `FINANCE`, `OPERATIONS_MANAGER`, `GENERAL_MANAGER`, `SUPERVISOR`, `TECHNICAL_TEAM`, `ENGINEERING_TEAM`, `OTHERS` (role codes). Each starts with only `company_dashboard`. | `backend/src/utils/helper/roleHelper.ts:11-56` |
| Route guard | `checkUserPermissionMiddleware(required, useOrLogic)`. Applies only to Sub Admin (2) and Company role (4). Loads the role, reads its permission keys, and requires **all** listed keys (or **any** when `useOrLogic` is true). | `backend/src/middlewares/userPermission.ts:92-137` |
| Refusal | HTTP **406** with `{ "error": "<text of permission.module_access_denied>" }`. English text: "You do not have the required permissions to access this module." A user without a role gets 401 `role.role_not_found`. | `userPermission.ts:107-125` |
| Bypass flag | When the request has the query parameter `isPermission=true`, the guard is skipped completely. The Flutter app sends this flag from 20 API methods (11 always, 9 depending on the caller), mostly list calls that also fill pickers: for example `/user/get-profile?isPermission=true`, `/gaurd/guard-list?isPermission=true`, `/site/site-list?isPermission=true`, `/scheduling/scheduling-list?isPermission=true`, `/shifting/shift-list?isPermission=true`, `/instruction/get-instruction?isPermission=true`, `/role/list?isPermission=true`. For those calls the client-side check is the only gate. | `userPermission.ts:101-105`; `mobile/lib/src/data/services/api_client_service.dart` (search `isPermission`) |
| Account-type guard | `JwtAuth([...types])` refuses other account types with HTTP 406 and the text `Access denied. Required roles: [...]`. | `backend/src/middlewares/jwtAuth.ts:13-48` |

Endpoints the client uses for the model itself:

| Purpose | Request | Response `data` | Who may call |
|---|---|---|---|
| Keys of my role | `GET /role/permission-list` | Array of strings, the `permissionName` of every permission on the caller's role. Empty array when the role has none. | Sub Admin, Company role only (`backend/src/routes/role/roleRoutes.ts:38-43`, `backend/src/controllers/role/roleController.ts:179-201`). Any other type gets 406. |
| Catalogue for the role editor | `GET /permission/list` | Object keyed by localised module name; each value is an array of `{ _id, permissionName, showName, moduleName }`. Language follows the `lang` header. Only active company-list permissions for types 3 and 4. | Admin, Sub Admin, Company, Company role (`backend/src/controllers/permission/permissionController.ts:76-142`) |
| Role list | `GET /role/list?isPermission=true` plus `page`, `limit`, `search`, `status` | Paged `{ _id, roleName, status }` | see route file |
| Role detail | `GET /role/details?id=<roleId>` | `{ hasSubAdmin, allPermission: { _id, roleName, status, permissions: [{ _id, permissionName }] } }` | see route file |
| Create / edit role | `POST /role/add`, `PUT /role/edit` with `{ roleId?, roleName, permissionIds: [id] }` | message only | Company; Company role needs `supervisor_role_list` + `supervisor_role_add` or `supervisor_role_update` |

Client models: `RoleListResponse`, `PermissionDataList`, `GetRoleDetails` (`mobile/lib/src/data/services/network/response/role_list_response.dart`), `PermissionData` (`.../response/permission_list_response.dart`), `AddRoleRequest` (`.../request/add_role_request.dart`). The class `PermissionListResponse` in the same file is unused.

### 6.3 Loading, storing and refreshing on the client

State: `UserProfileState.rolePermissionList: List<String>` (`P/logic/user_profile/user_profile_state.dart`), default empty.

The single loader is the `GetRolePermission` event (`P/logic/user_profile/user_profile_bloc.dart:112-117`). It calls `GET /role/permission-list`, trims each entry, drops empty ones, writes the list to local storage under `rolePermissionList`, and replaces the in-memory list (`mobile/lib/src/data/repository/user_repository.dart:407-419`). While one request is running, further requests are dropped. A failed request leaves the old list in place.

It runs in these situations:

| # | Trigger | Condition | Reference |
|---|---|---|---|
| 1 | Sign-in succeeded (also after the two-factor step) | account type is 4 | `user_profile_bloc.dart:71-82` |
| 2 | Any profile refresh or local profile change published by the user repository (app start, pull-to-refresh on Home, profile edit, language change, a "profile update approved" push) | account type is 4 | `user_profile_bloc.dart:64-69`, `30-38` |
| 3 | The profile menu is opened, and each time navigation returns to a path whose last segment is `profile` | account type is 4 | `P/ui/profile/profile_view.dart:231-279` |
| 4 | These screens open: employee list, schedule list, incident report list, employee notes, site supervisor list, peer verification list (its access-denied state), profile update requests (its access-denied state) | account type is 4, **except the employee list, which dispatches it for every account type** (see the gaps below) | `P/ui/profile/options/add_guard/guard_list_view.dart:63`, `.../assign_guard/schedule_list_view.dart:40`, `.../incident_report/incident_report_list_view.dart:81`, `.../employee_notes/employee_notes_view.dart:89,118`, `.../site_supervisor/site_supervisor_list_view.dart:61`, `.../peer_verification/peer_verification_list_view.dart:128,157`, `P/ui/settings/option/profile_update_requests/profile_update_requests_screen.dart:81,112` |
| 5 | **Live change:** socket event `roleUpdated` | stored account type is 4 | see below |

Live change, step by step:

1. Someone saves a role with `PUT /role/edit`. The server emits the socket event `roleUpdated` with payload `{}` to every connected, active user who has that role (`backend/src/controllers/role/roleController.ts:226-232`, `backend/src/utils/helper/socketHelper.ts:80-93`).
2. The client's socket handler checks that the stored user is a Company role and raises an internal "permissions changed" status (`P/logic/main_navigation/main_navigation_bloc.dart:94-98`, `188-194`; it waits 100 ms).
3. The shell page listens for that status and dispatches `GetRolePermission` (`P/ui/main_view/main_view.dart:36-46`). The shell page is under every signed-in screen, so this works from any screen.
4. Screens that watch the list rebuild at once. The Home screen also reloads its dashboard data when the list changes (`P/ui/home/security/home_view.dart:111-117`).

Other live events that change what the user may do:

| Server action | Event | Client effect |
|---|---|---|
| Role switched on or off (`PUT /role/update-status`) | `forceLogout` with `{ reason: "Your Role has been deactivated" }`, and all tokens of every user on that role are invalidated (`roleController.ts:270-282`) | Forced logout (9.5) |
| Staff account deactivated or deleted | `forceLogout` (`roleController.ts:575`, `635`) | Forced logout |
| A staff member is moved to **another role** | **No event** is emitted | The list stays stale until one of triggers 2 to 4 happens. The server already enforces the new role. |

Gaps in the Flutter behaviour that the native apps should close:

| Gap | Detail |
|---|---|
| Empty list at cold start | The in-memory list starts empty even though a copy is in local storage. Until trigger 2 completes, a Company role sees access-denied views and a reduced menu. The stored copy is read in only two places (`.../add_guard/logic/guard_list_bloc.dart:105`, `.../ticket_conversation/logic/ticket_conversation_cubit.dart:138`). Native: load the stored list into memory at start, then refresh. |
| Socket handlers lost after re-login | Logout clears every socket listener (`mobile/lib/src/data/services/socket_client_service.dart:79-83`), but the flag that prevents double registration is never reset (`main_navigation_bloc.dart:43-51`). After logging out and in again without restarting the app, `roleUpdated`, `forceLogout`, `notificationCount` and `notification` are no longer handled. Derived from the code; UNVERIFIED at runtime. Native: register handlers on every connect. |
| No event on role reassignment | See the table above. Native: keep triggers 2 and 3. |
| Permission request sent for the wrong account types | The employee list requests the permission list without checking the account type (`.../add_guard/guard_list_view.dart:60-64`). For a Company (3) or Site supervisor (8) the server answers 406 with the text `Access denied. Required roles: [SUB_ADMIN, COMPANY_ROLE], but your role is: …`, and the generic handler shows that text as an error. Derived from the code; UNVERIFIED at runtime. Native: request the list only for type 4. |

### 6.4 Checking in the user interface

All checks reduce to one rule (`P/components/permission_guard.dart:42-81`):

```
allowed(key) = accountType != 4  OR  rolePermissionList contains key
```

Forms used in the code:

| Form | Behaviour | Where |
|---|---|---|
| `PermissionGuard(permissionKey: k, title, child)` | If not allowed, shows a page with the title and the access-denied view instead of the child. | 12 screens, mostly add/edit forms: add task, employee entry, assign guard, create shifting, apply leave, add instruction, role & permission, add staff, add role, update complaint, complaint details, add site |
| `PermissionGuard(permissionKeys: [k1, k2], …)` | Allowed when **any** key is present. | `role_permission_view.dart:27-31` |
| Inline `!isSupervisor || rolePermissionList.contains(k)` | Decides list visibility (`canView`), detail access, and each action button. | Most list screens |
| Menu filtering | Rows removed from the profile and settings menus (section 5). | `profile_view.dart:553-625`, `settings_view.dart:344-372` |
| `context.hasRolePermission(k)` | Helper with the same rule. Defined but not used anywhere. | `permission_guard.dart:74-81` |

The access-denied view (`AccessDeniedView`, `P/components/empty_view.dart:61-150`) shows the title "Access Denied", the text "You do not have permission to access this screen. Please contact your administrator for permission.", and a back button when the page can be popped.

The usual meaning of the suffixes, as used by the screens:

| Suffix | What the screen does with it |
|---|---|
| `_list` | The module's menu row and list screen. Without it the list screen shows the access-denied view. Add buttons usually require both `_list` and `_add`. |
| `_view` | Opening one record's detail screen from the list. |
| `_add` | The add button and the add form (form wrapped in `PermissionGuard`). |
| `_update` | The edit button, the edit form, and status switches. |
| `_delete` | The delete action. |
| module-specific verbs | For example `leave_status_update` (approve or reject), `penalty_review`, `asset_assign`, `incident_report_assign`, `supervisor_employee_changes_password`. |

Example, employee list (`P/ui/profile/options/add_guard/guard_list_view.dart:90-210`): list needs `employee_list`; opening details needs `employee_view`; the add button needs `employee_add` and `employee_list`; edit and the status switch need `employee_update`; delete needs `employee_delete`; reset password needs `supervisor_employee_changes_password`. The add or edit form itself is guarded again with `employee_add` or `employee_update` (`.../guard_entry/guard_entry_view.dart:130-131`).

When a server call is refused (406), the generic error handler shows the server's message as an error message (`mobile/lib/src/app/bloc_observer.dart:100-123`).

### 6.5 Every `RolePermissionEnum` value

Source: `enum.dart:1194-1370`. 171 values. The raw value is the string compared with the server list.

Column "Backend":

- "route guard (n)" = the key appears in n `checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: [...] })` lists in `backend/src`.
- "other reference" = the key appears as a string elsewhere in backend code (a helper or a controller check).
- "**none**" = the key does not appear in backend code at all. It may still exist as a database row, in which case it only affects the client. UNVERIFIED whether each such key exists in the production database.

| # | Enum case | Raw value | enum.dart line | Where the app checks it (path under `mobile/lib/src/presentation/`, `file:lines`) | Backend |
|---|---|---|---|---|---|
| 1 | `companyDashboard` | `company_dashboard` | 1195 | `ui/home/security/home_view.dart`:469 | other reference: `utils/helper/roleHelper.ts` |
| 2 | `companyProfileView` | `company_profile_view` | 1196 | `ui/profile/profile_view.dart`:271 | route guard (3) |
| 3 | `companyProfileUpdate` | `company_profile_update` | 1197 | `ui/profile/options/edit_profile/edit_profile_view.dart`:207,621,771,1066 | route guard (2) |
| 4 | `companyChangesPassword` | `company_changes_password` | 1198 | **not referenced in the app** | route guard (1) |
| 5 | `companySettingView` | `company_setting_view` | 1199 | `ui/settings/settings_view.dart`:351; `ui/settings/option/company_settings/company_settings_view.dart`:64 | route guard (2) |
| 6 | `companySettingUpdate` | `company_setting_update` | 1200 | `ui/settings/option/company_settings/company_settings_view.dart`:65 | route guard (1) |
| 7 | `employeeTypeList` | `employee_type_list` | 1201 | `ui/profile/profile_view.dart`:565; `ui/profile/options/create_guard_type/create_guard_type_view.dart`:72,76 | route guard (5) |
| 8 | `employeeTypeAdd` | `employee_type_add` | 1202 | `ui/profile/options/create_guard_type/create_guard_type_view.dart`:75 | route guard (1) |
| 9 | `employeeTypeUpdate` | `employee_type_update` | 1203 | `ui/profile/options/create_guard_type/create_guard_type_view.dart`:77 | route guard (2) |
| 10 | `employeeTypeDelete` | `employee_type_delete` | 1204 | `ui/profile/options/create_guard_type/create_guard_type_view.dart`:78 | route guard (1) |
| 11 | `employeeList` | `employee_list` | 1205 | `ui/profile/profile_view.dart`:559; `ui/profile/options/add_guard/guard_list_view.dart`:98,99; `ui/profile/options/add_guard/logic/guard_list_bloc.dart`:105; `ui/home/security/home_view.dart`:297 | route guard (10) |
| 12 | `employeeView` | `employee_view` | 1206 | `ui/profile/options/add_guard/guard_list_view.dart`:100 | route guard (1) |
| 13 | `employeeAdd` | `employee_add` | 1207 | `ui/profile/options/add_guard/guard_list_view.dart`:97; `ui/profile/options/add_guard/guard_entry/guard_entry_view.dart`:131 | route guard (1) |
| 14 | `employeeUpdate` | `employee_update` | 1208 | `ui/profile/options/add_guard/guard_list_view.dart`:194,204; `ui/profile/options/add_guard/guard_entry/guard_entry_view.dart`:131 | route guard (5) |
| 15 | `employeeChangePassword` | `employee_change_password` | 1209 | **not referenced in the app** | **none** |
| 16 | `employeeDelete` | `employee_delete` | 1210 | `ui/profile/options/add_guard/guard_list_view.dart`:199 | route guard (2) |
| 17 | `siteList` | `site_list` | 1211 | `ui/profile/profile_view.dart`:557; `ui/profile/options/penalties/penalty_list_view.dart`:164; `ui/profile/options/create_site_list/create_site_list_view.dart`:73,239; `ui/home/security/home_view.dart`:294 | route guard (7) |
| 18 | `siteView` | `site_view` | 1212 | `ui/profile/options/create_site_list/create_site_list_view.dart`:74 | route guard (1) |
| 19 | `siteAdd` | `site_add` | 1213 | `components/permission_guard.dart`:23; `ui/profile/options/create_site_list/create_site_list_view.dart`:238; `ui/profile/options/create_site_list/add_site/add_site_view.dart`:71 | route guard (1) |
| 20 | `siteUpdate` | `site_update` | 1214 | `ui/profile/options/create_site_list/create_site_list_view.dart`:137; `ui/profile/options/create_site_list/add_site/add_site_view.dart`:71 | route guard (2) |
| 21 | `siteDelete` | `site_delete` | 1215 | `ui/profile/options/create_site_list/create_site_list_view.dart`:134 | route guard (1) |
| 22 | `siteQr` | `site_qr` | 1216 | **not referenced in the app** | route guard (2) |
| 23 | `shiftingList` | `shifting_list` | 1217 | `ui/profile/profile_view.dart`:561; `ui/profile/options/shifting_list/shifting_list_view.dart`:82,228; `ui/home/security/home_view.dart`:299 | route guard (5) |
| 24 | `shiftingAdd` | `shifting_add` | 1218 | `ui/profile/options/shifting_list/shifting_list_view.dart`:227; `ui/profile/options/shifting_list/create_shifting/create_shifting_screen.dart`:131 | route guard (1) |
| 25 | `shiftingUpdate` | `shifting_update` | 1219 | `ui/profile/options/shifting_list/shifting_list_view.dart`:158; `ui/profile/options/shifting_list/create_shifting/create_shifting_screen.dart`:131 | route guard (2) |
| 26 | `shiftingDelete` | `shifting_delete` | 1220 | `ui/profile/options/shifting_list/shifting_list_view.dart`:154 | route guard (1) |
| 27 | `instructionList` | `instruction_list` | 1221 | `ui/profile/profile_view.dart`:612; `ui/profile/options/instruction/company/company_instruction_view.dart`:89,221 | route guard (5) |
| 28 | `instructionAdd` | `instruction_add` | 1222 | `ui/profile/options/instruction/company/company_instruction_view.dart`:220; `ui/profile/options/instruction/company/add_instruction/add_instruction_view.dart`:85 | route guard (1) |
| 29 | `instructionUpdate` | `instruction_update` | 1223 | `ui/profile/options/instruction/company/company_instruction_view.dart`:161; `ui/profile/options/instruction/company/add_instruction/add_instruction_view.dart`:85 | route guard (2) |
| 30 | `instructionDelete` | `instruction_delete` | 1224 | `ui/profile/options/instruction/company/company_instruction_view.dart`:156 | route guard (1) |
| 31 | `schedulingList` | `scheduling_list` | 1225 | `ui/profile/profile_view.dart`:584,801; `ui/profile/options/assign_guard/schedule_list_view.dart`:53,132,432; `ui/home/security/home_view.dart`:298 | route guard (7) |
| 32 | `schedulingAdd` | `scheduling_add` | 1226 | `ui/profile/options/assign_guard/schedule_list_view.dart`:431; `ui/profile/options/assign_guard/add_schedule/assign_guard_view.dart`:108 | route guard (1) |
| 33 | `schedulingUpdate` | `scheduling_update` | 1227 | `ui/profile/options/assign_guard/schedule_list_view.dart`:135; `ui/profile/options/assign_guard/add_schedule/assign_guard_view.dart`:108 | route guard (3) |
| 34 | `schedulingDelete` | `scheduling_delete` | 1228 | `ui/profile/options/assign_guard/schedule_list_view.dart`:251 | route guard (1) |
| 35 | `leavePolicyList` | `leave_policy_list` | 1229 | `ui/profile/profile_view.dart`:589,833; `ui/settings/option/leave_policy/leave_policy_view.dart`:65,74; `ui/settings/option/leave_policy/details/leave_policy_details_view.dart`:85 | route guard (9) |
| 36 | `leavePolicyUpsert` | `leave_policy_upsert` | 1230 | `ui/settings/option/leave_policy/leave_policy_view.dart`:64; `ui/settings/option/leave_policy/details/leave_policy_details_view.dart`:84,429 | route guard (6) |
| 37 | `policyCreateList` | `policy_create_list` | 1231 | `ui/profile/options/policy/company/company_policy_view.dart`:24; `ui/settings/settings_view.dart`:26 | **none** |
| 38 | `policyList` | `policy_list` | 1232 | `ui/profile/options/policy/company/company_policy_view.dart`:25; `ui/settings/settings_view.dart`:27 | **none** |
| 39 | `policyListAlt` | `policy_List` | 1233 | `ui/profile/options/policy/company/company_policy_view.dart`:26; `ui/settings/settings_view.dart`:28 | route guard (1) |
| 40 | `addPolicy` | `add_policy` | 1234 | `ui/profile/options/policy/company/company_policy_view.dart`:80 | route guard (1) |
| 41 | `editPolicy` | `edit_policy` | 1235 | `ui/profile/options/policy/company/company_policy_view.dart`:81 | route guard (1) |
| 42 | `deletePolicy` | `delete_policy` | 1236 | `ui/profile/options/policy/company/company_policy_view.dart`:82 | route guard (1) |
| 43 | `policyStatus` | `policy_status` | 1237 | `ui/profile/options/policy/company/company_policy_view.dart`:85 | route guard (1) |
| 44 | `policyStatusAlt` | `status_policy` | 1238 | `ui/profile/options/policy/company/company_policy_view.dart`:86 | **none** |
| 45 | `leaveList` | `leave_list` | 1239 | `ui/profile/profile_view.dart`:588,824,842; `ui/profile/options/leave/company/company_leave_screen.dart`:40,115,317; `ui/profile/options/leave/widgets/leave_approval_action_helper.dart`:108; `ui/home/security/home_view.dart`:296 | route guard (5) |
| 46 | `leaveView` | `leave_view` | 1240 | `ui/profile/options/leave/company/company_leave_screen.dart`:203 | route guard (1) |
| 47 | `leaveAdd` | `leave_add` | 1241 | `ui/profile/options/leave/apply_leave/apply_leave_screen.dart`:87; `ui/profile/options/leave/company/company_leave_screen.dart`:316 | other reference: `controllers/attendance/leaveController.ts` |
| 48 | `leaveUpdate` | `leave_update` | 1242 | `ui/profile/options/leave/company/widget/widget.dart`:153; `ui/profile/options/leave/widgets/leave_approval_action_helper.dart`:109 | route guard (1) |
| 49 | `leaveStatusUpdate` | `leave_status_update` | 1243 | `ui/profile/options/leave/leave_details/leave_details_screen.dart`:124; `ui/profile/options/leave/company/widget/widget.dart`:597 | route guard (2) |
| 50 | `payrollSettingList` | `payroll_setting_list` | 1244 | `ui/profile/profile_view.dart`:564; `ui/profile/options/company_payroll/payroll_list_view.dart`:80,85,201 | route guard (17) |
| 51 | `payrollSettingAdd` | `payroll_setting_add` | 1245 | `ui/profile/options/company_payroll/payroll_list_view.dart`:84 | route guard (1) |
| 52 | `payrollSettingUpdate` | `payroll_setting_update` | 1246 | `ui/profile/options/company_payroll/payroll_list_view.dart`:145 | route guard (1) |
| 53 | `payrollSettingHistoryList` | `payroll_setting_history_list` | 1247 | `ui/profile/options/company_payroll/payroll_list_view.dart`:87 | route guard (1) |
| 54 | `payrollSummary` | `payroll_summary` | 1248 | `ui/profile/options/company_payroll/payroll_list_view.dart`:142 | route guard (3) |
| 55 | `payrollRelease` | `payroll_release` | 1249 | `ui/profile/options/company_payroll/payroll_list_view.dart`:200 | route guard (15) |
| 56 | `taskMainList` | `task_main_list` | 1250 | `ui/profile/profile_view.dart`:562; `ui/profile/options/task/task_list_view.dart`:97,164,249; `ui/profile/options/task/task_list_tab_body.dart`:58; `ui/home/security/home_view.dart`:300 | route guard (5) |
| 57 | `taskMainAdd` | `task_main_add` | 1251 | `ui/profile/options/task/task_list_view.dart`:163,248; `ui/profile/options/task/add_task/add_task_view.dart`:70 | other reference: `controllers/task/taskController.ts` |
| 58 | `taskMainUpdate` | `task_main_update` | 1252 | `ui/profile/options/task/task_list_tab_body.dart`:184; `ui/profile/options/task/add_task/add_task_view.dart`:70 | other reference: `controllers/task/taskController.ts` |
| 59 | `taskMainDelete` | `task_main_delete` | 1253 | `ui/profile/options/task/task_list_tab_body.dart`:179 | route guard (1) |
| 60 | `taskScheduledList` | `task_scheduled_list` | 1254 | `ui/profile/options/task/widgets/widgets.dart`:75 | route guard (3) |
| 61 | `taskScheduledDelete` | `task_scheduled_delete` | 1255 | `ui/profile/options/task/task_details/widgets/widgets.dart`:83 | route guard (1) |
| 62 | `availabilitySettingView` | `availability_setting_view` | 1256 | `ui/settings/settings_view.dart`:347 | route guard (2) |
| 63 | `availabilitySettingUpdate` | `availability_setting_update` | 1257 | `ui/settings/option/availability_setting/availability_setting_view.dart`:66 | route guard (1) |
| 64 | `holidaySettingView` | `holiday_setting_view` | 1258 | `ui/settings/settings_view.dart`:350; `ui/settings/option/holiday_setting/holiday_list_view.dart`:60,61 | route guard (2) |
| 65 | `holidaySettingUpdate` | `holiday_setting_update` | 1259 | `ui/settings/option/holiday_setting/holiday_list_view.dart`:59,107 | route guard (1) |
| 66 | `commonSettingView` | `common_setting_view` | 1260 | `ui/settings/settings_view.dart`:349; `ui/settings/option/common_setting/common_setting_view.dart`:64,65 | route guard (3) |
| 67 | `commonSettingUpdate` | `common_setting_update` | 1261 | `ui/settings/option/common_setting/common_setting_view.dart`:63 | route guard (1) |
| 68 | `graceSettingView` | `grace_setting_view` | 1262 | `ui/settings/settings_view.dart`:353; `ui/settings/option/attendance_grace/attendance_grace_settings_view.dart`:37 | route guard (6) |
| 69 | `graceSettingUpdate` | `grace_setting_update` | 1263 | `ui/settings/option/attendance_grace/attendance_grace_settings_view.dart`:29 | route guard (9) |
| 70 | `selfieReminderSettingView` | `selfie_reminder_setting_view` | 1264 | `ui/settings/settings_view.dart`:352; `ui/settings/option/selfie_reminder_settings/selfie_reminder_settings_screen.dart`:39,72 | route guard (2) |
| 71 | `selfieReminderSettingUpdate` | `selfie_reminder_setting_update` | 1265 | `ui/settings/option/selfie_reminder_settings/selfie_reminder_settings_screen.dart`:73 | route guard (1) |
| 72 | `leaveSettingView` | `leave_setting_view` | 1266 | `ui/settings/settings_view.dart`:348 | route guard (2) |
| 73 | `leaveSettingUpdate` | `leave_setting_update` | 1267 | `ui/settings/option/leave_setting/leave_setting_view.dart`:61,73,94 | route guard (1) |
| 74 | `visitorList` | `visitor_list` | 1268 | `ui/profile/profile_view.dart`:563; `ui/profile/options/visitor/company/company_visitor_list_view.dart`:92 | route guard (3) |
| 75 | `visitorDelete` | `visitor_delete` | 1269 | `ui/profile/options/visitor/company/company_visitor_list_view.dart`:167 | route guard (1) |
| 76 | `attendanceList` | `attendance_list` | 1270 | `ui/profile/profile_view.dart`:578,868; `ui/profile/options/attendance/company/company_attendance_view.dart`:109; `ui/profile/options/company_payroll/manage_payslips/options/payroll_penalty_list/payroll_penalty_list_view.dart`:195 | route guard (3) |
| 77 | `attendanceDelete` | `attendance_delete` | 1271 | `ui/profile/options/attendance/company/view_info/widget/widget.dart`:131 | other reference: `utils/helper/attendancePermissionHelper.ts` |
| 78 | `attendanceUpsertManual` | `attendance_upsert_manual` | 1272 | `ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart`:86; `ui/profile/options/attendance/company/view_info/widget/widget.dart`:162 | other reference: `utils/helper/attendancePermissionHelper.ts` |
| 79 | `attendanceApprovalList` | `attendance_approval_list` | 1273 | `ui/profile/profile_view.dart`:579,878; `ui/profile/options/attendance_approval/attendance_approval_list_view.dart`:226; `ui/profile/options/attendance_approval/attendance_approval_detail_view.dart`:181 | route guard (2) |
| 80 | `attendanceApprovalAdd` | `attendance_approval_add` | 1274 | `ui/profile/options/attendance/company/view_info/widget/widget.dart`:192; `ui/profile/options/attendance_approval/attendance_approval_list_view.dart`:227; `ui/profile/options/attendance_approval/attendance_approval_detail_view.dart`:182 | route guard (2) |
| 81 | `manualEntryList` | `manual_entry_list` | 1275 | `ui/profile/profile_view.dart`:580,890; `ui/profile/options/manual_entry/manual_entry_detail_view.dart`:178; `ui/profile/options/manual_entry/manual_entry_list_view.dart`:271 | route guard (2) |
| 82 | `manualEntryAdd` | `manual_entry_add` | 1276 | `ui/profile/options/manual_entry/manual_entry_detail_view.dart`:179; `ui/profile/options/manual_entry/manual_entry_list_view.dart`:272 | route guard (2) |
| 83 | `complaintList` | `complaint_list` | 1277 | `ui/profile/profile_view.dart`:560; `ui/profile/options/complaint/complaint_list_view.dart`:124,428 | route guard (6) |
| 84 | `complaintViewDetails` | `complaint_view_details` | 1278 | `ui/profile/options/complaint/complaint_list_view.dart`:238; `ui/profile/options/complaint/complaint_details/complaint_details_view.dart`:44 | route guard (1) |
| 85 | `complaintReply` | `complaint_reply` | 1279 | `ui/profile/options/complaint/complaint_flow.dart`:53; `ui/profile/options/complaint/update_complaint/update_complaint_view.dart`:64 | route guard (2) |
| 86 | `complaintDelete` | `complaint_delete` | 1280 | **not referenced in the app** | route guard (1) |
| 87 | `supervisorRoleList` | `supervisor_role_list` | 1281 | `ui/profile/profile_view.dart`:608; `ui/profile/options/role_permission/role_permission_view.dart`:30,59; `ui/profile/options/role_permission/role_list/role_list_view.dart`:91 | route guard (5) |
| 88 | `supervisorRoleAdd` | `supervisor_role_add` | 1282 | `ui/profile/options/role_permission/role_list/role_list_view.dart`:92; `ui/profile/options/role_permission/role_list/add_role/add_role_view.dart`:60 | route guard (1) |
| 89 | `supervisorRoleUpdate` | `supervisor_role_update` | 1283 | `ui/profile/options/role_permission/role_list/role_list_view.dart`:149,157; `ui/profile/options/role_permission/role_list/add_role/add_role_view.dart`:60 | route guard (2) |
| 90 | `supervisorRoleDelete` | `supervisor_role_delete` | 1284 | `ui/profile/options/role_permission/role_list/role_list_view.dart`:153 | route guard (1) |
| 91 | `supervisorList` | `supervisor_list` | 1285 | `ui/profile/profile_view.dart`:609; `ui/profile/options/role_permission/role_permission_view.dart`:29,40; `ui/profile/options/role_permission/supervisor_list/supervisor_list_view.dart`:75,217 | route guard (5) |
| 92 | `supervisorAdd` | `supervisor_add` | 1286 | `ui/profile/options/role_permission/supervisor_list/supervisor_list_view.dart`:216; `ui/profile/options/role_permission/supervisor_list/add_supervisor/add_supervisor_view.dart`:76 | route guard (1) |
| 93 | `supervisorUpdate` | `supervisor_update` | 1287 | `ui/profile/options/role_permission/supervisor_list/supervisor_list_view.dart`:132; `ui/profile/options/role_permission/supervisor_list/add_supervisor/add_supervisor_view.dart`:76 | route guard (2) |
| 94 | `supervisorDelete` | `supervisor_delete` | 1288 | `ui/profile/options/role_permission/supervisor_list/supervisor_list_view.dart`:129 | route guard (1) |
| 95 | `supervisorSupportTicketList` | `supervisor_support_ticket_list` | 1289 | `ui/settings/option/contact_support/ticket_list/ticket_list_view.dart`:61,355 | route guard (4) |
| 96 | `supervisorSupportTicketSendMessage` | `supervisor_support_ticket_send_message` | 1290 | `ui/notifications/notifications_screen.dart`:1059; `ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_cubit.dart`:144; `ui/settings/option/contact_support/ticket_list/ticket_list_view.dart`:406 | other reference: `utils/helper/supportTicketHelper.ts`, `routes/supportTicket/supportTicketRoutes.ts` |
| 97 | `supervisorSupportTicketViewChat` | `supervisor_support_ticket_view_chat` | 1291 | `ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart`:158; `ui/settings/option/contact_support/ticket_list/ticket_list_view.dart`:399,422 | other reference: `utils/helper/supportTicketHelper.ts`, `routes/supportTicket/supportTicketRoutes.ts` |
| 98 | `supervisorSupportTicketClose` | `supervisor_support_ticket_close` | 1292 | `ui/notifications/notifications_screen.dart`:1067; `ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_cubit.dart`:150; `ui/settings/option/contact_support/ticket_list/ticket_list_view.dart`:413 | other reference: `routes/supportTicket/supportTicketRoutes.ts` |
| 99 | `supervisorSupportTicketAdd` | `supervisor_support_ticket_add` | 1293 | **not referenced in the app** | **none** |
| 100 | `companyCmsPageView` | `company_cms_page_view` | 1294 | `ui/settings/settings_view.dart`:354; `ui/settings/option/legal/legal_data_view.dart`:36; `ui/settings/option/legal/legal_data_details.dart`:94; `ui/settings/option/legal/add_legal_data/add_legal_data_view.dart`:99 | route guard (2) |
| 101 | `companyCmsUpdate` | `company_cms_update` | 1295 | `ui/settings/option/legal/add_legal_data/add_legal_data_view.dart`:109 | route guard (1) |
| 102 | `sosList` | `sos_list` | 1296 | `ui/profile/profile_view.dart`:566; `ui/sos/alert_history/alert_history_view.dart`:68; `ui/sos/alert_history/alert_details/alert_details_view.dart`:140 | route guard (3) |
| 103 | `supervisorEmployeeChangesPassword` | `supervisor_employee_changes_password` | 1297 | `ui/profile/options/add_guard/guard_list_view.dart`:210 | route guard (1) |
| 104 | `supervisorSiteChangesPassword` | `supervisor_site_changes_password` | 1298 | `ui/profile/options/create_site_list/create_site_list_view.dart`:141 | route guard (1) |
| 105 | `supervisorSupervisorChangesPassword` | `supervisor_supervisor_changes_password` | 1299 | `ui/profile/options/role_permission/supervisor_list/supervisor_list_view.dart`:137 | route guard (1) |
| 106 | `employeeAvailabilityList` | `employee_availability_list` | 1300 | `ui/profile/profile_view.dart`:585,810; `ui/home/security/home_view.dart`:89,166,197,443,522; `ui/employee_availability/employee_availability_view.dart`:88 | **none** |
| 107 | `supervisorCompanyChangesPassword` | `supervisor_company_changes_password` | 1301 | **not referenced in the app** | **none** |
| 108 | `adminChangesPassword` | `admin_changes_password` | 1302 | **not referenced in the app** | other reference: `routes/user/authRoutes.ts` |
| 109 | `employeeListNotes` | `employee_list_notes` | 1303 | `ui/profile/profile_view.dart`:619; `ui/profile/options/employee_notes/employee_notes_view.dart`:43,175,186 | **none** |
| 110 | `addNotes` | `add_notes` | 1304 | `ui/profile/profile_view.dart`:620 | **none** |
| 111 | `editNotes` | `edit_notes` | 1305 | `ui/profile/profile_view.dart`:621 | **none** |
| 112 | `deleteNotes` | `delete_notes` | 1306 | `ui/profile/profile_view.dart`:622 | **none** |
| 113 | `penaltyList` | `penalty_list` | 1307 | `ui/profile/profile_view.dart`:568,915; `ui/profile/options/attendance/company/company_attendance_hub_view.dart`:187; `ui/profile/options/penalties/penalty_list_view.dart`:156; `ui/profile/options/penalties/task_penalty_list_view.dart`:100; `ui/home/security/home_view.dart`:308 | route guard (5) |
| 114 | `penaltyView` | `penalty_view` | 1308 | `ui/profile/options/penalties/penalty_detail_view.dart`:144; `ui/profile/options/penalties/penalty_list_view.dart`:157 | route guard (2) |
| 115 | `penaltyReview` | `penalty_review` | 1309 | `ui/profile/options/penalties/penalty_detail_view.dart`:148; `ui/profile/options/penalties/widgets/penalty_helpers.dart`:125 | route guard (7) |
| 116 | `penaltyAdd` | `penalty_add` | 1310 | `ui/profile/options/attendance/company/company_attendance_hub_view.dart`:192; `ui/profile/options/penalties/penalty_list_view.dart`:159 | route guard (2) |
| 117 | `penaltyOptionList` | `penalty_option_list` | 1311 | `ui/profile/profile_view.dart`:601; `ui/profile/options/penalties/penalty_options/penalty_option_list_view.dart`:32,101; `ui/profile/options/penalties/penalty_options/add_penalty_option_view.dart`:32 | route guard (1) |
| 118 | `penaltyOptionAdd` | `penalty_option_add` | 1312 | `ui/profile/options/penalties/penalty_options/penalty_option_list_view.dart`:102; `ui/profile/options/penalties/penalty_options/add_penalty_option_view.dart`:34 | route guard (1) |
| 119 | `penaltyOptionUpdate` | `penalty_option_update` | 1313 | `ui/profile/options/penalties/penalty_options/penalty_option_list_view.dart`:103; `ui/profile/options/penalties/penalty_options/add_penalty_option_view.dart`:35 | route guard (2) |
| 120 | `incidentReportList` | `incident_report_list` | 1314 | `ui/profile/profile_view.dart`:567; `ui/profile/options/incident_report/incident_report_list_view.dart`:110 | route guard (2) |
| 121 | `incidentReportEdit` | `incident_report_edit` | 1315 | **not referenced in the app** | **none** |
| 122 | `incidentReportDelete` | `incident_report_delete` | 1316 | **not referenced in the app** | **none** |
| 123 | `incidentReportAssign` | `incident_report_assign` | 1317 | `ui/profile/options/incident_report/incident_report_list_view.dart`:116; `ui/profile/options/incident_report/widgets/widgets.dart`:245 | route guard (1) |
| 124 | `incidentReportHistory` | `incident_report_history` | 1318 | `ui/profile/options/incident_report/incident_report_list_view.dart`:119 | route guard (1) |
| 125 | `incidentReportAddEditResponse` | `incident_report_add_edit_responce` | 1319 | `ui/profile/options/incident_report/incident_report_list_view.dart`:114; `ui/profile/options/incident_report/widgets/widgets.dart`:243 | route guard (2) |
| 126 | `accountDeleteRequestList` | `account_delete_req_list` | 1320 | `ui/profile/profile_view.dart`:595; `ui/profile/options/account_delete_request/account_delete_request_list_view.dart`:251 | route guard (1) |
| 127 | `accountDeleteRequestApproveReject` | `account_delete_req_approve_reject` | 1321 | `ui/profile/options/account_delete_request/account_delete_request_list_view.dart`:253 | **none** |
| 128 | `profileUpdateRequestList` | `view_request_profile_list` | 1322 | `ui/profile/profile_view.dart`:592; `ui/settings/option/profile_update_requests/profile_update_requests_screen.dart`:39,132; `ui/settings/option/profile_update_requests/profile_update_request_details_screen.dart`:653 | route guard (3) |
| 129 | `profileUpdateRequestManage` | `request_profile_status_action` | 1323 | `ui/settings/option/profile_update_requests/profile_update_request_details_screen.dart`:718 | route guard (1) |
| 130 | `newsCreateList` | `news_create_list` | 1324 | `ui/profile/profile_view.dart`:769; `ui/settings/option/news/news_list_view.dart`:75 | route guard (1) |
| 131 | `editNews` | `edit_news` | 1325 | `ui/settings/option/news/news_list_view.dart`:77 | route guard (1) |
| 132 | `deleteNews` | `delete_news` | 1326 | `ui/settings/option/news/news_list_view.dart`:78 | route guard (1) |
| 133 | `addNews` | `add_news` | 1327 | `ui/settings/option/news/news_list_view.dart`:76 | route guard (1) |
| 134 | `newsStatus` | `status_news` | 1328 | `ui/settings/option/news/news_list_view.dart`:79 | route guard (1) |
| 135 | `announcementCreateList` | `announcement_create_list` | 1329 | `ui/profile/profile_view.dart`:770; `ui/settings/option/announcement/announcement_list_view.dart`:75 | route guard (1) |
| 136 | `addAnnouncement` | `add_announcement` | 1330 | `ui/settings/option/announcement/announcement_list_view.dart`:76 | route guard (1) |
| 137 | `editAnnouncement` | `edit_announcement` | 1331 | `ui/settings/option/announcement/announcement_list_view.dart`:77 | route guard (1) |
| 138 | `deleteAnnouncement` | `delete_announcement` | 1332 | `ui/settings/option/announcement/announcement_list_view.dart`:78 | route guard (1) |
| 139 | `announcementStatus` | `status_announcement` | 1333 | `ui/settings/option/announcement/announcement_list_view.dart`:80 | route guard (1) |
| 140 | `companySendEmailList` | `company_send_email_list` | 1334 | `ui/settings/settings_view.dart`:301; `ui/settings/option/send_email/send_email_list_view.dart`:72 | route guard (2) |
| 141 | `companySendEmailAdd` | `company_send_email_add` | 1335 | `ui/settings/option/send_email/send_email_list_view.dart`:73 | route guard (2) |
| 142 | `companySendNotificationList` | `company_send_notification_list` | 1336 | `ui/settings/settings_view.dart`:292; `ui/settings/option/send_notification/send_notification_list_view.dart`:72 | route guard (2) |
| 143 | `companySendNotificationAdd` | `company_send_notification_add` | 1337 | `ui/settings/option/send_notification/send_notification_list_view.dart`:74 | route guard (3) |
| 144 | `assetList` | `asset_list` | 1338 | `ui/profile/profile_view.dart`:604,957; `ui/profile/options/assets/asset_list/asset_list_view.dart`:150 | route guard (2) |
| 145 | `assetView` | `asset_view` | 1339 | `ui/profile/options/assets/asset_list/asset_list_view.dart`:163; `ui/profile/options/assets/asset_list/asset_details_view.dart`:176; `ui/profile/options/assets/asset_list/widgets/asset_helpers.dart`:24 | route guard (1) |
| 146 | `assetAdd` | `asset_add` | 1340 | `ui/profile/options/assets/asset_list/asset_list_view.dart`:152 | route guard (2) |
| 147 | `assetUpdate` | `asset_update` | 1341 | `ui/profile/options/assets/asset_list/asset_list_view.dart`:154; `ui/profile/options/assets/asset_list/asset_details_view.dart`:166 | route guard (2) |
| 148 | `assetDelete` | `asset_delete` | 1342 | `ui/profile/options/assets/asset_list/asset_list_view.dart`:157; `ui/profile/options/assets/asset_list/asset_details_view.dart`:169 | route guard (1) |
| 149 | `assetAssign` | `asset_assign` | 1343 | `ui/profile/options/assets/asset_list/asset_list_view.dart`:155,162; `ui/profile/options/assets/asset_list/asset_details_view.dart`:167,175 | route guard (3) |
| 150 | `assetCategoryList` | `asset_category_list` | 1344 | `ui/profile/profile_view.dart`:605,966; `ui/profile/options/assets/asset_category/asset_category_list_view.dart`:76 | route guard (1) |
| 151 | `assetCategoryAdd` | `asset_category_add` | 1345 | `ui/profile/options/assets/asset_category/asset_category_list_view.dart`:77 | route guard (1) |
| 152 | `assetCategoryUpdate` | `asset_category_update` | 1346 | `ui/profile/options/assets/asset_category/asset_category_list_view.dart`:78 | route guard (2) |
| 153 | `deliveryList` | `delivery_list` | 1347 | `ui/profile/profile_view.dart`:615,931; `ui/profile/options/delivery/delivery_list_view.dart`:114; `ui/home/security/home_view.dart`:311 | **none** |
| 154 | `deliveryView` | `delivery_view` | 1348 | `ui/profile/options/delivery/delivery_details_view.dart`:122; `ui/profile/options/delivery/delivery_list_view.dart`:115 | **none** |
| 155 | `deliveryTypeList` | `delivery_type_list` | 1349 | `ui/profile/profile_view.dart`:616,940; `ui/profile/options/delivery/types/delivery_type_list_view.dart`:76; `ui/home/security/home_view.dart`:314 | **none** |
| 156 | `deliveryTypeAdd` | `delivery_type_add` | 1350 | `ui/profile/options/delivery/types/delivery_type_list_view.dart`:77 | **none** |
| 157 | `deliveryTypeUpdate` | `delivery_type_update` | 1351 | `ui/profile/options/delivery/types/delivery_type_list_view.dart`:78 | **none** |
| 158 | `siteSupervisorList` | `site_supervisor_list` | 1352 | `ui/profile/profile_view.dart`:558; `ui/profile/options/penalties/penalty_list_view.dart`:165; `ui/profile/options/site_supervisor/site_supervisor_form_view.dart`:84,85; `ui/profile/options/site_supervisor/site_supervisor_details_view.dart`:122; `ui/profile/options/site_supervisor/site_supervisor_list_view.dart`:84,89,94,102; `ui/home/security/home_view.dart`:295 | route guard (6) |
| 159 | `siteSupervisorView` | `site_supervisor_view` | 1353 | `ui/profile/options/site_supervisor/site_supervisor_details_view.dart`:128; `ui/profile/options/site_supervisor/site_supervisor_list_view.dart`:102 | route guard (1) |
| 160 | `siteSupervisorAdd` | `site_supervisor_add` | 1354 | `ui/profile/options/site_supervisor/site_supervisor_form_view.dart`:85; `ui/profile/options/site_supervisor/site_supervisor_list_view.dart`:89 | route guard (1) |
| 161 | `siteSupervisorUpdate` | `site_supervisor_update` | 1355 | `ui/profile/options/site_supervisor/site_supervisor_form_view.dart`:84; `ui/profile/options/site_supervisor/site_supervisor_details_view.dart`:133; `ui/profile/options/site_supervisor/site_supervisor_list_view.dart`:94 | route guard (3) |
| 162 | `siteSupervisorDelete` | `site_supervisor_delete` | 1356 | `ui/profile/options/site_supervisor/site_supervisor_list_view.dart`:98 | route guard (1) |
| 163 | `siteSupervisorChangesPassword` | `site_supervisor_changes_password` | 1357 | `ui/profile/options/site_supervisor/site_supervisor_list_view.dart`:107 | route guard (1) |
| 164 | `peerVerificationList` | `peer_verification_list` | 1358 | `ui/profile/profile_view.dart`:569; `ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart`:24 | other reference: `utils/helper/permissionSeeder.ts`, `utils/helper/peerVerificationHelper.ts`, `routes/peerVerification/peerVerificationRoutes.ts` |
| 165 | `peerVerificationView` | `peer_verification_view` | 1359 | `ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart`:56 | other reference: `utils/helper/permissionSeeder.ts`, `routes/peerVerification/peerVerificationRoutes.ts` |
| 166 | `peerVerificationAdd` | `peer_verification_add` | 1360 | `ui/profile/options/add_guard/guard_list_view.dart`:90; `ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart`:32 | other reference: `utils/helper/permissionSeeder.ts`, `routes/peerVerification/peerVerificationRoutes.ts` |
| 167 | `peerVerificationUpdate` | `peer_verification_update` | 1361 | `ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart`:40 | other reference: `utils/helper/permissionSeeder.ts`, `routes/peerVerification/peerVerificationRoutes.ts` |
| 168 | `peerVerificationClose` | `peer_verification_close` | 1362 | `ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart`:48 | other reference: `utils/helper/permissionSeeder.ts`, `routes/peerVerification/peerVerificationRoutes.ts` |
| 169 | `expireDocumentNotification` | `expire_document_notification` | 1363 | `ui/profile/options/add_guard/guard_list_view.dart`:93 | route guard (1) |
| 170 | `missedSelfieList` | `missed_selfie_list` | 1364 | `ui/profile/profile_view.dart`:598; `ui/profile/options/missed_selfie_actions/missed_selfie_actions_view.dart`:41 | route guard (1) |
| 171 | `missedSelfieSend` | `missed_selfie_send` | 1365 | `ui/profile/options/missed_selfie_actions/selfie_reminder_flow.dart`:105 | route guard (1) |

### 6.6 Differences between the client enum and the backend

| Finding | Detail |
|---|---|
| Client keys with no backend occurrence (19) | `employee_change_password`, `policy_create_list`, `policy_list`, `status_policy`, `supervisor_support_ticket_add`, `employee_availability_list`, `supervisor_company_changes_password`, `employee_list_notes`, `add_notes`, `edit_notes`, `delete_notes`, `incident_report_edit`, `incident_report_delete`, `account_delete_req_approve_reject`, `delivery_list`, `delivery_view`, `delivery_type_list`, `delivery_type_add`, `delivery_type_update`. The client hides screens by them; the server does not enforce them by name. |
| Backend key missing from the client enum (1) | `guard_list`, used by the employee-group routes (`backend/src/routes/guard/guardGroupRoutes.ts:18,30,54`). The client has `employee_list` instead. A Company role would need `guard_list` on the role for those calls. |
| Two spellings for one permission | Policy list: `policy_list` and `policy_List` (capital L). The server uses `policy_List` (`route guard (1)`); the client accepts either, plus `policy_create_list`. Policy status: `policy_status` and `status_policy`; the server uses `policy_status`. Keep the exact spellings. |
| Misspelling that is part of the contract | `incident_report_add_edit_responce` (not "response"). |
| Client enum values never referenced by the app (9) | `companyChangesPassword`, `employeeChangePassword`, `siteQr`, `complaintDelete`, `supervisorSupportTicketAdd`, `supervisorCompanyChangesPassword`, `adminChangesPassword`, `incidentReportEdit`, `incidentReportDelete`. Three of them are enforced by the server and therefore matter: `company_changes_password` (change own password), `site_qr`, `complaint_delete`. |

---

## 7. Language switching

### 7.1 Languages

`Language` enum, `P/logic/localization/localization_state.dart:16-21`. Display order is the same everywhere.

| Case | `languageCode` | `nativeName` (shown in pickers) | Direction | Flag asset in the settings picker |
|---|---|---|---|---|
| `english` | `en` | English | left-to-right | `LanguageIcons.english` |
| `arabic` | `ar` | العربية | right-to-left | `LanguageIcons.uae` |
| `hindi` | `hi` | हिन्दी | left-to-right | `LanguageIcons.india` |
| `urdu` | `ur` | اردو | right-to-left | `LanguageIcons.pak` |

Translation files: `mobile/lib/src/localization/arb/intl_en.arb`, `intl_ar.arb`, `intl_hi.arb`, `intl_ur.arb`.

### 7.2 Initial language

1. At start the app reads `language_code` from local storage (`P/logic/localization/localization_bloc.dart:13-42`).
2. The reader returns `en` when nothing is stored (`mobile/lib/src/data/repository/common_repository.dart:53-55`). Because of that default, the device language listed as the second candidate is never reached. **A fresh install always starts in English**, whatever the device language is.
3. The language stored on the server for the user (`language` in the profile) is **not** applied to the app after sign-in. The app language is a per-device setting.

### 7.3 Changing the language

Two places change it:

| Place | What happens | Reference |
|---|---|---|
| Intro screen language menu | Applies the language and saves `language_code`. No server call (not signed in). | `P/ui/intro_view/intro_view.dart:161-167` |
| Settings → Language (`/home/language`, title "Change Language") | A radio list of the four languages. Selecting one: (1) saves `language_code`; (2) applies the language; (3) sends `PUT /user/update-personal-profile` with body `{ "language": "<code>" }`; (4) on success updates the cached user object. There is no "Save" button and no confirmation. Errors from step 3 go to the generic error handler; the language stays changed locally. | `P/ui/settings/option/language/language_view.dart:60-68`, `.../language/logic/language_bloc.dart:20-24`, `mobile/lib/src/data/repository/user_repository.dart:119-197` |

### 7.4 When it takes effect and how direction follows

1. The change is immediate. The app root rebuilds with the new locale; no restart and no re-login (`mobile/lib/src/app/security_saas_app.dart:62`, `84`).
2. Layout direction is not set by app code. It follows the locale: Arabic and Urdu lay out right-to-left, English and Hindi left-to-right. In `mobile/lib/src/presentation` there are 211 uses of direction-aware layout values (start/end) and 53 uses of fixed left/right values, plus 19 explicit direction overrides; whether a fixed value is intended has to be checked per screen in the screen specs.
3. One deliberate exception: the top row of the intro screen is forced left-to-right (`intro_view.dart:111-112`).
4. Text that was already fetched from the server in the old language is not refetched automatically.
5. Side effect in the Flutter app: about 3 seconds after a language change the navigation stack is reset to the shell (see 9.4, item 2). The Language screen closes by itself. This is accidental.

### 7.5 What is sent to the server

| What | Where | Server use |
|---|---|---|
| Header `lang: <code>` on every API request | `mobile/lib/src/data/services/network/interceptors.dart:94` | Selects the language of server messages. The server reads only this header (`backend/src/i18n/i18n.ts:32-39`); supported `en`, `ar`, `hi`, `ur`, fallback `en`. Also used to localise some data, for example permission names in the role editor (`backend/src/controllers/permission/permissionController.ts:87-112`). |
| Header `Accept-Language: <code>` on the token refresh call only (that call does **not** send `lang`) | `interceptors.dart:166-176` | Not read by the server; the refresh response is always in English. |
| Body field `language` on `PUT /user/update-personal-profile` | 7.3 | Stored on the user (`backend/src/controllers/user/profileController.ts:159-189`). Allowed: `en`, `ar`, `hi`, `ur`; anything else returns 400 `validation.lang_invalid`. Used to pick the language of pushes and emails sent to that user (for example `backend/src/controllers/sendNotification/sendNotificationController.ts:377`). |

Two more headers go out with every request and are listed here because they are set in the same place: `type: 1` and `timezone: <device time zone name>` (`interceptors.dart:88-89`).

Consequence of 7.2 and 7.5: the server-side `language` is only updated when the user picks a language in Settings while signed in. A user who chose Arabic on the intro screen, then signed in, has an Arabic app but keeps the old server-side `language` for pushes until they open Settings → Language and choose again. See open questions.

---

## 8. Theme

### 8.1 Modes

| Mode | Supported in code | Reachable from the UI |
|---|---|---|
| Light | yes, and it is the default | yes |
| Dark | yes | yes |
| System (follow the device) | The state holder and storage accept it (`mobile/lib/src/theme/theme_bloc.dart:22-25`, `34-42`; `mobile/lib/src/data/services/local_storage_service.dart:129-140`) | **No.** The only control is a "Dark Mode" switch that writes Dark or Light (`P/ui/settings/settings_view.dart:204-225`). Nothing ever writes `system`. |

### 8.2 Controls

Settings → "Change Theme" expands in place (`settings_view.dart:157-232`):

1. Four accent swatches (60 × 60, rounded). Tapping one applies it at once. The selected swatch shows a check mark.

   | Key stored | Swatch colour (`P/resources/colors.dart:24-29`) | Resulting primary colour |
   |---|---|---|
   | `themeBlue` (default; the name is historical) | `#D3D3D3` light grey | `#3D3D3D` in both modes. A swatch brighter than luminance 0.45 is replaced by this dark neutral (`P/resources/theme.dart:36-43`, `66-68`). |
   | `themeGreen` | `#86C06A` | `#86C06A` |
   | `themeRed` | `#B6507A` | `#B6507A` |
   | `themeYellow` | `#E1983D` | `#E1983D` |

2. A "Dark Mode" switch. On = Dark, off = Light.

The full colour schemes for light and dark are in `P/resources/theme.dart:40-90` and belong to the design-system spec.

### 8.3 Persistence

| Value | Storage key | Values | Default | Read |
|---|---|---|---|---|
| Mode | `theme_mode` | `light`, `dark`, `system` | `light` | At process start (`mobile/lib/bootstrap.dart:51`) |
| Accent | `primary_color_key` | `themeBlue`, `themeGreen`, `themeRed`, `themeYellow` | `themeBlue` | At process start (`bootstrap.dart:52`) |

Both are written immediately when changed (`theme_bloc.dart:56`, `65`) and take effect immediately.

**Both are erased by logout** (the store is cleared and only `show_intro`, `language_code` and `notification_status` are restored, `local_storage_service.dart:13-23`). The running app keeps the current look until it is restarted; after a restart it is back to Light with the default accent. This looks unintended. See open questions.

Nothing about the theme is sent to the server.

### 8.4 Text size

The app root disables system text scaling for the whole app (`TextScaler.noScaling`, `security_saas_app.dart:94-99`). The Flutter app ignores the user's accessibility text size. Whether the native apps should honour Dynamic Type and Android font scale is a product decision (see open questions).

---

## 9. Orientation, deep links, back navigation, logout

### 9.1 Orientation

| Platform | Setting | Result |
|---|---|---|
| iOS | `UISupportedInterfaceOrientations` = portrait only (`mobile/ios/Runner/Info.plist`). There is no iPad-specific key. | Portrait only. |
| Android | `MainActivity` has no `android:screenOrientation` (`mobile/android/app/src/main/AndroidManifest.xml`), and the Dart code never sets preferred orientations. Only the image cropper activity is fixed to portrait. | The app rotates freely on Android. Layouts are designed for portrait. |
| Video player | Full-screen video allows all orientations (`P/components/image_video_carousel_view.dart:74`). | — |

Recommendation: lock both native apps to portrait, except full-screen video. On Android the Flutter app also resets navigation 3 seconds after a rotation (9.4, item 2).

### 9.2 Deep links

There are none.

| Check | Finding |
|---|---|
| Android intent filters | Only `MAIN` / `LAUNCHER` (`AndroidManifest.xml`). No custom scheme, no App Links. |
| iOS URL types and associated domains | None in `Info.plist`; `Runner.entitlements` contains only `aps-environment`. |
| Router | `overridePlatformDefaultLocation: true` (`routes.dart:175`), so a start path from the operating system would be ignored anyway. |

The only external entry into a specific screen is a push-notification tap.

### 9.3 Push-notification taps

Handled by `NotificationHelper.handleNotificationTap` (`mobile/lib/src/core/helper/notification_helper.dart:14-316`), called from the notification state holder (`P/logic/notification/notification_bloc.dart:271-368`) for a tap on a system notification, on a local (foreground) notification, and for the notification that launched the app.

Steps:

1. Read `notificationType` from the payload. Unknown type → nothing happens.
2. Type 100 (local file download finished) → open the downloaded file (`filePath`); stop.
3. If the payload has `notificationId`, first mark that notification as read on the server; navigate only if that call succeeds (`notification_bloc.dart:363-367`, `370-381`).
4. Navigate with a **stack-replacing** jump to an absolute path. The resulting stack is splash → shell → notification list → target, so "back" from the target lands on the notification list.

Payload keys read: `notificationType`, `notificationId`, `userType` (the recipient's account type, as a string), `subject`, `ticketId`, `status`, `senderType`, `attendanceId`, `sosId`, `profileRequestId`, `selfieReminderId`, `complainId` (or `complaintId`), `guardId`, `leaveId`, `incidentReportId`, `taskId`, `deliveryId`, `commonId`, `senderId`, `filePath`. (`announcementId`, `policyId`, `penaltyId` are read but not used for navigation.)

Target per type (numbers are `NotificationType` values, `enum.dart:134-210`). `N/` stands for `/home/notification-screen/`.

| Notification types | Condition | Target | Argument |
|---|---|---|---|
| 1 SOS, 18 SOS response | `sosId` present | `N/alert-details` | `sosId` |
| | else | `/home` | — |
| 2, 3, 26, 45, 46 (task) | recipient is a guard | `N/assign-task-list` | — |
| | else, `taskId` present | `N/task-list/task-details` | `TaskDetailsArgs(id)` |
| | else | `N/task-list` | — |
| 4, 13, 5, 6, 74, 35, 70 (leave) | `leaveId` present | `N/leave/leave-details` | `leaveId` |
| | else | `N/leave` | — |
| 7 scheduling created | — | `N/shift-list` | — |
| 10, 12, 27, 28, 29 (support ticket) | `ticketId` present | `N/ticket-list/ticket-conversation` | `TicketConversationArgument(subject, status, ticketId, userType, isChat)`; `isChat` is true when the recipient is a guard and the status is not closed (0) |
| | else, recipient is guard or site supervisor | `N/ticket-list` | — |
| | else | `N/ticket-list/list` | `senderType` when it is 5 or 8, else nothing (`senderType` is read only for type 29) |
| 11 support ticket reply | — | `N/ticket-list/ticket-conversation` | as above |
| 8, 14, 16, 9, 17, 40, 41 (complaint) | `complainId` present | `N/complaint/complaint-details` | `ComplaintResponseData(id)` |
| | else | `N/complaint` | — |
| 15 selfie reminder / attendance alert, 58 selfie warning | — | `N/selfie-verification` | `SelfieVerificationRouteExtra(attendanceId, selfieReminderId, isWarning: type == 58)` when either id is present |
| 72 selfie needs review, 73 selfie escalated | recipient is 3, 4 or 8 | `N/missed-selfie-actions` | — |
| 19 profile update requested, 22 escalated | `profileRequestId` present | `N/profile-update-request-details` | `{ 'requestId': id }` |
| 20 profile update approved | recipient is a guard | `N/edit-profile` | — |
| | else, id present | `N/profile-update-request-details` | `{ 'requestId': id }` |
| 21 profile update rejected | id present | `N/profile-update-request-details` | `{ 'requestId': id }` |
| | else | `N/edit-profile` | — |
| 23 attendance approval request, 71 escalated | recipient is 3, 4 or 8 | `N/attendance-approval` | — |
| 24 approval granted, 42 rejected | recipient is a guard | `/home` | — |
| 30 manual entry request | recipient is 3 or 4 | `N/manual-entry` | — |
| 31, 32 manual entry approved / rejected | — | no navigation | — |
| 33, 34, 25, 52, 53, 54 (incident report) | `incidentReportId` present | `N/incident-reports/incident-report-details` | `IncidentReportResponseData(id)` |
| | else | `N/incident-reports` | — |
| 37 account delete request, 69 escalated | — | `N/account-delete-requests` | — |
| 38, 39 account delete approved / rejected | — | no navigation | — |
| 50, 51 document expiry | recipient is 3 or 8, `guardId` present | `N/guard-details` | `GuardResponseData(id)` |
| | recipient is any other type | `N/edit-profile` | — |
| 48 custom notification | — | no navigation | — |
| 47 announcement created | recipient is 3 or 4 | `/home/announcements` | — |
| | else | `/home/my-announcements` | — |
| 49 policy posted | recipient is 3 or 4 | `N/policy` | — |
| | else | `N/my-policy` | — |
| 43, 44, 36, 60 (penalty) | recipient is 3, 4 or 8 | `N/attendance-hub` | — |
| | recipient is a guard | `N/attendance-info` — **route not declared**, see 4.7 | `{ 'initialIndex': 0 }` |
| 55, 56, 57 (peer verification) | — | `N/peer-verifications` | — |
| 61 to 68 (delivery) | `deliveryId` present | `N/delivery/delivery-details` | `deliveryId` |
| | else | `N/delivery` | — |
| 59 chat message | `commonId` present | `/home/chat?commonId=…&senderId=…` | query parameters |
| | else | `/home/chat` | — |

Notes:

- The notification list screen (`P/ui/notifications/notifications_screen.dart:786-1040`) maps a tapped row to the same screens with relative pushes under `/home/notification-screen`. The full list behaviour belongs to the notifications spec.
- Value 15 is shared by two enum cases on the client (`attendanceAlert` and `selfieReminder`, `enum.dart:149`, `196`). The lookup returns the first one. Both lead to the same target.
- A tap does not check that a session exists.
- **Cold start from a push is unreliable in the Flutter app.** The splash timer still fires 3 seconds after start and jumps to `/home` (or `/login`), replacing the screen the notification opened. A flag meant to prevent this (`NotificationHelper.isNavigateFromNotification`) is written but never read (`notification_helper.dart:12`, `40`; `P/ui/splash/splash_screen.dart:48`). Derived from the code; UNVERIFIED at runtime. The native apps should finish start-up first and then open the target.

### 9.4 Back navigation

1. **The splash page is under everything.** All routes except `/employee-task-details` are children of `/`, so the stack is always splash → … . The screens that sit directly above the splash therefore block "back":

   | Screen | Back button / back gesture | Reference |
   |---|---|---|
   | Shell (`/home`) | If the selected tab is not Home → select the Home tab. If it is Home → close the app (`SystemNavigator.pop()`; this call does nothing on iOS). | `P/ui/main_view/main_view.dart:50-59` |
   | Login (`/login`) | Close the app (nothing on iOS). | `P/ui/auth/login/login_screen.dart:69-71` |
   | Intro (`/intro`) | Not handled. Android back pops to the splash page, whose timer has already fired, and the user is left on the splash screen. Derived from the code; UNVERIFIED at runtime. | `P/ui/intro_view/intro_view.dart` (no back handler) |

   There is **no "press back twice to exit"**. One back press on the Home tab exits.
2. **The splash timer can fire again.** The timer is started from a lifecycle method that runs whenever something the splash page depends on changes: screen size (rotation on Android), theme, accent colour, language (`splash_screen.dart:33-53`). Since the splash page is alive under every stack, such a change starts a new 3 second timer, after which the splash logic runs again and jumps to `/home` (or `/login`), discarding every screen above the shell. Visible effects: the Language screen closes about 3 seconds after choosing a language; on Android a rotation throws the user back to the shell after 3 seconds, losing any open form. Derived from the code; UNVERIFIED at runtime. Do not reproduce this.
3. **Tabs are not history.** Switching tabs adds nothing to the back stack.
4. **Shifting and Instruction tabs** (company accounts) have no back arrow in tab mode. Their access-denied state has a "Go back" button that selects the Home tab (`P/ui/profile/options/shifting_list/shifting_list_view.dart:84-92`, `P/ui/profile/options/instruction/company/company_instruction_view.dart:93-100`).
5. **Profile menu "Dashboard" row** pops the profile menu (5.1.1).
6. **Selected tab survives logout.** The selected destination lives in an app-wide state holder and is never reset. After logout and a new sign-in in the same process, the shell opens on the tab that was selected before, even when the new account type does not have that tab in its bar (for example a guard landing on the Shifting list). The native apps must reset to Home at sign-in.
7. **Screens that intercept back** to return a result or clean up: leave details returns "changed" to its list (`P/ui/profile/options/leave/leave_details/leave_details_screen.dart:102-107`); the attendance record screen (`.../attendance/company/view_info/view_attendance_info_screen.dart:112`); selfie verification resets its state (`P/ui/qr_attendance/selfie_verification_view.dart:112-117`); chat goes from a conversation back to the inbox before leaving (`P/ui/settings/option/chat/chat_flow_view.dart:88-89`); company settings (`P/ui/settings/option/company_settings/company_settings_view.dart:74-76`). The blocking loading overlay cannot be dismissed with back (`mobile/lib/src/utils/loading_dialog_handler.dart:12`).
8. **A screen pushed without a route.** The "notes and documents" screen for a task is pushed directly from the task detail screen (`P/ui/tasks_logs/tasks/employee_task_details_view.dart:89-92`). Inside it, opening a document first tries the router and falls back to a direct push (`P/ui/tasks_logs/notes_documents/widgets/widgets.dart:205-212`).
9. **Android predictive back** is enabled in the manifest (`android:enableOnBackInvokedCallback="true"`).
10. **iOS swipe-back** works on pushed pages and is disabled on the shell and login pages by the same handlers as in item 1.

### 9.5 Logout and forced logout

#### Manual logout

1. Profile menu → "Logout" → dialog "Logout" / "Are you sure you want to logout?" with a "Logout" button (`P/ui/profile/widgets/profile_widgets.dart:207-223`).
2. The app calls `PATCH /user/auth/log-out?deviceId=<device id>` with a blocking loader (`P/ui/profile/logic/profile_bloc.dart:28-42`, `mobile/lib/src/data/services/api_client_service.dart:130-132`). The server removes this access token from the user's token list and unregisters the push token of that device (`backend/src/controllers/user/authController.ts:716-756`).
3. **If the call fails (for example offline), logout does not happen.** The error is shown and the user stays signed in.
4. On success (`P/ui/profile/profile_view.dart:190-198`):
   1. Jump to `/login`, replacing the whole stack.
   2. Disconnect the socket and remove its listeners.
   3. Clear local state: delete the Firebase messaging token, clear local storage except `show_intro`, `language_code`, `notification_status` (1.5), clear the disposable store, mark the profile state as signed out (`P/logic/user_profile/user_profile_bloc.dart:84-88`, `mobile/lib/src/data/repository/user_repository.dart:208-211`).
5. The intro is not shown again. The language is kept. Theme and accent are lost on the next restart (8.3).

#### Forced logout

Two causes lead to the same sequence:

| Cause | Detection |
|---|---|
| Socket event `forceLogout` with `{ reason }` | `P/logic/main_navigation/main_navigation_bloc.dart:67-71`. The reason text is ignored and not shown. The server sends it when: a password is changed or reset, credentials are edited by a manager, the account, the company or the role is deactivated, the account is deleted, an account-delete request is approved (`backend/src/utils/helper/socketHelper.ts:65-78` and its callers). |
| Any API call ends with an invalid session: HTTP 401 that could not be repaired by a token refresh | `mobile/lib/src/data/services/network/interceptors.dart:141-161` removes both tokens and raises an invalid-session error; the global handler turns it into a forced logout (`mobile/lib/src/app/bloc_observer.dart:88-90`). |

Sequence (`main_navigation_bloc.dart:100-116`, `mobile/lib/src/app/security_saas_app.dart:52-58`, `P/ui/main_view/main_view.dart:28-34`):

1. Show the blocking loader.
2. If a session token is still stored, call the logout endpoint. Failures are ignored.
3. Hide the loader and raise "logout done".
4. The app root and the shell page both react: jump to `/login`, disconnect the socket, clear local state as in manual logout step 4.3.
5. No message explains why the user was signed out.

#### Account inactive (HTTP 403)

Any 403 from the API is treated as "account inactive" (`mobile/lib/src/core/base/repository.dart:37-38`): the message "Your account is currently inactive. Please contact support to reactivate your account or for further assistance" is shown and local state is cleared (`bloc_observer.dart:91-97`). **The app does not navigate to the login screen in this case**, because the router's sign-in redirect is commented out (1.8, rule 3). The user stays on the current screen with no session until the next API call fails with 401 and triggers the forced logout. The native apps should go to the login screen directly. Note that the server also answers 403 for an expired company package, so the text can be wrong.

---

## 10. Screen files not reachable from `routes.dart` (dead-code candidates)

Method: every top-level declaration in `mobile/lib` was indexed (4,177 declarations in 1,118 files). A reference graph was built from identifier use, resolved through imports and exports. Starting from `main()` (which reaches `routes.dart` and through it every routed screen and everything those screens build, show in dialogs or push directly), 4,019 declarations are reachable. The rest were checked by text search. This method cannot see uses through reflection or native code; none were found.

### 10.1 Files under `mobile/lib/src/presentation/ui` in which nothing is reachable

| File (under `P/ui/`) | Declarations | Note |
|---|---|---|
| `common/maintenance/maintenance_screen.dart` | `MaintenanceScreen` | Maintenance mode screen; never shown (1.7). |
| `common/update/update_screen.dart` | `ForceUpdateScreen`, `UpdateAvailableBottomSheet` | Forced update and optional update; never shown (1.7). |
| `common/update/widgets/update_details.dart` | `UpdateDetailView` | Used only by the two above. |
| `settings/option/announcement/view/announcement_view_dialog.dart` | `showAnnouncementViewDialog`, `_AnnouncementViewDialog` | Announcement detail dialog; the function is never called. |
| `settings/option/news/view/news_view_dialog.dart` | `showNewsViewDialog`, `_NewsViewDialog` | News detail dialog; never called. |
| `tasks_logs/logs/logic/logs_bloc.dart` | `LogsBloc` | Never created. |
| `tasks_logs/logs/logic/logs_state.dart` | `LogsState` | Used only by `LogsBloc`. |
| `sos/alert_history/logic/alert_history_state.dart` | `AlertHistoryState` (type alias) | Never referenced. |

### 10.2 Unreachable screen-level widgets inside files that are otherwise used

| Location | Widget | Note |
|---|---|---|
| `P/ui/settings/option/announcement/announcement_list_view.dart:437` | `AnnouncementListScreen` | Marked "Backward Compatible" in a comment; no route builds it. |
| `P/ui/settings/option/news/news_list_view.dart:430` | `NewsListScreen` | Same. |
| `P/ui/profile/options/visitor/company/widget/widget.dart:17`, `204`, `324`, `348` | `CompanyVisitorItemView`, `CompanyVisitorItemShimmer`, `_VisitorRowShimmer`, `_IconTextRowShimmer` | Old visitor list row. |
| `P/ui/profile/options/visitor/security/widgets/widgets.dart:401` | `VisitorRow` | Used only by the dead `CompanyVisitorItemView`. |
| `P/ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/widgets/widgets.dart:94` | `BankBonusOvertimeItemView` | Not built anywhere. |
| `P/ui/profile/options/payslips/payslips_details/widgets/widgets.dart:124` | `PaySlipDetailsRow` | Not built anywhere. |
| `P/ui/settings/option/google_auth/widget/stepper.dart:136` | `AppStepperPrimaryTheme` | Not built anywhere. |

### 10.3 Screens that are routed but that nothing navigates to

These files are referenced by `routes.dart`, so they are not caught by 10.1, but no navigation call ever opens the route (4.6). They are dead in practice.

| Screen file (under `P/ui/`) | Screen | Dead route(s) |
|---|---|---|
| `profile/options/mark_or_note/mark_or_note_view.dart` | `MarkOrNoteView` | `/home/profile/mark-or-note` |
| `profile/options/mark_or_note/add_mark_or_note/add_mark_or_note_view.dart` | `AddMarkOrNoteView` | `…/mark-or-note/add-mark-or-note` |
| `profile/options/payslips/payroll_history/payroll_history_view.dart` | `PayrollHistoryView` | `/home/profile/payslips/payroll-history` |
| `profile/options/company_payroll/release_salary/create_pay_slip/create_pay_slip_view.dart` | `CreatePaySlipView` | `…/release-salary/create-pay-slip` |
| `profile/options/edit_profile/add_mobile_email/add_mobile_email_view.dart` | `AddMobileEmailView` | `/home/profile/edit-profile/add-mobile-email` |
| `profile/options/add_guard/guard_entry/widgets/multi_date_selection_view.dart` | `MultiDateSelectionView` | `…/guard-entry/week-off-selection` (both copies) |
| `settings/option/site_qr_code_view.dart` | `SiteQrCodeView` | `/home/site-qr-code` |
| `settings/option/leave_setting/leave_setting_view.dart` | `LeaveSettingView` | `/home/leave-setting` |
| `settings/option/availability_setting/availability_setting_view.dart` | `AvailabilitySettingView` | `/home/availability-setting` |

Each of these folders also has its own `logic/` and `widgets/` files that become dead with the screen.

Screens that are reached only in another way than their route: `ChangeSchedulePeriodView` (shown as a dialog), `AttachNotesDocumentsView` (pushed directly).

### 10.4 Unreachable non-UI files found by the same pass (for information)

`mobile/lib/src/data/model/attendance_model.dart`, `mobile/lib/src/data/model/menu_item_model.dart`, `mobile/lib/src/data/services/network/response/complaint_details_response.dart`, `mobile/lib/src/data/services/network/response/permission_list_response.dart`, `mobile/lib/src/presentation/components/marquee_list.dart`, `mobile/lib/src/presentation/components/constraints.dart` (used only by the dead update screen), `mobile/lib/src/utils/connectivity_helper.dart`, and the three `P/logic/app_version/` files in the sense that the state holder is registered but never used (1.7).

---

## 11. Where the product documentation and the code disagree

Code wins. These are the differences found in the two sections relevant to this document (panels, and roles and permissions).

| # | Product documentation says | Code does |
|---|---|---|
| 1 | "The mobile app refuses an Admin and a Sub Admin." | The client refuses every type except 3, 4, 5, 8, so Site Management (6) is refused too. The server refuses only Admin and Sub Admin, and only by User-Agent (1.3). |
| 2 | Site supervisor and guard settings contain "My news, My announcements, … chat". | My News, My Announcements and Chat are rows of the **profile menu**, not of Settings (5.1.2, 5.1.3). Settings has: two-factor, My Policy, Leave Policy (guard, conditional), Language, Change Password, Change Theme, Support, Give Feedback, Legal. |
| 3 | Guard Home lists "Apply leave". | The guard Home has six buttons: Tasks & logs, Incident report, Visitor log, Chat, Assets, Delivery. Leave is in the profile menu. |
| 4 | Guard profile menu has "Notes". | The row is labelled "Mark or Note" and opens the employee-notes screen. The site supervisor and company rows are labelled "Notes". |
| 5 | "The Add role button is not on the company web list and not on the phone list." | The phone role list has an add button for the Company, and for a Company role with `supervisor_role_add` (`P/ui/profile/options/role_permission/role_list/role_list_view.dart:92`, `220-234`). |
| 6 | "If they are signed in and that role's permissions change, the open session reloads." | True when a role is edited (`roleUpdated`). When a staff member is moved to a different role, no event is sent (6.3). After a logout and re-login in the same app run, the event is no longer handled (6.3, UNVERIFIED at runtime). |
| 7 | Company role sign-in: "the session keeps that role's permission names." | On mobile the names are fetched separately with `GET /role/permission-list` and are empty for a moment after every cold start (6.3). |
| 8 | Company staff are called "Supervisor" on company screens. | The staff list title key `supervisorList` reads "Member List" in English. Code names still say supervisor (0.1). |
| 9 | Every server action "asks the server again" for the role. | True unless the request carries `isPermission=true`, which skips the check. The mobile app sends it on 20 API methods (6.2). |

---

## 12. Notes for the two native implementations

These are recommendations that follow from the findings above. They are not descriptions of the Flutter app.

### 12.1 Both platforms

| Topic | Recommendation |
|---|---|
| Start-up | No fixed 3 second wait is needed. Decide the first screen from stored state (intro flag, session) as soon as it is read. Keep the order of rules in 1.1 step 6. |
| Account types | Model the type as an enum with raw values 1, 2, 3, 4, 5, 6, 8. Accept sign-in only for 3, 4, 5, 8, and store the session only after that check. |
| Shell | Four tabs chosen by account type (3.2). Reset to Home at every sign-in. Decide deliberately whether tabs keep their state (Flutter does not). |
| Navigation | Use typed destinations with typed arguments instead of path strings. One screen definition per feature screen; the 62 document-viewer routes become one destination. Keep result passing for pickers and for "saved, please reload". |
| Push targets | Implement the table in 9.3 as a pure function from payload to destination, executed after start-up has finished. Fix the two missing targets in 4.7. |
| Permissions | One store holding the set of keys, loaded from disk at start, refreshed by the triggers in 6.3, observable by every screen. One function `allowed(key)`. Keep the exact key strings, including `policy_List` and `incident_report_add_edit_responce`. Call the permission endpoint only for type 4. |
| Socket | Register `forceLogout`, `roleUpdated`, `notificationCount`, `notification` on every (re)connect. Send the bare access token in the `authorization` header of the socket handshake (no `Bearer` prefix; `backend/src/socket/socketHandler.ts:12`). |
| Logout | Same sequence as 9.5. On 403 go to login directly. Decide whether theme and accent survive logout. |
| Language | Four languages, right-to-left for `ar` and `ur`, applied without restart, stored per device, sent as the `lang` header on every request including token refresh. |
| Request headers | `lang`, `type: 1`, `timezone`, `Authorization: Bearer <token>` on every call (networking spec). |

### 12.2 iOS (SwiftUI, iOS 17 minimum, Liquid Glass)

| Topic | Note |
|---|---|
| Shell | `TabView` for the four tabs. In the Flutter app pushed screens cover the bottom bar; with a `NavigationStack` inside each tab, hide the tab bar on pushed screens to match, or accept the platform default and tell the product owner. |
| Liquid Glass | The glass APIs exist only on iOS 26 and later. The app must run on iOS 17, so every glass effect needs an availability check with a material-based fallback for iOS 17 to 25. On iOS 26 the system tab bar and navigation bar adopt the glass look by themselves when built with the current SDK; the custom Flutter bar (solid primary colour, 70 points high, label only on the selected tab) should not be copied pixel for pixel. Exact API names are to be confirmed against the SDK in use. |
| Right-to-left | SwiftUI mirrors layouts from the locale. Changing the language inside the app at runtime needs the locale and layout direction to be injected into the environment at the root; an app restart must not be required (7.4). |
| Back | No programmatic exit on iOS. The shell and login screens are roots; nothing to do for "back closes the app". |
| Orientation | Portrait only, as today. |
| User-Agent | `URLSession` does not send `okhttp`, `ReactNative` or `Dart`, so the server's "no admin in the app" check does not apply (1.3). Keep the client allow-list. |
| Text size | Flutter ignores Dynamic Type. Decide before building screens (open question). |

### 12.3 Android (Kotlin, Jetpack Compose)

| Topic | Note |
|---|---|
| Shell | Material 3 `NavigationBar` with four items, single activity, one navigation graph. |
| Back | Home tab + back closes the app; another tab + back selects Home (9.4). Predictive back is already enabled in the Flutter manifest. |
| Orientation | Lock to portrait (the Flutter app does not, and misbehaves on rotation). |
| Right-to-left | `android:supportsRtl="true"` and per-app locale so that the in-app language choice does not need a restart. |
| User-Agent | OkHttp's default User-Agent contains `okhttp`, so the server treats the app like the old one for the Admin check. A Guard is refused only for browser-like agents; do not send a User-Agent containing `Mozilla`, `Chrome` or `Safari`. |
| Storage | Session tokens in encrypted storage, not plain preferences. |

---

## 13. Open questions for the product owner

| # | Question | Why it is open |
|---|---|---|
| 1 | Do the native apps need a version check with forced update, and a maintenance mode? | The Flutter app has the screens and logic but never runs them, and the server has no version endpoint (1.7). The store links are empty. |
| 2 | Should Site Management (6) stay out of the mobile apps? | The client refuses it; leftover code suggests it was once planned (2.4). |
| 3 | Should the server refuse Admin and Sub Admin in the app by an explicit client identifier instead of the User-Agent? | The current check does not match a native iOS client (1.3). |
| 4 | The two-factor sign-in endpoint does not verify the password. Is a server fix planned? | `backend/src/controllers/user/authController.ts:328-433`. The client sends the password, the server ignores it. |
| 5 | Is it accepted that requests with `isPermission=true` skip the server permission check? | For those calls the client is the only gate (6.2). |
| 6 | Language: should a fresh install start in the device language, and should the server-side `language` be synchronised at sign-in? | Today it always starts in English, and the server value changes only from Settings (7.2, 7.5). |
| 7 | After choosing a language, should the user stay on the Language screen? | Today the screen closes after about 3 seconds by accident (9.4). |
| 8 | Theme: offer "follow the device"? Should theme and accent survive logout? | "System" exists in code but has no control; both values are erased by logout (8.1, 8.3). |
| 9 | Should the apps honour the system text size (Dynamic Type, Android font scale)? | The Flutter app switches it off globally (8.4). |
| 10 | Should Android be locked to portrait? | iOS is; Android is not, and rotation resets navigation (9.1, 9.4). |
| 11 | Should manual logout work offline? | Today it is blocked when the server call fails (9.5). |
| 12 | Should a forced logout tell the user why? | The server sends a reason; the app ignores it (9.5). |
| 13 | Confirm that the routed-but-unreachable screens are out of scope: Mark or Note, payroll history, create pay slip, add mobile/email, week-off selection, site QR code, leave setting, availability setting. | 4.6 and 10.3. |
| 14 | For a Company role, should "Change Password" and "Language" be hidden when the role lacks `company_changes_password` or `company_profile_update`? | The rows are always shown; the server refuses with 406 (5.2). |
| 15 | Do the 19 permission keys that the server code never names exist in the production database (for example `delivery_list`, `employee_availability_list`, `employee_list_notes`)? | If they do not exist, a Company role can never see those menu rows (6.6). UNVERIFIED. |
| 16 | Role list on the phone: keep the "add role" button? | Code has it, the product documentation says it should not exist (section 11, item 5). |
| 17 | Are deep links (App Links, Universal Links) wanted? | None exist today (9.2). |
| 18 | On iOS, may pushed screens keep the tab bar visible (platform convention)? May tabs keep their state? | The Flutter app covers the bar and rebuilds tabs on every switch (3.1). |
