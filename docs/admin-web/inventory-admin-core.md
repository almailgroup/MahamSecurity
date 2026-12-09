# Inventory: Admin Core (Admin panel)

Area: what the Admin (userType 1) and Sub Admin (userType 2) see and do in the web admin panel. Covers sign-in and own account, the app shell (menu, navbar, badges), the dashboard, companies, packages, roles and sub admins, account delete requests (shown in the menu as "Employee activation requests"), and the admin "Common Setting" page.

Source: Next.js portal `portal/` and API `backend/` at commit `187463aa` (branch `main`). Read on 2026-12-09.

This file says what exists, how big it is, what it depends on and what is unusual. It does not transcribe JSX. Read the portal files for layout detail.

## How to read this file

- Portal paths are relative to `portal/src/`. Pages live under `app/[lng]/[webUser]/(mainLayout)/` and `app/[lng]/[webUser]/(authLayout)/`. Routes are written without the prefix: `/company` means `/{lng}/admin/company`.
- One portal serves three panels. The route segment `webUser` is `admin`, `company` or `site`. This file covers only `webUser = admin`.
- Server calls live in `actions/*.ts`. They are Next "use server" functions. Each wraps one API call and returns `{status: 2, error, errorCode}` on failure. API paths come from `security/axios.ts` (`ADMIN_API_URL`, `AUTH_API_URL`) and are relative to the API base URL. The server really spells the guard prefix `/gaurd`.
- Backend paths are relative to `backend/src/`.
- Account types (`UserType`): Admin = 1, Sub Admin = 2, Company = 3, Company Role = 4, Guard (employee) = 5, Site Management = 6, Site Supervisor = 8.
- "Client gate" is what the portal checks (menu, route guard, buttons). "Server gate" is `JwtAuth([...types])` plus `checkUserPermissionMiddleware` on the route.
- Naming trap. The menu group "Employee activation requests" (`employee-activation-requests`, translation key `employee_activation_request.*`) is the **account delete request** screen. Its English label is "Account Delete Request". Items 7 and 8 of the brief are one feature, section 7.
- "Doc" is the owner's product documentation, `docs/product/maham-product-documentation.md`. Where it disagrees with code, code wins and the difference is listed.
- UNVERIFIED marks something that could not be confirmed from code.
- Out of scope here (another helper): news, announcements, send notification, send email, notes, policies, support tickets, chat inbox, feedbacks, incident types, CMS, SOS, the notifications inbox page. A third helper covers networking, encryption, tokens, uploads, sockets, push and i18n plumbing. They appear only in the menu table.

## Facts that apply to every feature here

1. Who signs in. ADMIN and SUB_ADMIN both sign in at `/{lng}/admin/auth/login`. The portal sends `loginUserType = 1`. The server (`checkLoginUserType` in `controllers/user/authController.ts`) lets loginUserType 1 match only ADMIN and SUB_ADMIN. A company account cannot sign in on the admin path and the reverse.
2. ADMIN passes every client check by user type. SUB_ADMIN is checked against a list of permission names kept in the zustand store `context/PermissionProvider` (`permissions[]`).
3. Loading permissions. The list comes from GET `/role/permission-list` (own role's permission names). It is fetched after login, after 2FA login, by `context/MiddlewareProvider.tsx`, and again when the socket event `roleUpdated` arrives. Bug: every caller stores the result only when it is non-empty. If an admin removes all permissions from a role, the sub admin keeps the old list on the client until they sign out.
4. Route guard. `helpers/routeConfiguration.ts` (`routeArray`) plus `context/MiddlewareProvider.tsx`. For SUB_ADMIN each route lists `permissionName[{admin: [...]}]`. All keys are needed unless the entry sets `differentMatch` (then any one). A failed check redirects to `/permission_denied` (`components/common/PermissionDenied.tsx`). `/dashboard`, `/permission_denied`, `/google_authenticator` and `/notification` are always open. ADMIN passes on user type alone.
5. Server permission check. `checkUserPermissionMiddleware` (`middlewares/userPermission.ts`) checks only SUB_ADMIN and COMPANY_ROLE. ADMIN always passes. It needs all listed keys unless the route passes `true` as the second argument (then any one). A denied request gets HTTP 406 with `permission.module_access_denied`. A sub admin with no role gets 401 `role.role_not_found`.
6. The bypass flag. The middleware skips the check entirely when the query has `isPermission=true`. The portal itself sends it on: the dashboard company table (GET `/company/get-company`), the package dropdown (GET `/package/get-package`), the role dropdown (GET `/role/list`) and the permission list (GET `/permission/list`). Any signed-in sub admin can read those lists by adding the flag. This is a security gap. See open question 1.
7. Permission catalogue. The admin permission rows live only in the database (`models/permissionModel.ts`, type 1 = admin, type 2 = company; each row has `permissionName` and `showName` / `moduleName` in en, ar, hi and ur). The only seeder in code, `utils/helper/permissionSeeder.ts` (run from `server.ts`), inserts about 20 **company** permissions only. The Doc says 218 permissions are seeded at start, 62 of them admin. That seed is not in this code. The full admin catalogue is UNVERIFIED. Section 6.3 lists every admin key the code uses.
8. Lists. All lists use `components/common/tables/DataTable.tsx` (TanStack table). Default page size 10 with a page-size selector, a search box and server paging. The "ID" column is a row number (`formatTableRowIndex`), not a database id. The status filter is All / Active / Inactive (`isActive` 1 / 2). Server sort is newest first (`createdAt` desc) unless noted.
9. Forms use Formik with zod through `createZodValidator` (`lib/validation.ts`). Schemas live in `validation/validations.ts`. Server validation errors come back as HTTP 422 `{error: {field: message}}`. `handleApiError(response, setFieldError)` puts them under the fields.
10. Server validators are zod files in `utils/validations/**`, wired with `validation("name")` (`utils/validations/validateRequest.ts`). They check `req.body` but do not replace it, so fields the validator does not know still reach the controller.
11. Confirmations use sweetalert2 (`Swal`). The API call runs inside `preConfirm`. A second Swal shows success or error. Other feedback uses react-toastify toasts that show the server `message`.
12. Status toggles. `isActive` 1 = active, 2 = inactive. Toggle endpoints take only the id and flip the value on the server.
13. Changing another account's password is one shared modal, `components/common/guard/ChangePasswordModal.tsx`. Steps: (a) it loads the caller's profile (GET `/user/get-profile`) to read `google2faStatus`. (b) If 2FA is off, it explains and links to `/google_authenticator`; the flow stops. (c) If 2FA is on, it asks for the authenticator code, POST `/user/auth/google-2fa-verify` `{otp}`. (d) New and confirm password (8–20 characters with lower, upper, digit and special), POST `/user/auth/reset-user-password` `{userId, newPassword, confirmPassword}`. The server refuses when the caller has no 2FA (`auth.2fa_required_for_password_reset`) but does not ask for a fresh code, so step (c) is a client-only gate. The target user is logged out everywhere. ADMIN and SUB_ADMIN cannot use it on Guard, Site Supervisor or Company Role accounts, nor on themselves.
14. Search. Several server searches build `new RegExp(userInput)` without escaping (role list, account delete list, package title uniqueness, sub admin email uniqueness). Characters like `(`, `+`, `*` break or widen the search.
15. Realtime. Socket events used by these screens: `notificationCount` (bell number), `notification` (invalidates the sidebar badge query and some lists), `roleUpdated` (reloads permissions), `forceLogout`. Plumbing is the third helper's scope.
16. Languages: en, ar, hi, ur (ne and ta exist but are disabled in the dropdown). Labels come from `i18n/locales/<lng>/translation.json`, which is the fallback namespace for every page. Hardcoded English is listed per feature.
17. Uploads (profile and company images) go through `uploadS3File` and `generateS3Thumbnail`. Plumbing is the third helper's scope.

---

## 1. Sign-in and own account

### Purpose

Admin and sub admin sign in, recover a password, turn Google Authenticator 2FA on or off, view and edit their own profile, change their own password, switch language and theme, and sign out. A sub admin can also ask for their own account to be deleted.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Admin | Everything below except "delete my account" | user type |
| Sub Admin | Sign-in, recovery, 2FA, language, theme and sign out always. Profile tab: `admin_profile_view`; edit controls: `admin_profile_update`. Change password tab: `admin_changes_password`. Delete account: always | menu "Settings": any of `admin_profile_view`, `admin_changes_password`, `smtp_view`; route `/settings` same rule (any) |

Server gates: GET `/user/get-profile` needs `admin_profile_view` for SUB_ADMIN. PUT `/user/update-personal-profile` needs `admin_profile_view` + `admin_profile_update`. POST `/user/auth/change-password` needs `admin_changes_password`. 2FA, logout and the account delete request have no permission check.

### Admin vs company (same screens, different rules)

| Item | Admin / Sub Admin | Company (reference only) |
| --- | --- | --- |
| Login URL | `/admin/auth/login`, loginUserType 1 | `/company/auth/login`, loginUserType 3 |
| Package check at login | none | inactive or expired package blocks login (`middlewares/checkCompanyPackage.ts`) |
| Mobile app user agents | blocked for ADMIN and SUB_ADMIN (okhttp, React Native, Dart) | allowed |
| Settings tabs | Profile, Change password | also Company setting and QR tabs |
| Delete my account | SUB_ADMIN only; ADMIN has no button and the server refuses ADMIN | yes, request goes to admin |
| Give Feedback (user menu) | SUB_ADMIN only | yes |

### Screens and files

| Screen | Route | Files |
| --- | --- | --- |
| Login | `/auth/login` | `app/.../(authLayout)/auth/login/page.tsx`, `components/pages/auth/login-form.tsx` |
| 2FA code at login | same route, second step | `app/.../(authLayout)/auth/login/google2fa.tsx` |
| Forgot password | `/auth/forgot-password` | `components/pages/auth/forgot-password.tsx` |
| OTP check | `/auth/otp-verification?token=` | `components/pages/auth/otp-verification.tsx` |
| Reset password | `/auth/reset-password?token=` | `components/pages/auth/reset-password.tsx` |
| Settings (profile, change password) | `/settings` | `components/common/settings/Setting.tsx`, `AccountSetting.tsx`, `ChangePassword.tsx` |
| Google Authenticator | `/google_authenticator` | `components/common/google-authenticator/` (`GoogleAuthentication.tsx`, `StepFirst`…`StepFour`, `GoogleAuthenticatorModal.tsx`) |

### Login

- Toggle between email and mobile. Language dropdown and light/dark switch sit on every auth page.
- The browser gets a device id from FingerprintJS: `deviceId = "admin-" + visitorId`.
- Body: `{email | mobile, password, type (2 email, 1 mobile), deviceId, loginUserType: 1}` to POST `/user/auth/login`.
- Server order: find user by email or mobile → user type matches loginUserType → not an app user agent (admin types) → user active → role active (status 2 gives `role.role_inactive`) → password → (company types: package check) → if 2FA is on, reply with message `2fa_enable` and stop.
- Otherwise the server issues an access and a refresh token, stores them in Redis under the user id, logs user activity, and returns `{accessToken, refreshToken, user{_id, name, email, mobile, profileImage, userType, roleId, google2faStatus}}`.
- The portal stores both tokens in a cookie named by `cookieKeyName(webUser)` (secure, SameSite strict, lifetime from env `NEXT_PUBLIC_COOKIE_EXPIRE_TIME_HR`), saves the user in `useAuthStore`, loads permissions for a sub admin, shows a toast and goes to `/dashboard`.
- Opening the login page clears the forgot-password cookie and the stored user.

| Field | Client | Server | Disagreement |
| --- | --- | --- | --- |
| Email | valid email, required | required for type 2 | none |
| Mobile | 8–16 characters | 8–20 | client stricter |
| Password | at least 1 character | required | none |

### 2FA code at login

- Shown when login answers `2fa_enable`. Six boxes; submits by itself at 6 digits.
- POST `/user/auth/google2fa-login` `{otp, email | mobile, type, deviceId, loginUserType, pushToken}`. Success continues as a normal login.
- Oddity: the 2FA login does not put `deviceId` into the token payload; the normal login does. Logout by device may then miss this session (UNVERIFIED effect).
- Hardcoded English: "Google Authenticator", "Enter your authenticator code", "Submit".

### Forgot password, OTP, reset

- Forgot: email or mobile, POST `/user/auth/forgot-password` `{type, email | mobile, loginUserType}` (rate limited). The portal stores `{verifyType, type}` in the forgot-password cookie and goes to `otp-verification?token=`.
- OTP: four boxes, submits at 4 digits. POST `/user/auth/verify-otp` `{otp, token, verifyType, type, loginUserType}`. Resend after a 60 second timer: POST `/user/auth/resend-otp` `{preToken, type, loginUserType}`. Server: OTP must be 4 digits; resend needs only `preToken`.
- Reset: new and confirm password (client 8–20 with lower, upper, digit and special; confirm must match). POST `/user/auth/reset-password` `{password, confirmPassword, token, type, loginUserType}`. Server rule UNVERIFIED (expected to match).
- Hardcoded English: "Failed to resend OTP".
- Probable bug: after a successful reset the page calls `router.push("auth/login")`, a relative path, from `/auth/reset-password`. That resolves to `/auth/auth/login`. The other auth pages use `login`.

### Google Authenticator (2FA setup)

- Route `/google_authenticator`, also reached from the user menu ("Authenticator"). New users start with `google2faStatus = 2` (off).
- When off: a four-step wizard. 1 Download the app (store links). 2 Scan the QR code (PUT `/user/auth/generate-google-2fa` returns `data_url` and `secret`). 3 Show the backup key. 4 Enable: modal asks for a code, PUT `/user/auth/google-2fa-check` `{otp}`.
- When on: a switch turns it off through the same modal and endpoint. Turning off clears the stored secret.
- 2FA is needed before the admin can change any other user's password (Fact 13).

### Profile (Settings, tab 1)

- Shows name, email (read only, "Change" button), mobile (read only, "Change" button) and the avatar. Edit controls appear for ADMIN or `admin_profile_update`.
- Load: GET `/user/get-profile`. Also returns `has2faSecret`, `is2faInconsistent` and `notificationCount`.
- Save: PUT `/user/update-personal-profile` `{name, profileImage, language?, emailToken?, mobileToken?}`.
- Change email or mobile: POST `/user/send-otp-old-cred` `{type}` sends a code to the current address → `VerifyOtpModal` → `NewEmailModal` or `NewMobileModal` → POST `/user/change-credential` `{type, email | mobile, token}` sends a code to the new address → verify → the returned token is kept as `emailToken` / `mobileToken` → Save. Both calls are rate limited. The server applies the new email or mobile only with a valid token (verifyType 3).
- Avatar: jpeg, jpg, png or webp, up to 5 MB, uploaded to the `profile` folder with a thumbnail.

| Field | Client | Server | Disagreement |
| --- | --- | --- | --- |
| Name | letters and spaces, 2–50 | no validator on this route | server accepts anything |
| Mobile (new) | 8–16 | checked in the change-credential flow | UNVERIFIED limits |
| Avatar | type and 5 MB | none | – |

- Hardcoded English: "File size should not exceed 5 MB", "Please select only jpeg, jpg, png, webp file".
- The Email SMTP tab is commented out in `Setting.tsx`, but `smtp_view` still opens the Settings menu item and route. A sub admin with only `smtp_view` lands on an empty Settings page.

### Change password (Settings, tab 2)

- Fields: current, new, confirm. Client: current required; new 8–20 with lower, upper, digit and special, and different from current; confirm must match.
- POST `/user/auth/change-password` `{currentPassword, newPassword, confirmPassword}`. Server: 8–20 with the same complexity (its regex lower bound says 6, but the min 8 rule wins). Other sessions of the user are removed from Redis.

### Language and theme

- `components/common/SwitchLanguage.tsx` in the navbar and on auth pages. The choice is kept in the cookie `admin-i18next` and saved to the server with PUT `/user/update-personal-profile` `{language}` (en, ar, hi, ur). Errors are ignored.
- Bug: a sub admin without `admin_profile_view` + `admin_profile_update` gets a 406 on that save, silently. Their notification language stays as it was.
- Theme: light or dark (`next-themes`, `ModeSwitch`). Kept in the browser only.

### Sign out

- User menu "Sign out" → Swal confirm → PATCH `/user/auth/log-out?deviceId=`. The server removes that device's token from Redis and unsubscribes push.
- The client always shows a success toast, clears the stored user, goes to the login page and disconnects the socket, even if the call failed. Hardcoded fallback text "Logout failed. Please try again.".

### Delete my account (Sub Admin only)

- A "Delete Account" button at the bottom of the sidebar (`components/layout/Menu.tsx`). Shown for SUB_ADMIN (and company and site types), never for ADMIN.
- `modals/DeleteAccountConfirmModal.tsx`: the user must type DELETE (input is forced to upper-case letters).
- POST `/user/account-delete-request` with no reason (the server accepts an optional `accountDeleteReason`). A sub admin's request goes to every ADMIN as a notification. A second pending request is refused (`user.account_delete_request_already_pending`).
- Success toast fallback in English: "Your account deletion request has been submitted successfully.". The modal fallback "Type \"DELETE\" to confirm your action" is also English.
- There is no way in the portal to see or cancel one's own request. DELETE `/user/delete-account-request` exists on the server (see Also found).

### Simplify

- One sign-in page with a single "email or mobile" box would remove the toggle.
- Show the 2FA step and password recovery as one guided flow with large code boxes.
- Merge "Settings" and "Authenticator" into one "My account" page with three plain sections: details, password, two-step sign-in.
- The email/mobile change takes four dialogs. Keep the security steps but show them as one page with a progress line.

---

## 2. App shell (sidebar, navbar, user menu, badges)

### Purpose

The frame around every admin page: the sidebar menu, the top bar (title, announcement banner, notification bell, language, theme, user menu) and the footer.

### Files

- Sidebar data and rules: `components/data/menuData.tsx` (flags around lines 230–410, admin menu from line 446, "Common Setting" at line 1466).
- Sidebar render: `components/layout/Menu.tsx`, `Sidebar.tsx`, `SheetMenu.tsx` (mobile), `CollapseMenuButton.tsx`.
- Top bar: `components/layout/Navbar.tsx`, `components/layout/userMenu.tsx`, `components/common/NotificationDropdown.tsx`, `components/common/SwitchLanguage.tsx`, `components/common/announcement/AnnouncementNavbarBanner.tsx` (other helper).
- Badges: `hooks/useSidebarPendingCounts.ts`, server `services/dashboardAttendanceSummaryService.ts`.
- Footer: `components/layout/Footer.tsx`.
- Entry redirect: `app/.../(mainLayout)/page.tsx` sends a signed-in user to `/dashboard`, others to login.

### Sidebar menu (Admin and Sub Admin)

Order is as shown on screen. "Sub Admin sees it when" is the menu rule. "Route guard" is the `routeArray` rule for the page. "Scope" says which file covers it.

| # | Menu entry (English) | Route | Admin | Sub Admin sees it when | Route guard for Sub Admin | Badge | Scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Dashboard | `/dashboard` | always | always | none (page body needs `admin_dashboard`) | – | §3 |
| 2 | Company | `/company` (stays highlighted on `/guard/list`, `/guard/view`, `/site/list`, `/site/view`) | always | `company_list` | `company_list` | – | §4 |
| 3 | Package | `/package` | always | `package_list` | `package_list` | – | §5 |
| 4 | SOS | `/sos` | always | `admin_sos_list` | `admin_sos_list` | – | other helper |
| 5 | Role & Permission (group) | – | always | `admin_role_list` OR `sub_admin_list` | – | – | §6 |
| 5a | Admin list | `/subadmin/list` | always | `sub_admin_list` | `sub_admin_list` | – | §6.1 |
| 5b | Role list | `/role/list` (also `/role/add`, `/role/edit?id=`) | always | `admin_role_list` | list: `admin_role_list`; add: + `admin_role_add`; edit: + `admin_role_update` | – | §6.2 |
| 6 | Account Delete Request (group; key "employee activation requests") | – | always | always | none | total pending account delete requests | §7 |
| 6a | Company | `/employee-activation-requests?requesterUserType=3` | always | always | none | pending company requests | §7 |
| 6b | Sub Admin | `/employee-activation-requests?requesterUserType=2` | always | never | none | pending sub admin requests | §7 |
| 7 | News | `/news` | always | `admin_news_create_list` | `/news` none; `/news/create` `admin_news_create_list` | – | other helper |
| 8 | Announcement | `/announcement` | always | `admin_announcement_create_list` | `/announcement` none; `/announcement/create` `admin_announcement_create_list` | – | other helper |
| 9 | Communications (group) | – | always | either child below | – | – | other helper |
| 9a | Send notification | `/send-notification` | always | `admin_send_notification_list` | same | – | other helper |
| 9b | Send email | `/send-email` | always | `admin_send_email_list` | same | – | other helper |
| 10 | Notes (group) | – | always | always | – | – | other helper |
| 10a | Admin | `/notes/admin` | always | always | none | – | other helper |
| 10b | Company, Site Management, Site Supervisor, Employee | `/notes/company`, `/notes/site`, `/notes/site-supervisor`, `/notes/guard` | always | `admin_employee_list_notes` | `admin_employee_list_notes` | – | other helper |
| 11 | Policy | `/policy` | always | any of `admin_policy_create_list`, `admin_policy_list`, `admin_policy_List` | `/policy` none; `/policy/create` any of the three | – | other helper |
| 12 | Support ticket | `/support-ticket` | always | `admin_support_ticket_list` | same; `/support-ticket/chat` adds `admin_support_ticket_view_chat` | open company tickets | other helper |
| 13 | Chat | `/inbox` | always | always | none | unread chat count (socket) | other helper |
| 14 | Feedbacks (group): Sub Admin Feedback, Company, Site, Employee | `/feedbacks/admin`, `/feedbacks/company`, `/feedbacks/site`, `/feedbacks/guard` | always | `feedback_list` | `feedback_list` | – | other helper |
| 15 | Masters (group) → Incident types | `/incident-reports/types` | always | `admin_incident_type_list` | same | – | other helper |
| 16 | CMS | `/cms` | always | `admin_cms_page_view` | same | – | other helper |
| 17 | Common Setting | `/admin-setting` | always | `common_setting_view` | `common_setting_view` | – | §8 |

Notes on the table:

- Leave management, sites, employees, scheduling, attendance, payroll, penalties, assets, tasks, visitors and similar entries are company or site only (`cmp*` flags). Admins do not see them.
- `hasSubAdmin` (line 60) is computed but not used.
- A commented-out rule used `admin_setting_view` for Common Setting. The live rule is `common_setting_view`.

### Pending-count badges

- One query: GET `/dashboard/today-attendance-summary`, react-query key `["sidebar-pending-counts", userId]`, no refetch on window focus. It is invalidated by the socket `notification` event and by the account delete request list (every fetch).
- What the admin badges count (`services/dashboardAttendanceSummaryService.ts`):
  - `pendingAdminSupportTickets`: support tickets with status OPEN created by COMPANY or COMPANY_ROLE users.
  - `pendingAccountDeleteRequestsCompany`: pending company account delete requests.
  - `pendingAccountDeleteRequestsSubAdmin`: pending sub admin requests (ADMIN only; 0 for SUB_ADMIN).
  - `pendingAccountDeleteRequests`: the total of the two above for ADMIN, company only for SUB_ADMIN.
- Chat badge: `chatUnreadCount` from the socket context, not from this query.
- Display (`formatSidebarBadgeCount`): hidden at 0, "99+" above 99.

### Navbar

- Page title (from each page's `ContentLayout`).
- Announcement banner (other helper).
- Notification bell (`NotificationDropdown.tsx`): the number comes from socket `notificationCount` and shows only while the socket is connected, capped at 99+. Opening it calls GET `/notification/list` page 1, limit 10, grouped Today / Yesterday / older. A click opens a view modal and calls PUT `/notification/read?notificationId=`. "View all" goes to `/notification` (other helper).
- Language dropdown and light/dark switch (section 1).
- User menu (`userMenu.tsx`), avatar with tooltip "Profile":
  - Dashboard → `/dashboard`.
  - Authenticator → `/google_authenticator`.
  - Settings → `/settings`: ADMIN, or SUB_ADMIN with any of `admin_profile_view`, `admin_changes_password`, `smtp_view`.
  - Give Feedback: everyone except ADMIN (so sub admins see it). Opens a feedback modal (other helper). Hardcoded fallbacks "Give Feedback", "Feedback submitted successfully!".
  - Sign out (section 1).

### Footer

- Hardcoded English: "Copyright 2025 © Elaunch Solution Pvt. Ltd".

### Bugs and oddities

- The Dashboard menu item is always shown, but a sub admin without `admin_dashboard` gets a blank page (section 3).
- The account delete request group is always shown to sub admins, with no permission key. The server also has no permission check on that list.
- Menu rules and route rules are written twice (menuData and routeArray) and differ in places (News, Announcement, Policy root pages are open in the route guard).

### Simplify

- Group the 17 entries into five plain sections: Home, Companies & packages, People & access, Messages, Settings.
- Show one combined "Needs your attention" number on the dashboard instead of badges spread across the menu.
- Put language, theme and sign out in one visible "My account" area instead of a hidden avatar menu.

---

## 3. Admin dashboard

### Purpose

A start page with platform totals, the pending company support tickets, a yearly package revenue chart, the newest companies and SOS alerts.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Admin | See everything | user type |
| Sub Admin | Page body only with `admin_dashboard`; otherwise blank. Company table: `company_list`. SOS block: `admin_sos_list` | permission keys |

Server gates: GET `/dashboard/get-dashboard` has no permission check. GET `/package/package-revenue-graph` has no permission check (the `admin_dashboard` line is commented out). The company table uses `isPermission=true`, so it is never checked (Fact 6).

### Files

`app/.../dashboard/dashboard-client.tsx`, `components/pages/dashboard/dashboard-form.tsx`, `components/common/chat/AreaChartCompo.tsx` (revenue chart, despite the folder name), `components/common/dashboard/companyTable.tsx`, `components/common/dashboard/DashboardSosAlerts.tsx`.

### What it shows

| Block | Value | Source field | Click |
| --- | --- | --- | --- |
| Total companies | count, with "N today" badge | `company.totalCompanies`, `company.todayCompanies` | none |
| Total site management | count, "N today" | `sites.totalSiteManagement`, `sites.todaySiteManagement` | none |
| Total site supervisors | count, "N today" | `sites.totalSiteSupervisors`, `sites.todaySiteSupervisors` | none |
| Total employees | count, "N today" | `guard.totalGuards`, `guard.todayGuards` (`activeGuards` also returned, unused UNVERIFIED) | none |
| Pending requests | open company support tickets | `supportTicket.pendingCompanySupportTickets` | `/support-ticket?status=1` |
| Package revenue | area chart by month for one year | GET `/package/package-revenue-graph?year=` → `[{month, amount}]` | none |
| Companies | first 10 companies: ID, image (click to preview), name, email, status | GET `/company/get-company?page=1&limit=10&isPermission=true` | none |
| SOS alerts | other helper | – | – |

- API: GET `/dashboard/get-dashboard` (no query). "Today" uses server time.
- Site and supervisor totals count only users under active, non-deleted companies. The company total also counts inactive companies.
- Revenue: sums `PackageSummary.amount` by `createdAt` month (`models/packageSummuryModel.ts`). The year dropdown offers the last 50 years. The chart label "Package Revenue" is hardcoded English.

### Filters

- Only the year select on the chart. No date range on the counters.

### Bugs and oddities

- The "Pending requests" click goes to the support ticket page without checking `admin_support_ticket_list`. A sub admin without it hits `/permission_denied`.
- Revenue month end is `new Date(y, m + 1, 0)` at midnight. Payments made on the last day of a month are left out.
- A company edit rewrites that company's `PackageSummary.amount` (section 4), so past revenue changes when a company is edited.
- The company table column labelled "company name" shows the owner `name`, not `cmpName`.
- The company table has no paging and no link to the company page.

### Simplify

- Make each counter clickable to its list.
- Replace the 50-year dropdown with "This year / Last year".
- Show "Needs attention" (pending tickets, pending delete requests) first, totals second.

---

## 4. Companies

### Purpose

The admin creates security-company accounts, gives each a package and an expiry date, edits them, turns them on or off, deletes them, changes their password, and looks into their employees and sites (read only).

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Admin | Everything | user type |
| Sub Admin | Per permission | Menu and route `/company`: `company_list`. Add button: `company_add`. Edit and status badge: `company_update`. Delete: `company_delete`. Employee list button: `company_guard_list`. Site list button: `company_site_list`. Change password: `company_changes_password` |

Server gates (`routes/company/companyRouter.ts`): create `company_list` + `company_add`; list `company_list`; update `company_list` + `company_update`; delete `company_list` + `company_delete`; status `company_list` + `company_update`. Password change: `company_changes_password` (Fact 13). Client and server agree.

### Files

`app/.../company/page.tsx`, `components/common/company/company-form.tsx` (list), `modals/CompanyModal.tsx` (add and edit), `components/common/company/CompanyProfileImagePicker.tsx` (resizes to 256 px, accepts any image type), `components/common/guard/ChangePasswordModal.tsx`, actions in `actions/authAction.ts` (`getCompany`, `addCompanyApi`, `editCompanyApi`, `deleteCompanyApi`, `updateCompanyStatusApi`, `getPackageApi`). Backend `controllers/company/companyController.ts`.

### List

- Columns: ID (row number), profile image (thumbnail; click shows the original), name (owner), company name (`cmpName`), email, status badge (click toggles), actions.
- Search: name, email or mobile (server). Status filter: All / Active / Inactive. Page size 10. Newest first.
- Row actions: Edit, Delete, Employee list (`/guard/list?id=<companyId>`), Site list (`/site/list?id=<companyId>`), Change password.
- No export, no sort by column, no company details page with tabs, no "log in as" (impersonation). None of these exist in code.
- Empty state: the shared DataTable empty row (UNVERIFIED text).

### Add and edit (CompanyModal)

| Field | Client | Server | Disagreement |
| --- | --- | --- | --- |
| Name (owner) | letters and spaces, 2–100 | `PERSON_NAME_PATTERN` (Unicode letters), 2–100 | client rejects Arabic, Hindi, Urdu names the server accepts |
| Company name | ASCII letters, digits, spaces and `. & ' - ( )`, must include a letter, 2–100 | same idea with Unicode letters | client rejects non-Latin names |
| Email | valid email | email, max 100, unique | client has no max |
| Password (add only) | 8–20 with lower, upper, digit and special | same | none. Not on edit |
| Mobile | spaces and `+` stripped, 8–16 | 8–20, unique, valid phone | client stricter |
| Package | required select, label "title - amount \| Site: x \| Guards: y" | required id | none |
| Attendance timezone | required; locked on edit | optional | server would accept none |
| Expiry date | must be in the future, in the company timezone | create rejects today or past | none |
| Profile image | optional | optional | none |

- Package list for the select: GET `/package/get-package?isPermission=true`.
- On edit, package and expiry are disabled unless the current package has already expired (`isPackageNotExpired`).
- Hardcoded English: the package option label parts "Site:" and "Guards:", "Attendance Timezone", "Loading...".

### What the server does

- POST `/company/create-company`: creates the COMPANY user with `packageId`, `guardLimit` and `siteLimit` copied from the package, and `expiryDate`. Also creates the availability setting, a `PackageSummary` row (revenue), the company setting, the Company document (company name, timezone) and the default company roles. Emails the login details to the company.
- GET `/company/get-company` (page, limit, search, isActive 1|2): returns name, email, mobile, isActive, expiryDate, guardLimit, siteLimit, profileImage, cmpName, attendanceTimezone, `packageId{_id, title, amount, guardLimit, siteLimit}`, plus `meta.total`.
- PUT `/company/update-company`: a package change applies only when the company has already expired. When a new limit is lower, the newest extra employees or sites are made inactive. An email or mobile change logs the company out.
- DELETE `/company/delete-company?userId=`: soft-deletes the company and every user with that `companyId`, stops chats, logs everyone out, deletes tasks and scheduled tasks.
- PATCH `/company/update-status?userId=`: flips active / inactive. Turning off logs out all company users, stops chats, makes tasks inactive and deletes scheduled tasks.

### Package, expiry and limits

- Expiry and status are enforced at login and on every request by `middlewares/checkCompanyPackage.ts`. Inactive or expired companies are blocked and their Redis sessions removed.
- Limits are enforced when the company adds an employee or a site (`checkPackageLimitMiddleware`, `utils/helper/userHelper.ts`), counting active GUARD and SITE_MANAGEMENT users.
- There is no renewal screen. Renewal means editing an expired company and choosing a package and a new expiry date.

### Drill-down (reused company screens, read only for admin)

| Screen | Route | Files | Admin behaviour |
| --- | --- | --- | --- |
| Employee list of a company | `/guard/list?id=` | `components/common/guard/GuardList.tsx` | Back button instead of Add. Filters: status, employee type, site, "Expired" checkbox. Status toggle disabled. Only "View" (`company_guard_view`) |
| Employee details | `/guard/view?id=` | `components/common/guard/ViewGuard.tsx` | Read only. Link to salary history (`employee_salary_history_view`; ADMIN always) |
| Site list of a company | `/site/list?id=` | `components/common/sites/SitesList.tsx` | Same pattern, "View" with `company_site_view` |
| Site details | `/site/view?id=` | `components/common/sites/ViewSite.tsx` | Read only |

- APIs: GET `/gaurd/guard-list` (`company_list` + `company_guard_list`, query includes `companyId`), GET `/gaurd/get-guard-types`, GET `/site/site-list` (`company_list` + `company_site_list`), GET `/gaurd/get-guard` (+ `company_guard_view`), GET `/site/get-site`, and country, state and city lists for the site view.
- Route guard: `/guard/list` `company_list` + `company_guard_list`; `/guard/view` adds `company_guard_view`; `/site/list` `company_list` + `company_site_list`; `/site/view` adds `company_site_view`.
- The employee view also calls the leave balance endpoint, which does not allow admin. It fails quietly and shows nothing.

### Confirmations and toasts

- Delete and status change: Swal confirm, then a success or error Swal.
- Add and edit: toast with the server message.

### Security gaps

- PUT `/company/update-company`, DELETE `/company/delete-company` and PATCH `/company/update-status` also accept a **COMPANY** token and load `User.findById(userId)` with no user-type or ownership check. A company user could edit, delete or switch off any account by id. See open question 2.

### Bugs and oddities

- Status toggle: if the API fails, the error Swal shows, then `preConfirm` still returns and a hardcoded English success "X has been activated/deactivated successfully." with title "Success" appears.
- The list reads `response.meta.total` without a guard; a response without `meta` crashes the page.
- The expiry check in update compares a string to a Date (`expiryDate <= todayOnly`), so that branch never runs (UNVERIFIED what it was meant to block).
- Every edit rewrites the company's `PackageSummary.amount` with the current package price, changing past revenue.
- A `console.log(companyData)` is left in the list.
- `/guard-details` and `/site-details` routes use older components (`components/common/company/guard-list.tsx`, `site-list.tsx`) and are not linked from the menu.

### Simplify

- One "Company" page per company (details, package and expiry, employees, sites) instead of a modal plus separate list pages.
- Make "Renew package" an explicit button that opens only package and expiry.
- Replace the clickable status badge with a clear "Turn off / Turn on" button and a plain confirm.

---

## 5. Packages

### Purpose

The admin defines subscription packages: a name, a price and how many employees and sites a company may have. Each company gets one package.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Admin | Everything | user type |
| Sub Admin | Per permission | Menu and route: `package_list`. Add: `package_add`. Edit: `package_update`. Delete: `package_delete` |

Server gates (`routes/package/packageRouter.ts`): add `package_list` + `package_add`; list `package_list` (the list route also accepts COMPANY, COMPANY_ROLE, GUARD and SITE_SUPERVISOR tokens); update `package_list` + `package_update`; delete `package_list` + `package_delete`. Client and server agree.

### Files

`app/.../package/page.tsx`, `components/common/package/package.tsx`, `modals/PackageModal.tsx`, `actions/package.ts`. Backend `controllers/package/packageController.ts`, `models/packageModel.ts`.

### List

- Columns: ID, title, amount (`formatAppCurrency`, 2 decimals), employee (guard) limit, site limit, actions (Edit, Delete).
- Search on title. Page size 10. Server sort: amount, highest first. The status filter is commented out and there is no on/off toggle.

### Form

| Field | Client | Server | Disagreement |
| --- | --- | --- | --- |
| Title | 2–55 | 2–50, unique (unescaped regex) | client allows 51–55 |
| Amount | must be a number | > 0 | client allows 0 and negatives |
| Guard limit | must be a number | whole number > 0 | client allows decimals, 0, negatives |
| Site limit | must be a number | whole number > 0 | same |

- Model fields not in the form: `interval` (0 Basic, 1 Monthly, 2 Quarterly, 3 Yearly; validator line commented out), `showUserLoggedHistory` and `couponApplicable` (always saved as false). No duration and no feature list exist.

### API

- POST `/package/add-package` `{title, amount, guardLimit, siteLimit}`.
- GET `/package/get-package` (page, limit, search) → rows and `meta.total`.
- PUT `/package/update-package` `{packageId, ...fields}` (UNVERIFIED id field name).
- DELETE `/package/delete-package?packageId=`: soft delete. No check for companies still on the package.
- GET `/package/package-revenue-graph?year=` (dashboard).

### How a package affects companies

- On company create, the package's `guardLimit` and `siteLimit` are copied onto the company user, and a `PackageSummary` revenue row is written with the package amount.
- Editing a package does not change companies already on it (limits were copied). UNVERIFIED whether any job re-syncs.
- Deleting a package leaves companies pointing at a deleted package.

### Bugs and oddities

- With zero packages the server returns `data: {}` with no `meta`; the client reads `response.meta.total` and crashes.
- Title uniqueness uses an unescaped regex (Fact 14).

### Simplify

- Show each package as a card with price and limits in words ("Up to 50 employees, 5 sites").
- Warn before deleting a package that companies still use.

---

## 6. Role & permission

### 6.1 Admin list (sub admins)

#### Purpose

The admin creates staff accounts (sub admins), gives each a role, edits, turns on or off, deletes, and changes their password.

#### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Admin | Everything | user type |
| Sub Admin | Per permission | Menu and route: `sub_admin_list`. Add: `sub_admin_add`. Edit and status: `sub_admin_update`. Delete: `sub_admin_delete`. Change password: `subadmin_changes_password`, hidden on own row |

Server gates (`routes/role/roleRoutes.ts`): list `sub_admin_list`; add `sub_admin_list` + `sub_admin_add`; update and status `sub_admin_list` + `sub_admin_update`; delete `sub_admin_list` + `sub_admin_delete`; password Fact 13.

#### Files

`app/.../subadmin/list/page.tsx`, `components/common/subadmin/SubAdminList.tsx`, `modals/SubadminModal.tsx`, `actions/subadminAction.ts` (`subadminList`, `addSubadmin`, `editSubadmin`, `deleteSubadmin`, `updateSubadminStatus`). Schemas `subadminAddValidationSchema`, `subadminEditValidationSchema` in `validation/validations.ts`. Server validators `subAdminRoleValidator`, `updatedsubAdminRoleValidator` in `utils/validations/role/roleValidator.ts`.

#### List

- Columns: ID, name, email, mobile, role name, status badge (click toggles), actions (Edit, Change password, Delete).
- Search name, email or mobile. Status filter All / Active / Inactive. Page size 10. Newest first.
- GET `/role/get-sub-admin` (page, limit, search, isActive) → users with `roleId.roleName`. A sub admin sees their own row too.

#### Form (add and edit)

| Field | Client | Server | Disagreement |
| --- | --- | --- | --- |
| Name | 2–50, must include a Latin letter | 2–50, `PERSON_NAME_PATTERN` (letters only, any script) | client allows digits the server refuses; client refuses names with no Latin letter |
| Email | valid email | valid email, unique (unescaped regex) | none |
| Mobile | 8–16 (phone input) | 8–20, unique | client stricter |
| Password (add only) | message says min 6 but regex needs 8–20 with lower, upper, digit and special | **optional** on the server; same complexity when sent | server would accept a missing password and then fail with a 500 at hashing |
| Role | required select | any string | – |

- Role select: GET `/role/list?isPermission=true` with no paging. It lists inactive roles too.
- If `roleId` is empty or missing, the server creates a new empty role and assigns it (both add and edit).
- No email with login details is sent to a new sub admin (no mail call in `createSubAdmin`).

#### Actions and API

- POST `/role/add-sub-admin` `{roleId, email, password, name, mobile}`.
- PUT `/role/update-sub-admin` `{id, roleId, email, name, mobile}`. An email change does not log the user out.
- PATCH `/role/update-sub-admin-status?id=`. DELETE `/role/delete-sub-admin?id=` (soft delete, logout, chats stopped).
- Status and delete: Swal confirm, then a success or error Swal. Add and edit: toast.

#### Bugs and oddities

- No self-protection on the server or for Edit, Status and Delete on the client: a sub admin with the keys can deactivate or delete their own account, or change their own role.

#### Simplify

- Pick the role by name with a short description of what it allows.
- Send the new sub admin an email with a set-password link instead of the admin typing a password.

### 6.2 Role list (roles with permission checkboxes)

#### Purpose

The admin builds roles for sub admins by ticking permissions grouped by module.

#### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Admin | Add, edit, delete. Status toggle is **disabled** (bug) | user type |
| Sub Admin | Per permission | Menu and route: `admin_role_list`. Add: `admin_role_add`. Edit and status: `admin_role_update`. Delete: `admin_role_delete`. Edit and Delete are hidden on the sub admin's own role |

Server gates: add `admin_role_list` + `admin_role_add`; list `admin_role_list`; edit and status `admin_role_list` + `admin_role_update`; delete `admin_role_list` + `admin_role_delete`. GET `/role/details` has no permission check.

#### Files

Shared with the company panel: `components/common/role/RoleList.tsx`, `RoleAdd.tsx`, `RoleEdit.tsx`; pages `app/.../role/list`, `role/add`, `role/edit`. Actions `actions/roleAction.ts`. Backend `controllers/role/roleController.ts`, `controllers/permission/permissionController.ts`, validators `utils/validations/role/roleValidator.ts`.

#### List

- Columns: ID, role name, status badge (click toggles), actions (Edit → `/role/edit?id=`, Delete).
- Search role name. Status filter All / Active / Inactive. Page size 10. Newest first.
- GET `/role/list` (page, limit, search, status). Returns `_id, roleName, status`.

#### Add and edit

- Permission list: GET `/permission/list?isPermission=true`. The server returns an object keyed by module name (localized by the `lang` header), each value a list of `{_id, permissionName, showName, moduleName}`. Order is database order.
- Client regrouping (matching the visible `showName` text in four languages): "Change Company Password" moves into the Company module; "Change Sub Admin Password" moves into "Roles & Permission"; modules "Guard" and "Guard Type" are renamed "Employee" and "Employee Type". "Change Admin Password" and "Change Company Password" are hidden only for company users.
- A global "Select all" and a "Select all" per module.
- Edit loads GET `/role/details?id=` → `{hasSubAdmin, allPermission{_id, roleName, status, permissions[{permissionName}]}}`.
- Save: POST `/role/add` `{roleName, permissionIds}` or PUT `/role/edit` `{roleId, roleName, permissionIds}`. The server checks the ids are admin (type 1) permissions. Edit emits `roleUpdated` to users of the role. Success toast and back to the list.
- Status: PUT `/role/update-status?id=`. Logs out every user of the role, on both turn-on and turn-off.
- Delete: DELETE `/role/delete?id=`. Refused while any user has the role (`role.role_already_assign`).

| Field | Client | Server | Disagreement |
| --- | --- | --- | --- |
| Role name | 2–100, letters, digits and spaces, must include a letter | at least 1, letters (any script), digits and spaces, unique per owner, no max | client stricter both ways |
| Permissions | at least 1 | at least 1 valid id (optional on edit) | none |

#### Bugs and oddities

- The status toggle enables only for COMPANY, SUB_ADMIN with `admin_role_update` or COMPANY_ROLE. The main ADMIN is left out, so the admin cannot turn a role on or off.
- Editing an inactive role fails with `role.role_not_found` (the update validator looks only at active roles).
- Regrouping depends on exact translated label text. Renaming a permission in the database breaks it.
- Turning a role on also logs its users out.

#### Simplify

- Show the permission list as plain sentences per module ("Can add companies").
- Offer two or three ready-made roles (read only, operations, full) as starting points.

### 6.3 Permission catalogue (admin, type 1)

- Source: database only (Fact 7). The portal never hardcodes the list; it reads GET `/permission/list` and groups by `moduleName`.
- The Doc says 62 admin permissions. This code does not seed them. Full list UNVERIFIED.
- Admin keys the code checks (portal or server), grouped by area:

| Area | Keys |
| --- | --- |
| Dashboard | `admin_dashboard` |
| Company | `company_list`, `company_add`, `company_update`, `company_delete`, `company_changes_password`, `company_guard_list`, `company_guard_view`, `company_site_list`, `company_site_view`, `employee_salary_history_view` |
| Package | `package_list`, `package_add`, `package_update`, `package_delete` |
| Sub admins | `sub_admin_list`, `sub_admin_add`, `sub_admin_update`, `sub_admin_delete`, `subadmin_changes_password` |
| Roles | `admin_role_list`, `admin_role_add`, `admin_role_update`, `admin_role_delete` |
| Own account | `admin_profile_view`, `admin_profile_update`, `admin_changes_password`, `smtp_view` |
| Settings | `common_setting_view`, `common_setting_update` |
| Other helper's areas | `admin_support_ticket_list`, `admin_support_ticket_view_chat`, `admin_cms_page_view`, `admin_send_notification_list`, `admin_send_email_list`, `admin_news_create_list`, `admin_announcement_create_list`, `admin_policy_create_list`, `admin_policy_list`, `admin_policy_List`, `admin_sos_list`, `admin_incident_type_list`, `admin_employee_list_notes`, `feedback_list` |

- Permission rows can be added, renamed or deleted by any ADMIN or SUB_ADMIN through POST `/permission/add`, PUT `/permission/edit`, DELETE `/permission/delete`. These have **no permission check** and no portal screen. See open question 3.

---

## 7. Account delete requests ("Employee activation requests")

### Purpose

Companies and sub admins can ask for their account to be deleted. The admin reviews these requests and approves or rejects them. Approving a company request deletes the whole company. The menu calls this "Employee activation requests"; the screen title says "Account Delete Request".

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Admin | See and act on company and sub admin requests | always (menu group and both children) |
| Sub Admin | See and act on company requests only. Sees their own request in the list but cannot act on it | always (menu "Company" child only) |

Server gates: GET `/user/account-delete-request-list` and POST `/user/account-delete-request-approval-reject` have **no permission middleware**. Rules are in the controller: ADMIN sees `requesterUserType` COMPANY and SUB_ADMIN; SUB_ADMIN sees COMPANY plus their own request; nobody can act on their own request; a SUB_ADMIN can act only on COMPANY requests.

### Files

`app/.../employee-activation-requests/page.tsx` (title is the role label plus the base title), `components/common/employee-activation-request/EmployeeActivationRequestList.tsx`, `actions/employeeActivationRequestAction.ts`, `modals/EmployeeActivationRejectModal.tsx`, `modals/EmployeeActivationViewModal.tsx`, `helpers/accountDeleteRequestStatusHelper.ts`. Backend `routes/user/profileRoutes.ts`, `controllers/user/profileController.ts` (`getAccountDeleteRequestList`, `accountDeleteRequestApprovalReject`).

### List

- `requesterUserType` comes from the URL (3 company, 2 sub admin).
- Columns (admin view): ID, name, requested on (`DD MMM YYYY, hh:mm A`), admin status badge with a tooltip (who approved or rejected), reject reason, actions (View; Approve and Reject when `canAdminAct`).
- Filters: admin status (All / Pending / Approved / Rejected), created date range, search on name. Page size 10. The site filter and site column are hidden for admins.
- GET `/user/account-delete-request-list` (page, limit, search, adminStatus, requesterUserType, startDate, endDate; dates in UTC for admins). Response rows use `_id, userId, name, requesterUserType, status, companyStatus, siteStatus, adminStatus, adminActionBy, adminRejectReason, accountDeleteReason, createdAt, canAdminAct`.
- Status values: 1 pending, 2 approved, 3 rejected, 4 escalated.
- View modal: name, requester role, requested on, reason, admin, company and site statuses, reject reason. It labels the name "Employee Name" even for companies and sub admins.

### Actions

- Approve: Swal "Are you sure? Do you want to approve this account delete request?" → POST `/user/account-delete-request-approval-reject` `{requestId, status: 2}` → success Swal → badge counts refresh.
- Reject: modal with a reason → same endpoint `{requestId, status: 3, rejectReason}`.
- Server on approve: a COMPANY request runs `softDeleteCompanyAccountCascade` (the company and every user with its `companyId` are soft-deleted). A SUB_ADMIN request runs `softDeleteAccountDeleteTarget`. The requester is notified on approve and reject.

| Field | Client | Server | Disagreement |
| --- | --- | --- | --- |
| Reject reason | required, 3–500 | required only when rejecting, no length limit | client stricter |

### Realtime

- The socket `notification` event invalidates the list (`employee-activation-request-list`) and the badges. Every list fetch also invalidates the badge query.

### Bugs and oddities

- The name cell uses `EntityDetailLink` kind "guard". For company and sub admin rows it links to `/guard/view?id=<user id>`, which is the wrong page.
- The list search is an unescaped regex.
- No permission key guards this area at all, on the client or the server. Any sub admin can approve the deletion of a whole company.
- Approving a company request is a cascade delete with only a generic "Are you sure?".

### Simplify

- Name the menu item "Account delete requests".
- On approve of a company, show what will be removed (company name, number of employees and sites) and ask the admin to type the company name.
- Show pending requests first, with Approve and Reject as two clear buttons.

---

## 8. Admin settings ("Common Setting", `/admin-setting`)

### Purpose

Platform-wide timing for support tickets that the admin assigns to sub admins: when to remind them and when to take the ticket back to the admin.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Admin | View and save | user type |
| Sub Admin | View with `common_setting_view`; Save button only with `common_setting_update` | menu and route `common_setting_view` |

Server gates (`routes/adminSetting/adminSettingRouter.ts`): GET `common_setting_view`; POST `common_setting_view` + `common_setting_update`. Client and server agree.

### Files

`app/.../admin-setting/page.tsx`, `components/common/settings/AdminSetting.tsx`, `actions/adminSettingAction.ts`, schema `adminCommonSettingValidationSchema` in `validation/validations.ts`. Backend `controllers/adminSetting/adminSettingController.ts`, `models/adminSettingModel.ts`, `utils/validations/adminSetting/` (`adminSettingValidator`).

### Settings

| Setting | Default | Client | Server | What it controls |
| --- | --- | --- | --- | --- |
| Support Ticket Reminder (minutes), `supportTicketReminderInterval` | 1440 | whole number 5–10080, less than escalation | same | Every 15 minutes a job (`cronjobs/supportTicketCron.ts`, `processCompanyAdminTickets`) reminds the sub admin role or users assigned to an approved company or supervisor ticket when this long has passed since assignment or the last reminder |
| Support Ticket Escalation (minutes), `supportTicketEscalationInterval` | 2880 | whole number 5–10080 | same | When a ticket assigned to a sub admin has had no action for this long, the job reassigns it to the admin and notifies all admins and the previous assignees |
| Chat message edit window (minutes), `chatMessageEditWindowMinutes` | 15 | **no field in the portal** | optional, 1–10080 | How long after sending a chat message its sender may edit it (`utils/helper/chatHelper.ts`). Can only be changed through the API |

- API: GET `/admin-setting` (returns the stored row or the defaults), POST `/admin-setting` `{supportTicketReminderInterval, supportTicketEscalationInterval, chatMessageEditWindowMinutes?}` (upsert of the single row). Success toast with the server message.
- The input boxes accept up to 5 digits; the 10080 limit is enforced by validation.
- Cron jobs run only when `NODE_ENV` is production or staging, so these settings have no effect elsewhere.
- Guard and site tickets use each company's own settings (`CompnaySetting`), not these.

### Bugs and oddities

- A sub admin without `common_setting_update` can still type in the boxes; only the Save button is hidden.
- The page title is "Common Setting" but the content is only support ticket timing.

### Simplify

- Show the times in hours or days with a unit picker ("Remind after 1 day, take back after 2 days").
- Add the chat edit window here so it is not API-only.

---

## 9. Also found

- **Penalties for admin.** `routeArray` lets admin open `/penalties/list` and `/penalties/details` with no permission key, but there is no admin menu entry. UNVERIFIED whether the page works for admin.
- **Salary history.** `/payroll/salary-history` needs `employee_salary_history_view` and is reached from the admin's read-only employee view. The endpoint it calls was not mapped.
- **Old drill-down pages.** `/guard-details` and `/site-details` (components `components/common/company/guard-list.tsx`, `site-list.tsx`) are not linked from the menu.
- **Notifications page** `/notification` is always open (other helper).
- **Role templates, backend only.** GET `/role/role-templates`, POST `/role/role-template/add`, PUT `/role/role-template/edit`, PUT `/role/role-template/update-status`, DELETE `/role/role-template/delete`. ADMIN and SUB_ADMIN with no permission check. The Doc says company departments (CEO, HR, and so on) are role templates. No portal screen; `roleTemplateList` in the actions is unused.
- **Permission CRUD, backend only.** POST `/permission/add`, PUT `/permission/edit`, DELETE `/permission/delete`. Open to every ADMIN and SUB_ADMIN.
- **Cancel own delete request.** DELETE `/user/delete-account-request` exists with no portal UI.
- **Direct delete.** DELETE `/user/delete-account` always refuses and points to the request flow.
- **Register page.** `app/.../(authLayout)/auth/register/page.tsx` is a leftover template ("The Search Engine for Digital Partner Discovery"), not linked.
- **Email SMTP tab** is commented out in Settings; `smtp_view` still controls the Settings menu and route.
- **Give Feedback** in the user menu for sub admins (other helper covers feedback).
- **Chat edit window** setting has no UI (section 8).
- **Doc vs code on seeding.** The Doc says permissions (62 admin) are seeded on start. The code seeds only some company permissions (Fact 7).

---

## Counts

Screens: 23 (login, 2FA step, forgot password, OTP, reset password, settings profile tab, settings password tab, Google Authenticator, app shell, permission denied, dashboard, company list, company employee list, employee view, company site list, site view, package list, sub admin list, role list, role add, role edit, account delete requests, common setting). Forms: 20 (login, 2FA code, forgot password, OTP, reset password, profile, old-credential OTP, new email, new mobile, own password, 2FA on/off, company add/edit, other user's password, package add/edit, sub admin add/edit, role add, role edit, reject reason, delete my account, common setting). API endpoints used by these screens: 54 (48 core plus 6 for the company drill-down). Backend endpoints in scope with no portal screen: 10.

## Open questions for the owner

1. The `isPermission=true` query switches off the sub admin permission check on every route. Should the new app drop this flag and give dropdowns their own read-only endpoints?
2. Company update, delete and status endpoints accept a company token with no ownership check. Should these be admin-only?
3. Any sub admin can add, rename or delete permission rows and role templates through the API. Who should be allowed to do that, and is a screen wanted?
4. Where is the real admin permission catalogue (the Doc's 62 admin permissions)? Can you export the current `permissions` collection so the new app can show the exact list and grouping?
5. Account delete requests have no permission key. Should approving a company deletion need its own permission, and a stronger confirmation?
6. Should a sub admin be able to deactivate, delete or change the role of their own account? The server allows it today.
7. Packages have `interval`, `showUserLoggedHistory` and `couponApplicable` in the model but not in the form. Are duration, features or coupons wanted, or should these fields be removed?
8. A company edit rewrites its revenue row with the current price. Should revenue be a history of payments instead, and should renewal be its own action?
9. Should the main admin be able to turn roles on and off? The button is disabled for ADMIN today.
10. Should turning a role on log its users out, as it does now?
11. Should "Common Setting" include the chat edit window, and should it be renamed "Support ticket timing"?
12. The dashboard counts inactive companies in "Total companies" but only active companies' sites. Which rule is right?
13. Is the admin penalties route (`/penalties/list`) meant to be reachable, and is salary history in scope for admins?
