# Company and Site Management web panels: inventory of people, places, sign-in and setup

- **Area:** People, places, sign-in, setup (sign-in and own account, app shell, dashboards, employees, sites, staff accounts and roles, company setup) for the **Company** panel (Company, userType 3, and Company Role, userType 4) and the **Site Management** panel (userType 6).
- **Source commit:** `ea341bfb`
- **Date:** 2026-12-28
- **Other inventories:** operations (incidents, visitors, tasks, complaints, support, chat, news, CMS, SOS, public pages) and time (scheduling, attendance, leave, payroll, penalties) are covered by their own files. Networking, encryption, tokens, uploads, sockets, push and i18n are in `docs/admin-web/01-portal-networking.md`. They are not repeated here.

## How to read this file

The conventions are the same as in `docs/admin-web/inventory-admin-core.md`:

- Portal paths are relative to `portal/src/`. Page folders are under `app/[lng]/[webUser]/(mainLayout)/` unless stated. Backend paths are relative to `backend/src/`.
- **Client gate**: what the old portal checks before it shows a menu item, page or button: `helpers/routeConfiguration.ts`, `components/data/menuData.tsx` and the component's own `permissions.includes(...)`.
- **Server gate**: `JwtAuth([...types])` plus `checkUserPermissionMiddleware({[UserType.COMPANY_ROLE]: [...]})`. The list is **all-of** unless it says **any-of** (`useOrLogic`). The backend is the source of truth.
- **C** = Company (3), **CR** = Company Role (4), **SM** = Site Management (6), **SS** = Site Supervisor (8), **A/SA** = Admin/Sub Admin.
- **UNVERIFIED** means the item was inferred and not traced to the end in code.
- **`isPermission=true`**: on a GET, this query flag makes the server skip the permission check (`middlewares/userPermission.ts`). Writes ignore it.
- "Doc differences" compares the code with `docs/product/maham-product-documentation.md`. Where they differ, the code wins.

## Facts that apply to every feature here

1. **One app, two slugs.** The Company panel is `/{lng}/company/...` and the Site Management panel is `/{lng}/site/...`. They use the same Next.js app as admin (`[webUser]` = `company` or `site`). Company and Company Role sign in on the **same** page (`loginUserType` 3). SM signs in at `/{lng}/site/auth/login` (`loginUserType` 6). The per-slug cookie names, storage keys, i18n cookie, device prefix (`COMPANY-`/`SITE-`) and FCM topic are listed in `01-portal-networking.md` §0.1–0.3.
2. **Who is checked.** C and SM are never permission-checked, on the client or on the server: the userType alone decides. CR is checked by role permissions. The server reads the user's `roleId` from the database on **every** request (`middlewares/userPermission.ts`), so a role change takes effect on the server at once. The middleware does **not** check role `status`; an inactive role is refused only at sign-in (`role.role_inactive`). A denial returns 406 `permission.module_access_denied` ("You do not have the required permissions to access this module."). The portal's `handleApiError` then does `window.location.replace(/{lng}/{webUser}/permission_denied)`. A user with no role returns 401 `role.role_not_found`.
3. **Package check on every request** for C, CR, SM (and GUARD, SS): an expired package gives 403 `error.expiry_date_in_past` ("Company package has expired.") for C/CR and `error.Contact_company_expire_package` ("Your company package has expired, please contact the company to renew it.") for SM. An inactive company gives 401 `user.inactive_account` (`middlewares/checkCompanyPackage.ts`).
4. **Errors in the UI.** Actions in `actions/*.ts` return `{status: 2, error, errorCode}` on failure. `handleApiError` handles them: 406 goes to the permission-denied page, a string error becomes a toast, an object becomes field errors, and anything else shows "Something went wrong! Please try again.". Confirmations use sweetalert2 and toasts use react-toastify.
5. **Lists** use `DataTable` (TanStack). The page size is **10** by default (`limit`). The query names are `page`, `limit` and `search`, and the total is `meta.total`. Search is sent on submit, not while typing. The status filter is `isActive` with `" "` = all, `1` = active, `2` = inactive. The server sorts by `createdAt` descending. Server search builds `new RegExp(search, "i")` from **unescaped** user text, so a search such as `(` or `*` can fail or match oddly. Most list endpoints also skip paging when `page`/`limit` are missing.
6. **Mobile numbers** come from `components/ui/phone-input.tsx` (react-international-phone, `defaultCountry "kw"`, `forceDialCode`). They are sent as `+<dialCode> <subscriber>` with **one space**, for example `+965 12345678`. Sign-in matches this string **exactly** (`User.findOne({mobile})`). Most client schemas count the whole string (8–16). Server validators allow 8–20, and creation forms also run `checkValidPhoneNumber` (libphonenumber, `validateMobilePrefix: false`).
7. **Names.** Portal schemas mostly allow only Latin letters (`^[A-Za-z\s]+$` or `^[a-zA-Z0-9\s]+$`). The server's `PERSON_NAME_PATTERN` (`utils/validations/common/commonValidator.ts`) is `^(?!\s*-)(?=.*\p{L})[\p{L}\p{M}\s-]+$/u`, which allows Arabic. **The old portal refuses Arabic names the server would accept.**
8. **Passwords** set by a company for others, and reset passwords, are 8–20 characters with a lower-case letter, an upper-case letter, a digit and a special character. The server message is `validation.password_complexity`.
9. **Words in code vs on screen.** `guard` = "Employee". `site` = a **Site Management user account** (userType 6) that holds the site's address, map point and QR. `supervisor` in company code = a **Company Role staff account** ("Member List", `supervisor_*` permissions). `site-supervisor` = Site Supervisor (userType 8). `employee-activation-requests` = "Account Delete Request". The backend route prefix for guards is misspelled `/gaurd/`.
10. **Time zone.** The company's `attendanceTimezone` is returned at sign-in and in the profile for C/CR/SM. Dates on lists are shown in it. Several server counts use the server's local day (see §3).
11. **Hard-coded English** is common in toasts and labels (examples are listed per feature). The rebuild should translate all of them.
12. **Realtime** (socket events `notification`, `notificationCount`, `roleUpdated`, `forceLogout`, `sosAlert`, `createTicket`) is wired in `context/SocketProvider.tsx`. The transport is in `01-portal-networking.md`. The effects in this area are listed per feature.

---

## 1. Sign-in and own account

### 1.1 Sign-in page
- **Purpose:** sign in with email or mobile and a password.
- **Who:** C and CR on `/company/auth/login`, SM on `/site/auth/login`. Open to anyone who is not signed in. A signed-in user who opens an auth page is sent to `dashboard` (`MiddlewareProvider.tsx`).
- **Files:** `(authLayout)/auth/login/page.tsx`, `components/pages/auth/login-form.tsx`, `validation/validations.ts`, `actions/authAction.ts`. Server: `routes/user/authRoutes.ts`, `controllers/user/authController.ts`, `utils/validations/user/authValidator.ts` (`loginValidator`), `utils/helper/authHelper.ts` (`checkLoginUserType`).
- **Form:**

| Field | Type | Client rule | Server rule (`loginValidator`) |
|---|---|---|---|
| Email / Mobile toggle | tabs | sets `type` (email=2, mobile=1) | `type` int 1–2 |
| `email` | text | valid email, required | `validation.invalid_email`; required when `type`=2 |
| `mobile` | phone input | 8–16 chars of the whole string | min 8 `validation.mobile_min`, max 20 |
| `password` | password with show/hide | min 1 | min 1 `validation.password_required` |
| Language | dropdown | writes `{webUser}-i18next` cookie | — |

- **Action:** POST `/user/auth/login` with body `{password, deviceId: "<COMPANY|SITE>-<fingerprint visitorId>", type, email|mobile, loginUserType: 3 (company) | 6 (site)}`. No `pushToken` is sent from the web.
- **Server order of checks and errors** (all messages from `backend/src/i18n/locales/en/translation.json`):

| # | Check | Key → status |
|---|---|---|
| 1 | validator | messages above → 400 |
| 2 | user `{isDeleted:0, email|mobile}` exists | `user.user_not_found` ("User not found.") 404 |
| 3 | `checkLoginUserType`: 3 or 4 → [COMPANY, COMPANY_ROLE]; 6 → [SITE_MANAGEMENT]; mismatch | `user.user_not_found` 404 (the same message as a wrong email) |
| 4 | GUARD from a browser | `user.user_not_login_web` 403 |
| 5 | user inactive | `user.inactive_account` 403 |
| 6 | CR whose role `status`=2 | `role.role_inactive` ("Your role is inactive.") 404 |
| 7 | wrong password | `validation.password_miss_match` 404 |
| 8 | company package (`checkCompanyPackageWithoutAuth`): company missing `company.Company_not_found` 403; company inactive `user.inactive_account` 401; expired → C/CR `error.expiry_date_in_past`, SM `error.Contact_company_expire_package` 403. Existing sessions are deleted | as listed |
| 9 | 2-step on (`google2faStatus`=1) | 200 with message `2fa_enable`; opens a 5-minute window (`utils/helper/twoFactorGuard.ts`) |
| 10 | success | `{accessToken, refreshToken, user{_id,name,email,mobile,profileImage,userType,roleId,google2faStatus,attendanceTimezone}}`, message `auth.login` ("login successfully.") |

- The rate limits for sign-in are in `utils/rateLimitConfig.ts` (see the networking doc).
- **On success (client):** writes the per-slug cookie `{accessToken, refreshToken}` (secure, strict; expiry from `NEXT_PUBLIC_COOKIE_EXPIRE_TIME_HR`), calls `setAdminData`, loads permissions for CR (GET `/role/permission-list`), shows a toast and pushes `/{lng}/{webUser}/dashboard`.
- **Bugs and oddities:**
  - A guard who passes step 4 on a non-browser user agent gets tokens; the client then shows `auth.user_not_login_web` only **after** the tokens were issued.
  - A user of the wrong type is told "User not found." (step 3), which is confusing on the shared page.
  - The client mobile length (16) is shorter than the server's (20).
- **Simplify:** one sign-in box that accepts an email or a phone number (detect it, no toggle), with Kuwait pre-selected. Show a password eye. Send the user straight to the right panel. Today a company owner who opens the site URL gets "User not found."; detecting the account type needs a backend change (see Open questions).

### 1.2 Two-step code at sign-in
- **Files:** `(authLayout)/auth/login/google2fa.tsx`.
- **Action:** POST `/user/auth/google2fa-login` with `{otp, email|mobile, type, deviceId, loginUserType, pushToken: ""}`. It repeats the sign-in checks and then `twoFactorGuard.require`.
- **Errors:**
  - Wrong code: `auth.invalid_g2a_otp` ("Google 2fa otp is invalid.") 400. Each window allows 5 tries.
  - After 10 failures, a 15-minute lock: `auth.g2a_too_many_attempts` ("Too many wrong codes. Please wait 15 minutes, then sign in with your password again.").
  - When the window is gone: `auth.g2a_sign_in_again` ("Your sign-in has expired. Please sign in with your password again.").
- **Oddity:** tokens from this path are created **without** `deviceId`, so sign-out by device may not remove them (UNVERIFIED).

### 1.3 Forgot password → code → new password
- **Files:** `(authLayout)/auth/forgot-password/`, `otp-verification/`, `reset-password/` (components `forgot-password.tsx`, `otp-verification.tsx`, `reset-password.tsx`). The forgot cookie is `forgot-data-cmp` or `forgot-data-site`.
- **Step 1:** POST `/user/auth/forgot-password` with `{type, email|mobile, loginUserType}`.
  - The server looks up `{isDeleted:0, isActive:1}`. When nothing is found it returns 400 `validation.mobile_invalid` ("Number doesn't match with country code .") or `validation.email_invalid`.
  - It then runs `checkLoginUserType` and the package check.
  - Response: `{token, verifyType, type}`, message `auth.mobile_otp_send` or `auth.email_otp_send`.
  - Rate limit: 5 per hour per user and IP. The IP is the Next.js server's IP, so all users share it. The 429 response is `rate_limit.too_many_requests` ("Too many OTP requests. Please try again after some time.").
  - The code is 4 digits. Outside production the server uses a fixed test code and sends no SMS (`sendOtp` in `utils/helper/otpHelper.ts`). Expiry is set by `OTP_EXPIRY_TIME` (default 60 000 ms).
  - The client stores `{verifyType, type}` in the forgot cookie and goes to `otp-verification?token=`.
- **Step 2:** POST verify with `{otp, token, verifyType, type, loginUserType}`. Resend: `{preToken, type, loginUserType}`.
  - Errors: `auth.fail_otp_verification` 422, `validation.invalid_otp` ("Invalid OTP.") 400, `auth.otp_expired` 422, `validation.otp_invalid` ("OTP must be exactly 4 digits."), `validation.type_invalid`, `auth.invalid_verify_type`.
  - The client has a hard-coded "Failed to resend OTP" and also shows `auth.invalid_user`.
  - Oddity: verify looks the user up by `{mobile: data}` even for the email type (UNVERIFIED effect).
- **Step 3:** POST reset with `{password, confirmPassword, token, type, loginUserType}`. Client rule: 8–20 with lower/upper/digit/special. Server: `resetPasswordValidator`, same rule.
  - Errors: `auth.token_not_found` 404, `auth.invalid_type`, `auth.invalid_token`, `auth.mobile_not_verified`, `auth.email_not_verified`, `validation.same_password` 409.
  - Success: `auth.password_updated`. All tokens are invalidated and socket `forceLogout` is sent ("Your password has been changed").
  - **Bug:** after success the client calls `router.push("auth/login")`, a relative path that can resolve to `.../auth/auth/login`.
- **Simplify:** one screen with the code boxes and the new password together. Auto-read the code. Show the resend countdown.

### 1.4 Register page
- `(authLayout)/auth/register` is a static template ("Sign Up", "Elaunch", links to `/login`, no API). It is **unused**. Companies are created by Admin.

### 1.5 Google Authenticator (two-step setup)
- **Who:** C, CR and SM. Route `/google_authenticator` is always allowed. The user menu shows "Authenticator" to all.
- **Files:** `google_authenticator/page.tsx`, `components/common/google-authenticator/GoogleAuthentication.tsx`, `GoogleAuthenticatorModal.tsx`.
- **Flow:** the page shows a switch "Two-Factor Authentication".
  - When off (`google2faStatus`=2), a 4-step wizard: download the app, scan the QR, backup key, enter a code. It uses POST `/user/auth/generate-google-2fa` (issuer `MAHAM:<email|mobile>`) and then POST `/user/auth/google-2fa-check` `{otp}` (`google2faCheckValidator`).
  - When on (1), turning it off opens the code modal. The same `google-2fa-check` call toggles it and clears the secret on disable.
  - Messages: `auth.google_2fa_enable` / `auth.google_2fa_disable`. A wrong code gives `auth.invalid_g2a_otp`.
- **Server gate:** JwtAuth, all types, no permission. The server allows ±2 time windows.
- **Oddity:** when it is on, the page shows only "You can disable Two-Factor Authentication".

### 1.6 Settings → My account (profile)
- **Who:** C and SM always. CR needs `company_profile_view` to see the tab and `company_profile_update` to edit (client).
- **Server:** GET `/user/get-profile` (CR `company_profile_view`). PUT `/user/update-personal-profile` (CR all-of `company_profile_view`, `company_profile_update`). No validator.
- **Files:** `settings/page.tsx`, `components/common/settings/Setting.tsx`, `AccountSetting.tsx`, `modals/VerifyOtpModal.tsx`.
- **Profile response:** `companyDetails` for C; `startDate` and `attendanceTimezone` for CR; `attendanceTimezone` for SM; plus `has2faSecret`, `is2faInconsistent`, `notificationCount`. The query key is `adminProfile`.
- **Fields:**
  - name: C/CR use `getAccountSchema`, `^[A-Za-z\s]+$`, 2–50 (refuses Arabic). SM sees "Site name" with `getSiteAccountSchema`, 2–100, `^[a-zA-Z0-9\s]+$`.
  - email and mobile are read-only with a "change" button.
  - address.
  - avatar: folder `profile`, `accept="image/*"`, ≤5 MB, hard-coded "File size should not exceed 5 MB".
- **Body:** `{name, address, coordinates, profileImage, language, emailToken, mobileToken, email, mobile}`. `language` must be one of `en, ar, hi, ur`, else `validation.lang_invalid`.
- **Change email or mobile:**
  1. POST `/user/send-otp-old-cred` `{type: 2 email | 1 mobile}` sends a code to the **old** contact. Rate limited. CR needs the same two profile permissions.
  2. `VerifyOtpModal` checks the code.
  3. POST `/user/change-credential` `{email|mobile, token, type}`. Rate limited, no permission check.
  4. The returned `emailToken`/`mobileToken` is sent with the profile save.
  - The exact modal steps are UNVERIFIED.
- **Simplify:** edit in place with one Save button. For a contact change, one dialog: new value, then code.

### 1.7 Settings → Change password
- **Who:** C and SM. CR needs `company_changes_password` (both client and server).
- **Files:** `components/common/settings/ChangePassword.tsx`, client `getChangePasswordSchema`.
- **Action:** POST `/user/auth/change-password`.
  - Errors: `validation.current_password_wrong`, `validation.same_password`, `validation.new_password_same`, `validation.confirm_password_mismatch`.
  - On success the server removes the other sessions.

### 1.8 Language
- **Where:** the navbar `components/common/SwitchLanguage.tsx` (en, ar, hi, ur; ar and ur switch to right-to-left).
- **Action:** writes the `{webUser}-i18next` cookie and calls `updateUserLanguage(langCode).catch(()=>undefined)` (PUT profile).
- **Bug:** a CR without the profile permissions gets a **silent 406**, so the language is not saved on the server (push and SMS stay in the old language).

### 1.9 Sign out
- **Where:** `components/layout/userMenu.tsx` → Swal confirm (`general_module.logout_confirmation_title`).
- **Action:** PATCH `/user/auth/log-out?deviceId=<COMPANY|SITE>-<visitorId>`. A failure shows the hard-coded "Logout failed. Please try again.".

### 1.10 Delete my account
- **Who:** the sidebar button "Delete account" (`components/layout/Menu.tsx`) for C, CR, SM (also SS, GUARD, SA).
- **Flow:** `modals/DeleteAccountConfirmModal.tsx` (type `DELETE` to confirm) → POST `/user/account-delete-request`. No reason is sent; the server accepts `accountDeleteReason` or `accountDeleteReson`.
- **Who approves:**
  - C's request goes to all Admin and Sub Admin users (`adminStatus` pending).
  - CR and SM requests go to the company's Account Delete Request list (`siteStatus` = ESCALATED). A CR request notifies the company owner only (`includeCompanyRoles: false`).
  - A duplicate gives `user.account_delete_request_already_pending`.
- **Unused endpoints:** DELETE `/user/delete-account` always refuses (`user.use_account_delete_request`). DELETE `/user/delete-account-request` (cancel own request) has **no UI**.
- **Simplify:** say who will review the request and let the user cancel a pending one.

---

## 2. App shell

### 2.1 Sidebar
- **Files:** `components/data/menuData.tsx` (company/role block lines 865–1940, Site Management block 1941–2357), `components/layout/Menu.tsx`, `CollapseMenuButton.tsx`. Labels come from the English locale.
- **Company and Company Role sidebar.** C sees every item. CR sees an item when it holds the permission shown, and a group when it holds any child's permission. Order:

| Item → route | CR permission | Badge |
|---|---|---|
| Dashboard `/dashboard` | none | — |
| Leave Management: Leave-Policy `/leave-policy/list`, Leave `/leave` | `leave_policy_list`, `leave_list` | `pendingLeaveRequests` |
| Sites: Site Management `/site/list`, Site Supervisor `/site-supervisor/list` | `site_list`, `site_supervisor_list` | — |
| Employee: Employee Type `/guard-type`, Employee `/guard/list` | `employee_type_list`, `employee_list` | — |
| Scheduling: Shifting, Instruction, Scheduling List, Availability `/scheduling/employee-availability` | `shifting_list`, `instruction_list`, `scheduling_list`, `employee_availability_list` | — |
| Payroll | `payroll_setting_list` | — |
| Penalties (list, options) | `penalty_list`, `penalty_option_list` | yes |
| Assets (list, categories) | `asset_list`, `asset_category_list` | — |
| Incident Reports (employee / site management / site supervisor) | `incident_report_list` | yes |
| Deliveries (list, types) | `delivery_list`, `delivery_type_list` | — |
| Visitor | `visitor_list` | — |
| Attendance: Attendance, Approvals, Manual Entry | `attendance_list`, `attendance_approval_list`, `manual_entry_list` | only when the user can act (`helpers/attendanceManualApprovalHelper`: `canAddAttendanceApprovals`, `canAddManualEntries`, `canReviewManualEntries`) |
| Selfie Request `/selfie-reminders/missed?tab=missed` | `missed_selfie_list` | `pendingMissedSelfieActions` |
| Peer Verification `/peer-verifications` | `peer_verification_list` | — |
| Task (+ Task Penalties when `penalty_list`) | `task_main_list` | yes |
| Complain | `complaint_list` | yes |
| SOS Alerts | `sos_list` | — |
| Chat `/inbox` | none | `chatUnreadCount` |
| Notes (site / site supervisor / employee) | group always; children `employee_list_notes` | — |
| Profile Update Requests | `view_request_profile_list` | `pendingProfileRequests` |
| Account Delete Request: Employee (`requesterUserType=5`), Site Management (6), Site Supervisor (8), Company Role (4, **C only**) | `account_delete_req_list` | per type |
| Roles & Permission: Member List `/supervisor/list`, Role List `/role/list` | `supervisor_list`, `supervisor_role_list` | — |
| Support Ticket: Admin (always); employee / site management / site supervisor | children `supervisor_support_ticket_list` | yes |
| CMS | `company_cms_page_view` | — |
| News / Announcement / Policy | assigned lists always; create needs `news_create_list` / `announcement_create_list` / any of `policy_create_list`, `policy_list`, `policy_List` | — |
| Communications: Send notification, Send email | `company_send_notification_list`; any of `company_send_email_list`, `company_send_email_add` | — |
| Settings: Common, Selfie Reminder, Holiday, Attendance Grace | `common_setting_view`, `selfie_reminder_setting_view`, `holiday_setting_view`, `grace_setting_view` | — |

- **Site Management sidebar** (fixed list, no permissions):
  - Dashboard; Employee `/guard/list`; Site Supervisor `/site-supervisor/list`.
  - Scheduling (Shifting, Instruction, Scheduling List); Leave (badge forced 0); Attendance (Attendance, Approvals, Manual Entry).
  - Penalties; Assets; Task (List, Penalties); Visitor; Incident Reports (employee, `/incident-reports` site management, site supervisor); Deliveries.
  - Complain (site, site supervisor, employee); SOS; Notes (site, site supervisor, employee); Support Ticket (company, site supervisor, employees); Chat.
  - News, Announcement, Policy.
  - SM has **no** Sites, Employee Type, Profile Update Requests, Account Delete Request, Selfie Request, Peer Verification, Roles or Settings item.
- **Oddities:**
  - The sidebar's "Settings" group hides "Availability" and "Leave" settings ("temporarily disabled").
  - The sidebar "Delete account" button sits next to navigation, so it is easy to press by mistake.
- **Simplify:**
  - Group the 25+ items under 5–6 plain headings (People, Sites, Daily work, Requests, Messages, Settings).
  - Put every "waiting for you" count on the dashboard.
  - Move "Delete account" into Settings.

### 2.2 Navbar and user menu
- **Navbar** (`components/layout/Navbar.tsx`): mobile menu (`SheetMenu`), announcement banner (`AnnouncementNavbarBanner`), notification bell (`NotificationDropdown`; the bell and the notification page are described in `inventory-admin-comms.md` §12), language switch, dark/light (`ModeSwitch`), user menu.
- **User menu** (`userMenu.tsx`):
  - Dashboard and Authenticator for everyone.
  - Settings for SM, C, and CR with any of `company_profile_view`, `company_changes_password`, `company_setting_view`.
  - Give Feedback (covered by the operations inventory). Sign out.

### 2.3 Pending-count badges
- GET `/dashboard/today-attendance-summary`, query key `["sidebar-pending-counts", userId]`. Server: JwtAuth only, **no permission check**.
- For SM, the client forces the leave, missed-selfie, profile, delete, penalty and task counts to 0.
- Refresh happens on socket `notification` (type `new`) through `shouldRefresh*` helpers in `SocketProvider.tsx`, on `createTicket`, and on every fetch of the delete-request list.

### 2.4 Route guard and permission-denied page
- **Files:** `context/MiddlewareProvider.tsx`, `helpers/routeConfiguration.ts`, `components/common/PermissionDenied.tsx`.
- **Rules:**
  - Not signed in → `./auth/login`.
  - C, SM (and SS, A) pass on userType only. CR must hold **all** the route's `company` permissions (or **any** when the route is flagged `differentMatch`).
  - Always allowed: `/dashboard`, `/google_authenticator`, `/permission_denied`.
  - Special case: CR with `attendance_list` may open `/guard/view` when the URL carries `isPermission=true` (opened from attendance).
  - The check waits for `permissionReady`.
- **Routes for this area** (userTypes | CR permissions):

| Route | Types | CR permissions |
|---|---|---|
| `/dashboard`, `/google_authenticator`, `/notification` | C, CR, SM | — |
| `/settings` | C, CR, SM | any of `company_setting_view`, `company_profile_view`, `company_changes_password` |
| `/settings/common-setting` | C, CR | `common_setting_view` |
| `/settings/selfie-reminder-setting` | C, CR | `selfie_reminder_setting_view` |
| `/settings/holiday-setting` | C, CR | `holiday_setting_view` |
| `/settings/grace-configuration` | C, CR | `grace_setting_view` |
| `/guard/list` | C, CR, SM | `employee_list` |
| `/guard/view` | C, CR, SM | `employee_list`, `employee_view` |
| `/guard/add` | C, CR | `employee_list`, `employee_add` |
| `/guard/edit` | C, CR | `employee_list`, `employee_update` |
| `/guard-type` | C, CR | `employee_type_list` |
| `/site/list` | C, CR (not SM) | `site_list` |
| `/site/view` | C, CR | `site_list`, `site_view` |
| `/site/add` | C, CR | `site_add`, `site_list` |
| `/site/edit` | C, CR | `site_update`, `site_list` |
| `/site-supervisor/list` | C, CR, SM | `site_supervisor_list` |
| `/site-supervisor/view` | C, CR, SM | `site_supervisor_view`, `site_supervisor_list` |
| `/site-supervisor/add` | C, CR | `site_supervisor_add`, `site_supervisor_list` |
| `/site-supervisor/edit` | C, CR | `site_supervisor_update`, `site_supervisor_list` |
| `/supervisor/list` | C, CR | `supervisor_list` |
| `/role/list` | C, CR | `supervisor_role_list` |
| `/role/add` | C, CR | `supervisor_role_list`, `supervisor_role_add` |
| `/role/edit` | C, CR | `supervisor_role_list`, `supervisor_role_update` |
| `/profile-update-requests` | C, CR (not SM) | `view_request_profile_list` |
| `/employee-activation-requests` | C, CR, SS, A, SA (not SM) | `account_delete_req_list` |
| `/selfie-reminders/missed` | C, CR, SS (not SM) | `missed_selfie_list` |
| `/peer-verifications` | C, CR, SS (not SM) | `peer_verification_list` |
| `/company`, `/package`, `/subadmin/list`, `/admin-setting` | A, SA only | — |

- Routes **missing** from the route list are denied for everyone: `/guard-details`, `/site-details`, `/calendar`, `/chart`, `/payment-card`, `/cart`, `/form`, `/table/*`, `/settings/leave-setting`, `/settings/availability-setting`.
- **Permission-denied page:** a GIF and a hard-coded "GO Back" button to the dashboard. No reason is shown.
- **Simplify:** hide what the user cannot use (already done). On denial, say which permission is missing and who to ask (the company owner).

### 2.5 How the panel decides Company Role items, and what happens when a role changes
- **Loading:** permissions load with react-query `assignPermissionApi` (GET `/role/permission-list`, no server permission check) and are kept **in memory only** (`PermissionProvider`). The list is stored only when it is non-empty, so a role emptied to zero permissions keeps showing the old menu until reload.
- **Role edited** (PUT `/role/edit`): the server emits `roleUpdated` to every user with that role. `SocketProvider` re-fetches the permission list for SA/CR, with the same non-empty rule. The handler is bound once, when the socket connects, and reads `isAuthenticated`/`adminData` from that moment (stale-closure risk, UNVERIFIED).
- **Role status toggled** (PUT `/role/update-status`): the server sends `forceLogout` "Your Role has been deactivated" and invalidates the tokens of **every** active user with the role, **also when the role is being activated** (bug). The client clears its cookies, shows the reason as a **success** toast and goes to login.
- **Staff account deactivated or deleted:** `forceLogout` "Your account has been deactivated".
- **Staff account moved to another role** (`update-sub-admin` with a new `roleId`): **no event** is sent. The server enforces the new role at once, but the menu stays old until reload, so the user meets denial pages.
- **Password reset by someone else:** `forceLogout` with the **raw key** `auth.password_reset_by_admin` as the toast text.
- **Company deactivated by Admin:** `forceLogout` "Your company account has been deactivated".
- **Simplify:** on `roleUpdated`, also refresh the page the user is on. Use plain-language reasons on sign-out.

---

## 3. Dashboards

### 3.1 Dashboard
- **Who:** all three types. The page body is shown only to SM, C, and CR with `company_dashboard` (`dashboard-client.tsx`). Every default role has `company_dashboard`.
- **Server:** `routes/dashboard/dashboardRouter.ts` (`/get-dashboard`, `/today-attendance-summary`, `/unassigned-site-managements`, `/sites-without-assigned-guard`, `/attendance-counts`) uses JwtAuth only, **with no permission checks**. `company_dashboard` and the card permissions are enforced only on the client.
- **Files:** `components/pages/dashboard/dashboard-form.tsx`, `components/common/dashboard/siteTable.tsx`, `guardTable.tsx`, `GuardAvailabilityTable`, `UnassignedSiteManagements`, `DashboardSosAlerts`, `WorkforceAvailabilitySection`.
- **Company and Company Role cards** (each needs its list permission for CR):

| Card | CR permission | Click |
|---|---|---|
| Total Site Management | `site_list` | `/site/list` |
| Total Site Supervisors | `site_supervisor_list` | — |
| Total Employees / Active Employees | `employee_list` | `/guard/list` or `/guard/list?isActive=1` |
| Today: employees on time / late / absent / on leave; same for site supervisors | `attendance_list` | `/attendance?...&today=1&workforce=employee|siteSupervisor` |
| Pending: attendance approvals, leave, manual entries, penalties, SS approvals/leave, employee/site complaints, missed selfie, employee/site support tickets, profile requests | the matching list permission | clickable only when count > 0 |

- **Site Management cards:** Total Employees, Total Visitors (not clickable), Active Employees, today's attendance (site variant).
- **Tables:**
  - The Company sees `SiteTable` (GET site list with `isPermission=true`, page size 10, columns ID, site name, email, mobile, status) and `GuardTable` (its `isPermission` is commented out). CR sees them with `site_list` and `employee_list`.
  - The collapsible "Availability" section holds employee availability (`employee_availability_list`), Site Management without employees, and sites without an assigned employee.
- **SOS:** `DashboardSosAlerts` (socket `sosAlert`) for C, SM, and CR with `sos_list`.
- **Bugs:**
  - The "CEO not assigned" warning reads `cardData.isCeoAssigned`, which the backend never returns (dead).
  - "Today" counts use `moment().startOf("day")` on the server (server-local day, not the company zone).
  - SM counts employees by primary site plus schedules.
- **Simplify:** one row of "Needs your action" tiles with counts, then "Today" in three numbers (present, late, absent). Put the tables behind "See all".

### 3.2 Calendar and chart
- `calendar/page.tsx` is a FullCalendar demo (title "Calendar" hard-coded). In `chart/` everything is commented out. Neither is in the route list or the menu, so both are **unused**.

---

## 4. Employees (guards) and people requests

### 4.1 Employee list
- **Files:** `guard/list`, `components/common/guard/GuardList.tsx`. Server: `routes/guard/guardRoutes.ts`, `controllers/guard/guardController.ts`.
- **Action:** GET `/gaurd/guard-list` with params `{companyId, search, page, limit (10), isExpire=1 (Expired checkbox), isActive, guardTypeId, siteId}` → `data`, `meta.total`.
  - Server gate: A, SA, C, CR, SM, SS; CR `employee_list`.
  - Server search (unescaped regex) covers name, email, mobile, address fields, `guardType.title`, `guard.guardNumber` and `assignedSite.name`.
  - SM sees only its own site's employees.
- **Filters:** Employee Type (not for SM), Site (not for SM), Status (pre-set from the URL `isActive`), Expired documents checkbox. The dropdown data are guard types and sites (`limit 500`, `isPermission=true`).
- **Columns:** ID, `guard.guardNumber`, name, email, mobile, `guardType.title`, `guard.joinDate`, `isActive`. The status is a toggle for C, or CR with `employee_update`; SM sees a read-only badge.
- **Row actions** (client gate → server gate):

| Action | Client | Server |
|---|---|---|
| View → `view?id=&companyId=` | C, SM, CR `employee_view` | GET `/gaurd/get-guard` CR `employee_view` |
| Peer verification → `AssignPeerVerificationModal` | C, CR `peer_verification_add` | see §4.11 |
| Change password → `ChangePasswordModal` | C, CR `supervisor_employee_changes_password` | see §4.5 |
| Edit → `edit?id=` | C, CR `employee_update` | PUT `/gaurd/update-guard` CR `employee_list`+`employee_update` |
| Delete (Swal) | C, CR `employee_delete` | DELETE `/gaurd/delete-guard?guardId=` CR `employee_list`+`employee_delete` |
| Status toggle (Swal) | C, CR `employee_update` | PATCH `/gaurd/guard-status?guardId=` CR `employee_list`+`employee_update`; activating re-checks the package limit (`package.Guard_limit_exceeded` "You have reached the maximum number of employees allowed in your package.") and deactivating sends `forceLogout` |
| Send expiry notice (only when Expired is on or `row.isDocumentExpired`) | C, CR `expire_document_notification` | POST `/gaurd/send-manual-notification` CR `expire_document_notification` |

- **Add button:** C, or CR with `employee_add`. Before it opens the form, it checks that an active employee type, a site and a leave policy exist (`getLeavePoliciesApi({usableFor: GUARD})`). If any is missing, a Swal shows an HTML list of what to create first.
- **Toasts:** hard-coded English "`${name} inactive|active successfully`", "Success", "`${name} guard deleted successfully`".
- **Not on the web list:** sending a selfie reminder (that is on the Selfie Request page).
- **Simplify:** a big "Add employee" button that says what is missing and links to it. Put "More" actions in one menu with words, not icons only. Use a plain filter row.

### 4.2 Add employee
- **Files:** `guard/add`, `components/common/guard/AddGuard.tsx`. Client schema `addGuardValidationSchema` (`validation/validations.ts` ≈400–850), `lib/guardPasswordValidation.ts`, `lib/guardExpiryValidation.ts`. Server `guardValidator` (`utils/validations/guard/guardTypeValidator.ts` line 361) and `checkPackageLimitMiddleware(GUARD)` (`middlewares/packageLimit.ts`).
- **Server gate:** C, CR; CR `employee_list`+`employee_add`. The package limit error is `package.Guard_limit_exceeded` (400), counting active GUARD users against `packageId.guardLimit`, or the company's `guardLimit` when the package has none.
- **Fields** (client → server):

| Field | Client | Server |
|---|---|---|
| `name` | 2–50, `^[a-zA-Z\s]+$` | 2–50, `PERSON_NAME_PATTERN` (`validation.name_only_letters` "Digits and special characters are not allowed.") |
| `guardNumber` (employee no.) | optional, max 50 | optional 1–30 `^[A-Za-z0-9-]+$`; unique in company (Redis lock); auto-generated if empty |
| `email` | optional, max 100 | optional email, max 100, unique (`validation.email_already_exist` "Email already exist.") |
| `mobile` | optional, subscriber digits 5–15 | optional 8–20 (`validation.phone_min/phone_max`), valid number, unique (`validation.mobile_already_exist` "Mobile number already exist.") |
| email or mobile | one required (`guard_module.email_or_mobile_required`) | `validateEmailOrMobileRequired` |
| `password` | required 8–20 with complexity | same |
| `gender` | `male`/`female`/`other` | enum |
| `dateOfBirth` | past and age ≥ 18 | past only (the 18-year rule is commented out) |
| `height` / `weight` | `^\d{1,3}(\.\d{1,2})?$`, ≤272 cm / ≤500 kg | same (`HEIGHT_MAX_CM`, `WEIGHT_MAX_KG`) |
| `guardType` | required | objectId of an active type |
| `joinDate` | required, year range | `YYYY-MM-DD` or ISO |
| `address` (permanent) | 2–255 | 2–255; `country` 2–50 required; `countryId` required; `stateId`/`cityId` optional |
| present address | `isPresentSameAsPermanent`, `presentAddress{fullAddress≤255,country,state,city≤100,street≤255,zipCode≤20}`, `presentAddressCountryId/StateId/CityId` | same |
| `nationality` | required | objectId |
| `civilId` / `civilIdExpiryDate` | exactly 12 digits; expiry not before today | `^\d{12}$`; civil ID **or** passport required (`validateCivilIdOrPassportRequired`); expiry required when the number is given |
| `passportNumber` / `passportExpiryDate` | 5–20 `^[A-Za-z0-9]+$` | same |
| `drivingLicence` / expiry | 5–30 `^[A-Za-z0-9]+$` | 5–30 `^[A-Za-z0-9-]+$` (server also allows `-`) |
| `qualification` | 2–100 optional | same |
| `experience` | integer 0–60 | same |
| `notes` | 2–255 optional | `notesValidator` 2–255 |
| `siteManagementId` | site select | optional; must belong to the company |
| `leavePolicyId` | required | must be a company guard policy |
| `weekOffDays` | day picker | ints 0–6, ≤5, unique |
| `assetReturnEnabled` | default from setting `guardAssetReturnEnabled` | boolean |
| `profileImage` | upload folder `profile` | relative upload path; the server runs a **face check** (`faceRecognitionService.validateReferenceFaceImage`) |
| `guardDocument` | ≤5 files, jpeg/jpg/png/webp/pdf, each ≤5 MB **and** total ≤5 MB; folder `document` | stored paths |

- **After save:** the server creates the GUARD user and profile and the leave balances (UNVERIFIED detail), then emails the login details (`sendEmailAndPwdUser`, only when an email is given). Message `guard.Guard_created`. The client toasts (fallback "Employee added successfully.") and goes to `list`.
- **Simplify:**
  - Split the ~35 fields into 3 short steps (Basic: name, phone, type, site, policy, password; ID papers; Extras).
  - Keep only the server-required fields on step 1.
  - Generate the password with a "copy" button. Allow Arabic names.

### 4.3 Edit employee
- **Files:** `guard/edit`, `components/common/guard/EditGuard.tsx` (1859 lines), `updateGuardValidationSchema`. Server `guardupdateValidator`: same fields as add, without `password`, plus `guardId` and `removeDocument`.
- **Loading:** GET `/gaurd/get-guard?guardId=&isPermission=true`, which **bypasses the CR permission check** on the read.
- **Leave policy change** (3 steps): GET `/gaurd/{guardId}/leave-policy/can-change` → preview POST `/{guardId}/leave-policy/change` → `GuardLeavePolicyChangeModal` → confirm POST `/{guardId}/leave-policy/confirm`. Server gate: CR `employee_list`+`employee_update`. When `canChange` is false, the change is refused with a message.
- **Site select:** shown for C and CR only (`showSiteSelect`).
- Changing an employee's email or mobile sends a `forceLogout` to them ("Your credentials were updated. Please log in again.").

### 4.4 View employee
- **Files:** `guard/view`, `components/common/guard/ViewGuard.tsx`.
- **Sections:** profile; personal (number, name, email, mobile, gender, date of birth, nationality); identity (civil ID, passport, licence and expiries); physical (height, weight); professional (type, join date, qualification, experience, site with a **History** button for non-SM, leave policy with "View Leave Balance"); location (permanent and present addresses); week-off days; documents; notes.
- **Data:**
  - Leave balance: GET `/gaurd/{guardId}/leave-balances` (CR `employee_list`+`leave_list`; the client may pass `isPermission`).
  - Salary history link `payroll/salary-history?guardId=` for C, or CR with `payroll_setting_history_list`.
  - `isPermission=true` in the URL is passed through to reads.

### 4.5 Change another person's password (shared modal)
- **Files:** `components/common/guard/ChangePasswordModal.tsx`. Used from the employee, site, site supervisor and Member lists.
- **Steps:**
  1. Load your own profile.
  2. If **your** Google Authenticator is off, the modal blocks ("2fa-required").
  3. If it is on, enter your 6-digit code (POST `/user/auth/google-2fa-verify`).
  4. Enter the new password and confirm it (8–20 with complexity).
  5. POST `/user/auth/reset-user-password` `{userId, newPassword, confirmPassword}`.
- **Server gate:** types A, SA, C, CR. The middleware checks any of `supervisor_employee_changes_password`, `supervisor_site_changes_password`, `site_supervisor_changes_password`, `supervisor_supervisor_changes_password`. The controller then checks the specific one for the target type (`getPasswordResetPermissionMap`, `utils/helper/userHelper.ts`):

| Target | CR permission |
|---|---|
| GUARD | `supervisor_employee_changes_password` |
| SITE_MANAGEMENT | `supervisor_site_changes_password` |
| SITE_SUPERVISOR | `site_supervisor_changes_password` |
| COMPANY_ROLE | `supervisor_supervisor_changes_password` |

- **Errors:** `auth.2fa_required_for_password_reset` ("Two-factor authentication must be enabled to reset passwords.") 403, `auth.no_permission_to_reset_password`, `auth.cannot_change_own_password`, `user.inactive_account`. The target is logged out everywhere.
- **Oddity:** the server checks only that 2-step is **on**. It does not check that the code step happened (the code is verified by a separate call), so the code step is enforced only by the client.
- **Simplify:** forcing an older owner to set up Google Authenticator before resetting a guard's password is a big hurdle. Consider a confirmation with the owner's own password, or a one-time code by SMS.

### 4.6 Employee types
- **Files:** `guard-type/page.tsx`, `components/common/guard-type/GuardTypeList.tsx`, `modals/GuardTypeModal.tsx`. Client schema `guardTypeValidationSchema`: title 5–50 `^[A-Za-z\s]+$`. Server `guardTypeValidator` / `updateGuardTypeValidator`: title 5–50; add uses `PERSON_NAME_PATTERN`; **update has no character rule**; unique in company (`guardType.GuardType_already_exists`).
- **List:** GET `/gaurd/get-guard-types` (`page`, `limit`, `search`, `isActive`). Server: all types incl. SM; CR `employee_type_list`. Columns: ID, name, status toggle (C, or CR with `employee_type_update`), actions.
- **Actions:**

| Action | Client | Server |
|---|---|---|
| Add (modal) | C, CR `employee_type_add` | POST `/gaurd/add-guard-type` `{title}` CR `employee_type_list`+`employee_type_add` |
| Edit (modal) | C, CR `employee_type_update` | PUT `/gaurd/update-guard-type` `{_id, title}` CR `employee_type_list`+`employee_type_update` |
| Status (Swal) | same | PATCH `/gaurd/active-guard-types?guardTypeId=` same permissions |
| Delete (Swal) | C, CR `employee_type_delete` | DELETE `/gaurd/delete-guard-type`, body `{_id}`; refused when in use (`guardType.Can_not_delete_GuardType`) |

- **Doc difference:** the minimum of 5 characters refuses common short titles ("VIP").

### 4.7 guard-details (admin-only)
- `guard-details/page.tsx` uses `components/common/company/guard-list.tsx` (GET `/gaurd/guard-list?companyId=`). It is an Admin drill-down from a company and is not in the route list, so it is **denied for C/CR/SM**.

### 4.8 Account Delete Requests (`employee-activation-requests`)
- **Purpose:** approve or reject account delete requests from employees, Site Management, Site Supervisors and (for C) Company Role staff.
- **Who:**
  - Client: C, and CR with `account_delete_req_list`. SM has no page; its route is excluded.
  - Server list: GET `/user/account-delete-request-list` has **JwtAuth only, no permission check** (`ACCOUNT_DELETE_COMPANY_ROLE_LIST_PERMISSIONS` is defined but unused).
  - Approve/reject: POST `/user/account-delete-request-approval-reject`, CR `account_delete_req_list`+`account_delete_req_approve_reject`.
- **Files:** `components/common/employee-activation-request/EmployeeActivationRequestList.tsx`, `actions/employeeActivationRequestAction.ts`, `modals/EmployeeActivationRejectModal.tsx`, `modals/EmployeeActivationViewModal.tsx`.
- **List params:** `search, page, limit (10), siteStatus, companyStatus, adminStatus, requesterUserType, siteId, startDate, endDate (YYYY-MM-DD)` → `meta.total`.
  - The search is an unescaped regex on name and siteName.
  - Scope: the Company sees requests where `siteStatus` ∈ {APPROVED 2, ESCALATED 4} from GUARD, SM, SS and COMPANY_ROLE. CR sees GUARD, SM and SS only. SM (API only) sees its own site's requests or its own.
  - The site filter (sites list `isPermission=true`, limit 500) appears for C/CR on the employee and site supervisor tabs.
- **Columns:** ID, name (the label changes per tab), site (employee tab), requested on, site status, company status, reject reason, actions (View, Approve, Reject).
- **Actions:** Approve → Swal → `{requestId, status: 2}`. Reject → modal → `{requestId, status: 3, rejectReason}` (reason required).
  - Buttons show for C, or CR with `account_delete_req_approve_reject`, when the company status is pending and the site step is done.
  - You cannot act on your own row. CR cannot act on COMPANY_ROLE requests.
  - Approve soft-deletes the target (`softDeleteAccountDeleteTarget`: `isActive` 2, `isDeleted` 1).
- **Statuses:** `AccountDeleteRequestStatus` PENDING 1, APPROVED 2, REJECTED 3, ESCALATED 4.
- **Simplify:** one list with a "From" filter instead of four sub-menus. Show "Approve" and "Reject" as worded buttons. Explain that approval removes the account.

### 4.9 Profile update requests
- **Purpose:** employees (and site supervisors) ask to change their profile. The site level reviews first, then the company approves.
- **Who:** client C, and CR with `view_request_profile_list`; acting needs `request_profile_status_action`. SM: the server allows it (GUARD, SM, SS, CR, C on GET), but the route and menu exclude SM, and the modal says SM can only view.
- **Server:** GET `/profile-update-requests` and GET `/profile-update-requests/:requestId` (CR `view_request_profile_list`). PUT `/profile-update-requests/:requestId/action` (SS, CR, C; CR `request_profile_status_action`; `actionProfileUpdateRequestValidator`).
- **Files:** `components/common/profile-update-request/ProfileUpdateRequestList.tsx`, `modals/ProfileUpdateRequestModal.tsx`. Server `controllers/profileUpdateRequest/profileUpdateRequestController.ts`, `utils/validations/profileUpdateRequest/profileUpdateRequestValidator.ts`.
- **List params:** `page, limit, search, siteStatus, companyStatus, siteId, startDate, endDate (YYYY-MM-DD)`.
  - The server applies the dates in the company zone (`normalizeJoinDateToStoredInstant`).
  - The search matches employee names (regex).
  - The company sees only requests where `siteStatus` ∈ {APPROVED, ESCALATED}.
- **Columns:** employee name, site, site status, company status, requested at, action "Request details" (the modal shows old and new values).
- **Action:** `{action: 1 approve | 2 reject, rejectionReason}`. The server requires 10–250 characters for a reject reason (`validation.rejectionReason_too_short/too_long`). The buttons show only when `companyStatus` is PENDING and `siteStatus` is APPROVED or ESCALATED.
- **Statuses:** `ProfileUpdateStatus` PENDING **0**, APPROVED 1, REJECTED 2, ESCALATED 3. These numbers differ from the delete-request enum.
- **Simplify:** show the "before → after" table first, with two big buttons. State the 10-character minimum for a reason next to the box.

### 4.10 Peer verifications
- **Purpose:** ask checked-in colleagues to confirm that an employee is really at the site.
- **Who:**
  - Client: list for C, SS, SM, and CR with `peer_verification_list`. Assign, reassign and close for C, SS, and CR with `_add`, `_update`, `_close`. View for C, SS, and CR with `peer_verification_view`.
  - SM is excluded from the route and menu but allowed by the server list.
- **Server** (`/peer-verifications`):
  - POST `/`, GET `/sites`, GET `/checked-in-guards`: C, CR, SS; CR `peer_verification_add`.
  - GET `/colleagues`: any of `peer_verification_add`, `peer_verification_update`.
  - GET `/`: C, CR, SM, SS; `peer_verification_list`. GET `/:id`: `peer_verification_view`.
  - POST `/:id/close`: `peer_verification_close`. POST `/:id/reassign`: `peer_verification_update`.
- **Files:** `components/common/peerVerification/PeerVerificationList.tsx`, `modals/AssignPeerVerificationModal.tsx`, `modals/PeerVerificationViewModal.tsx`, `actions/peerVerificationAction.ts`. Validator: `utils/validations/peerVerification/peerVerificationValidator.ts`.
- **List:** params `page, limit, search, siteId, status, startDate, endDate`. Columns: ID, employee, colleague(s), assigned by, site, deadline, status (PENDING 0, VERIFIED 1, FAILED 2 with reason deadline / outside site / checked out, CLOSED 3), actions.
- **Assign:** `{siteId, guardId, colleagueIds[1–20], deadlineMinutes 5–240 (default 30)}`.
  - Errors include `peer_verification.guard_not_checked_in`, `guard_on_leave`, `guard_on_weekoff`, `colleague_not_checked_in`, `colleague_on_leave`, `already_pending`, `site_not_allowed`.
- **Close** (on pending or failed, only by the same "side" that created it): `{reviewNote ≤500}`. **Reassign** (failed only): `{colleagueIds, deadlineMinutes}`.
- **Bug:** the site filter calls the sites list **without** `isPermission=true`, so a CR without `site_list` gets an empty dropdown silently.
- **Simplify:** start it from the employee row ("Ask a colleague to confirm"). Pre-fill the site and the checked-in colleagues.

### 4.11 Selfie Request (missed selfie actions)
- **Purpose:** send selfie reminders to checked-in employees and review missed or late selfies.
- **Who:**
  - Client: C and CR with `missed_selfie_list` (page). Send: C, SS, and CR with `missed_selfie_send`. Approve or reject: C, CR, SS. Revoke a final result: C, and CR with `penalty_review`.
  - SM: the page says view only, but the route and menu exclude SM, while the server list allows SM.
- **Server** (`/selfie-reminders`):
  - `/checked-in-guards` and `/send`: C, CR, SS; `missed_selfie_send`.
  - `/:id/review`: C, CR, SS; **only** `missed_selfie_list`, so a CR with list permission alone can approve or reject through the API.
  - `/:id/revoke`: C, CR; `penalty_review`.
  - `/missed`, `/missed/export`, `/:id/action-history`: C, CR, SS, SM; `missed_selfie_list`.
- **Files:** `selfie-reminders/missed`, `components/common/selfieReminder/MissedSelfieList.tsx`, `ReviewSelfieReminderModal.tsx`, `SendSelfieReminderModal.tsx`, `actions/selfieReminderAction.ts`.
- **List:** tabs Sent, Responded, Missed (default; URL `?tab=`), Resolved. Params `{page, limit, listType, search, siteId, fromDate, toDate, assigneeUserType}`. The columns change per tab (assignee, site, sent by, attendance status, site status, company status, review action, actions).
- **Export:** GET `/selfie-reminders/missed/export` with the same filters plus `exportType` (1 Excel, 2 PDF), `arraybuffer`. File name `missed-selfie-actions-report-YYYYMMDDHHmmss.xlsx|pdf`.
- The penalty and payroll use of this list (`dayFinalActionsOnly`) belongs to the time inventory.
- **Simplify:** rename to "Selfie checks". Default to "Needs review" only and hide the other tabs under "History".

---

## 5. Sites

### 5.1 Site Management list (`site/list`)
- **Who:** C, and CR with `site_list`. SM has no access.
- **Server:** GET `/site/site-list`, A, SA, C, CR, SS (not SM); CR `site_list`.
- **Files:** `components/common/sites/SitesList.tsx`.
- **Params:** `{companyId, search, page, limit (10), isActive}`. Search keys: name, email, mobile.
- **Columns:** ID, name, email, mobile, status (toggle for C, or CR with `site_update`), actions.
- **Row actions:**

| Action | Client | Server |
|---|---|---|
| View → `view?id=&companyId=` | C, CR `site_view` | GET `/site/get-site` (also SM) CR `site_list`+`site_view` |
| Change password | C, CR `supervisor_site_changes_password` | §4.5 |
| Edit → `edit?id=` | C, CR `site_update` | PUT `/site/update-site` CR `site_list`+`site_update` |
| Delete (Swal) | C, CR `site_delete` | DELETE `/site/delete-site` CR `site_list`+`site_delete` |
| Status (Swal) | C, CR `site_update` | PATCH `/site/site-status` CR `site_list`+`site_update`; activating re-checks `package.Site_limit_exceeded` ("You have reached the maximum number of sites allowed in your package."); deactivating sends `forceLogout` to the site account |

- **Add button:** C, or CR with `site_add`.
- **Oddity:** for CR, the actions column shows only with `site_view`, `site_update` or `site_delete`. A CR with only the change-password permission sees no button.

### 5.2 Add / edit site
- **Files:** `site/add`, `site/edit`, `components/common/sites/AddSite.tsx`, `EditSite.tsx`, `SiteLocationPicker.tsx` (Leaflet map), `lib/siteRadius.ts`. Client `siteValidationSchema`, `siteEditValidationSchema`. Server `siteValidator`, `siteUpdateValidator` (`utils/validations/site/siteValidator.ts`).
- **Server gate:** POST `/site/add-site`, CR `site_list`+`site_add`, plus `checkPackageLimitMiddleware(SITE_MANAGEMENT)`.

| Field | Client | Server |
|---|---|---|
| `name` | 2–50, `^[a-zA-Z0-9\s]+$` and must contain a Latin letter | 2–50, `^[\p{L}\p{M}0-9\s_-]+$` (allows Arabic, `_`, `-`) |
| `email` | required email | required, max 100, unique |
| `mobile` | 8–20, `isSiteMobileNumberValid` | required 8–20, unique, `checkValidPhoneNumber` |
| `password` (add only) | required with complexity | 8–20 with complexity |
| `address` | 2–255 | 2–255; `country` 2–50 required; `countryId` required; `stateId`/`cityId` optional |
| `latitude` / `longitude` | −90..90 / −180..180; **defaults 22.307158 / 73.181221 (India)** | same ranges |
| `allowedRadius` (km) | 0.001–100, `,` or `.` decimal | 0.001–100 |

- **After add:** the server creates the SITE_MANAGEMENT user and tries to create a QR key; a QR failure does not block. A welcome email is sent with the password (product doc). The client toasts and goes to `list`.
- **Edit:** changing the email or mobile logs the site out ("Your credentials were updated. Please log in again.").
- **Simplify:** default the map to Kuwait or the company's country. Let the user search an address and draw the radius in metres ("100 m") rather than km.

### 5.3 View site and QR code
- **Files:** `site/view`, `components/common/sites/ViewSite.tsx`, `SiteQRSection.tsx`.
- **Shows:** name, active badge, basic info (email, mobile), location (full address, country, state, city, radius in km).
- **QR section:**
  - Shown to C, CR with `site_qr`, and A/SA.
  - Download PNG `site-qr-code-<siteId>.png` (512×512). Generate or Regenerate: POST `/site/regenerate-qr` (CR `site_list`+`site_qr`).
  - SM sees its own QR in **Settings → QR Code** (`selfService`, POST `/site/my-qr`, SM only).
- **Errors:** hard-coded "Failed to download QR code". A missing id pushes `/site/list` (without `lng`).

### 5.4 site-details (admin-only)
- `site-details` uses `components/common/company/site-list.tsx`. It is an Admin drill-down and is not in the route list, so it is **denied for C/CR/SM**.

### 5.5 Site supervisors
- **Who:**
  - List: C, CR with `site_supervisor_list`, SM (its own site, read only).
  - Add, edit, delete, status, change password: C, or CR with `site_supervisor_add`, `_update`, `_delete`, `_changes_password`. Never SM.
- **Server** (`/site-supervisor/`):
  - add: CR `site_supervisor_list`+`site_supervisor_add`; `siteSupervisorValidator`.
  - list: C, CR, SM; `site_supervisor_list`.
  - get: `site_supervisor_list` plus any of `site_supervisor_view`, `site_supervisor_update`.
  - update: `+site_supervisor_update` (`siteSupervisorUpdateValidator`). delete: `+site_supervisor_delete`. status: `+site_supervisor_update`.
- **Files:** `site-supervisor/{list,add,edit,view}`, `components/common/site-supervisor/SiteSupervisorList.tsx`, `AddSiteSupervisor.tsx` (also used for edit; edit without an id shows Error404), `ViewSiteSupervisor.tsx`. Validator `utils/validations/siteSupervisor/siteSupervisorValidator.ts`.
- **List:** params `{page, limit, search, isActive, siteId}`. Search keys: name, email, mobile. Filters: status, and site for C/CR with `site_list` (from `sitesList({isActive: "1"})`). Columns: ID, name, `supervisorNumber` (Site Supervisor ID), email, mobile, assigned sites, status toggle, actions (View, Change password, Edit, Delete).
- **Form:** the client **reuses `addGuardValidationSchema`**. The server fields match the employee form, with these differences:
  - `supervisorNumber` max 30 `^[A-Za-z0-9-]+$`, unique (`siteSupervisor.Supervisor_number_already_exists`).
  - `siteManagementIds` is an **array**, min 1 (`siteSupervisor.Site_required`); the sites must be assignable.
  - `leavePolicyId` must be a **site** policy (`LeavePolicyApplicableFor.SITE`, `siteSupervisor.Leave_policy_not_found`).
  - No guard type, no asset-return flag. `country` is optional.
  - On edit, an unchanged email or mobile is not re-checked for uniqueness (spaces ignored for mobile).
  - Documents: ≤5 files, jpeg/jpg/png/webp/pdf, 5 MB each, folder `document`; profile photo folder `profile`.
  - Site supervisors do not count toward the site limit.
- **Doc difference:** the product doc says a CR needs "Supervisor List / Supervisor Add" to create site supervisors. The code uses `site_supervisor_list`/`site_supervisor_add`; `supervisor_*` is the staff-account permission.

---

## 6. Staff accounts and roles

### 6.1 Roles (`role/list`, `role/add`, `role/edit`)
- **Who:** C, and CR with `supervisor_role_list`; add, update and delete need `supervisor_role_add`, `_update`, `_delete`. A CR cannot edit or delete their own role (client).
- **Server** (`/role/`):
  - POST `/role/add`: `supervisor_role_list`+`supervisor_role_add`; `createRoleValidator`.
  - GET `/role/list`: `supervisor_role_list`. GET `/role/details` and GET `/role/permission-list` have no check.
  - PUT `/role/edit` (`updateRoleValidator`) and PUT `/role/update-status?id=`: `supervisor_role_list`+`supervisor_role_update`.
  - DELETE `/role/delete?id=`: `+supervisor_role_delete`.
  - GET `/permission/list` (CR: no check).
- **Files:** `components/common/role/RoleList.tsx`, `RoleAdd.tsx`, `RoleEdit.tsx`, `actions/roleAction.ts`. Server `controllers/role/roleController.ts`, `utils/validations/role/roleValidator.ts`.
- **List:** params `{search, page, limit, status}`. Server search on `roleName`; `?isAll=1` returns active roles only. Columns: ID, role name, status toggle (C, or CR with `supervisor_role_update`), actions (Edit, Delete).
- **Form:**
  - `roleName`: client 2–100, `^[a-zA-Z0-9 ]+$`, needs a letter. Server: required, `^[\p{L}\p{M}0-9\s]+$` (`role.no_special_characters`), **no maximum**, unique (`role.role_name_already_exists`).
  - `permissionIds`: at least 1 (`role.permissions.required`). Ticked from the permission list grouped by module, with "Select all" and per-module select-all.
  - RoleAdd renames "Guard" modules to "Employee", moves "Change Company Password" into the "Company" group, and hides admin-only items. It matches module names in 4 languages with hard-coded strings.
- **Delete:** refused when any user has the role (`role.role_already_assign` "This role is currently assigned to a user and cannot be deleted.").
- **Status:** logs out all users of the role (see §2.5).
- **Bug:** the **"Add role" button is commented out for C and CR** (`RoleList.tsx` ≈ line 297). Companies can only edit the 9 default roles unless they type `/role/add` in the address bar, which the route list allows.
- **Full permission catalogue:** see `docs/native-apps/04-navigation-roles.md` §6.5 (171 `RolePermissionEnum` values; note the spellings `policy_List` and `incident_report_add_edit_responce`).
- **Simplify:** offer role templates with plain descriptions ("Supervisor: can see employees and attendance"). Show permissions as "See / Add / Change / Delete" columns per area, not 171 checkboxes.

### 6.2 Default roles
- `utils/helper/roleHelper.ts` inserts these roles when a company is created: CEO, HR, Finance, Operations Manager, General Manager, Supervisor, Technical Team, Engineering Team, Others. They come from `RoleTemplate` or the defaults, and **each has only `company_dashboard`**.
- So a new staff account sees only an empty dashboard until the owner edits the role. GET `/role/role-templates` lists the templates; template CRUD is Admin-only.

### 6.3 Member List: staff accounts (`supervisor/list`)
- **Purpose:** create and manage Company Role staff accounts (userType 4).
- **Who:** C, and CR with `supervisor_list`; add, update and delete need `supervisor_add`, `_update`, `_delete`. Change password needs `supervisor_supervisor_changes_password`, and a CR cannot use it on their own row.
- **Server:**
  - POST `/role/add-sub-admin`: `supervisor_list`+`supervisor_add`; `subAdminRoleValidator`.
  - PUT `/role/update-sub-admin` and PATCH `/role/update-sub-admin-status`: `supervisor_list`+`supervisor_update`; `updatedsubAdminRoleValidator`.
  - GET `/role/get-sub-admin`: `supervisor_list`. DELETE `/role/delete-sub-admin`: `+supervisor_delete`.
- **Files:** `components/common/supervisor/SuperVisorList.tsx`, `modals/SubadminModal.tsx`, `ChangePasswordModal`.
- **List:** params `{search, page, limit, isActive}`. Columns: ID, name, email, mobile, `roleId.roleName`, status toggle, actions (Edit, Change password, Delete).
- **Form** (modal; the role dropdown uses `roleList({isPermission: true})`):

| Field | Client (`subadminAddValidationSchema` / `subadminEditValidationSchema`) | Server |
|---|---|---|
| `name` | 2–50, must contain a Latin letter | 2–50, `PERSON_NAME_PATTERN` |
| `email` | required | email, unique in the company (case-insensitive) |
| `mobile` | 8–16 | 8–20, unique (`role.mobile_already_exists`) |
| `password` (add; optional on edit, removed when blank) | 6–20 rule plus regex 8–20 with complexity | 8–20 with complexity |
| `roleId` | required | must be the company's role (`role.Role_not_found_or_not_owned` 403) |

- **Events:** deactivating or deleting a member sends `forceLogout`. Changing their role sends **nothing** (§2.5).
- **Oddities:**
  - For CR, the actions column visibility checks a **non-existent** permission `supervisor_changes_password` (with `supervisor_update`/`supervisor_delete`), so a CR with only the change-password permission sees no actions.
  - The role dropdown may list inactive roles (UNVERIFIED).
- **Simplify:** call it "Staff". In the form: name, phone, role, auto password. Send the login details by SMS or email.

### 6.4 subadmin (admin-only)
- `subadmin/list` is A/SA only (route list), so it is **not used by C/CR/SM**.

---

## 7. Company setup

### 7.1 Settings page
- **Files:** `settings/page.tsx`, `components/common/settings/Setting.tsx`.
- **Tabs:**
  - My account (§1.6): C, SM, CR with `company_profile_view`.
  - Change password (§1.7): C, SM, CR with `company_changes_password`.
  - Company setting (§7.2): C, CR with `company_setting_view`.
  - QR Code: SM only (§5.3).
  - The Email SMTP tab is commented out; `/email-smtp/*` is Admin-only (`smtp_view`, `smtp_update`).
- A CR lands on the first tab it is allowed to see.
- The "Settings" sidebar group (Common, Selfie Reminder, Holiday, Attendance Grace) is a separate set of pages, §7.3–7.6.

### 7.2 Company setting (company profile)
- **Files:** `components/common/settings/CompanySetting.tsx`. Server validator `companySettingsValidator` (`utils/validations/company/companyValidator.ts`).
- **Server:** GET `/company/get-company-settings` (CR `company_setting_view`). POST `/company/create-company-settings` (CR `company_setting_view`+`company_setting_update`).
- **Fields:**

| Field | Client | Server |
|---|---|---|
| `companyName` | 2–100 | 2–100 |
| `address` | 2–255 | 2–255 |
| `countryId` | required | objectId; `country` name 2–50 required |
| `stateId`, `cityId` | optional | optional |
| `zipcode` | 4–10 | 4–10, `^[0-9A-Za-z\s-]+$` |
| `attendanceTimezone` | required; **locked once set** (`company_module.timezone_locked_message` "You can't change timezone after adding the timezone.") | optional, valid moment zone, filled from the country when empty; **the server accepts changes** |
| logo | `.svg` only (`error.select_only_svg_file`), folder `logo` plus a thumbnail | path |

- **Save:** C, or CR with `company_setting_update`. Messages `companySettings.Company_add_settings_updated` / `Company_settings_updated`.
- **Lookups:** countries from GET `/countries/list-countries?isAll=1`, `/list-states`, `/list-cities`; these routes **exclude SITE_MANAGEMENT**. The label "Attendance Timezone" is hard-coded.
- **Other company routes:** `/company/create-general-settings` (COMPANY only), `/company/get-time-zone`, `/get-time-format`, `/get-date-format`.
- **Simplify:** allow PNG/JPG logos (convert on the server). Explain why the time zone is locked, or let the owner change it with a warning.

### 7.3 Common settings
- **Files:** `settings/common-setting`, `components/common/settings/CommonSetting/CommonSetting.tsx` (client `adminCommonSettingValidationSchema`). Server `utils/validations/setting/settingValidator.ts` (`settingValidator`).
- **Server:** GET `/setting/get-setting` and `/setting/v2/get-setting` (CR `common_setting_view`). POST `/setting/add-update-setting` (CR `common_setting_view`+`common_setting_update`). Save is shown to C, or CR with `common_setting_update`.
- **Fields** (all minutes unless stated; server ranges):

| Field | Range |
|---|---|
| `earlyCheckInTime` | 5–120 |
| `autoCheckoutAfterShiftMinutes` | 5–480 |
| `profileUpdateThreshold`, `accountDeleteThreshold`, `leaveEscalationThreshold`, `attendanceApprovalEscalationThreshold` | 30–10080 |
| `supportTicketReminderInterval` < `supportTicketEscalationInterval` | 5–10080 |
| `complaintReminderMinutes` < `complaintEscalationMinutes` | 5–10080 |
| `leavePendingReminderIntervalMinutes` | 1–10080 |
| `guard/siteOneTime/Daily/WeeklyTaskReminderMinutes` (6 fields) | 30–1440 |
| `incidentReminderMinutes` | 15–10080 |
| `incidentAutoUnassignMinutes` | 60–10080 |
| `guardAssetReturnEnabled`, `guardLeavePolicyVisible` | boolean |
| `type` (required), `applyTo` 0/1 | — |

- **Simplify:** show the times in hours and minutes with presets ("2 hours"). Group them by topic, and keep the rarely used ones under "Advanced".

### 7.4 Selfie reminder settings
- **Files:** `settings/selfie-reminder-setting`, `components/common/settings/SelfieReminderSettings/SelfieReminderSettings.tsx`.
- **Server:** GET `/setting/selfie-reminder` (CR `selfie_reminder_setting_view`). PUT (`+selfie_reminder_setting_update`, `selfieReminderSettingValidator`).
- **Fields:** `selfieReminderEnabled` (bool), `selfieReminderCount` 0–20, `selfieActionTimeoutMinutes` 0–120, `selfieWarningUploadMinutes` 0–120, `selfieReminderResendCooldownMinutes` 0–1440, and `siteOverrides[]` per `siteId` with the same fields (nullable = inherit).

### 7.5 Holiday settings
- **Files:** `settings/holiday-setting`, `components/common/settings/HolidaySetting/HolidaySetting.tsx`. Server `utils/validations/holiday/holidaySettingValidator.ts`.
- **Server:** GET `/holiday-setting/get-holiday-setting` (CR `holiday_setting_view`). POST `/holiday-setting/add-holiday-setting` (CR `holiday_setting_view`+`holiday_setting_update`).
- **UI:** a month calendar with a year select (this year −5 … +10). Click a future day to add a title; a past day gives `holiday.past_day_error`. Remove with a Swal confirm.
- **Saving:** one "Save changes" sends `{holidays: [{title, date: "YYYY-MM-DD"}], removeHolidays: [...]}`. Editing is for C, or CR with `holiday_setting_update`.
- **Server rule** checks **only the first item** of `holidays`: title 2–255 `^[\p{L}\p{M}0-9 ]+$`, date not in the past (`new Date(date) < new Date()`).
  - A holiday for **today** fails.
  - If the first item sent is an existing past holiday, the save may fail (UNVERIFIED).
- **Simplify:** save each holiday as it is added. Show a list view next to the calendar.

### 7.6 Attendance grace settings
- **Files:** `settings/grace-configuration`, `components/common/settings/GraceConfiguration/*` (`GraceConfigContainer`, `AddEditGraceModal`, `ManageGroupModal`, `ManageGroupMembersModal`). Server `utils/validations/setting/graceConfigValidator.ts`.
- **Server:** `/grace-config` GET, baseline and resolve need CR `grace_setting_view`; POST, PUT and DELETE need `grace_setting_update`. `/guard-groups`: GET any of `guard_list`, `grace_setting_view`; writes `grace_setting_update`.
- **Fields:**
  - `scopeType`: COMPANY / SITE / GROUP / GUARD.
  - `lateCheckInTime` and `earlyCheckOutTime`: integers 0–240 minutes.
  - `guardId` / `guardGroupId` / `siteManagmentId` (sic) per scope.
  - `assigneeUserType`: GUARD 5 or SITE_SUPERVISOR 8.
- Employee groups are managed here. How grace is applied to attendance belongs to the time inventory.

### 7.7 Unused, demo or admin-only pages

| Page | Status |
|---|---|
| `settings/leave-setting`, `settings/availability-setting` | dead: removed from the route list and menu; backend routes commented out |
| `admin-setting` | Admin/Sub Admin only (`/admin-setting` GET/POST) |
| `package` | Admin/Sub Admin only. GET `/package/get-package` is allowed for C/CR (no CR check) but has no company page |
| `company` | Admin only (company CRUD). GET `/company/get-company` also allows COMPANY |
| `payment-card` | demo (CreditCard, DebitCard, COD, EMI, NetBanking; title "Payment Details"), not routed |
| `cart` | demo "Carts", not routed |
| `form` | 244-line demo (`BasicInfoForm`, `CartInfoForm`), not routed |
| `table/data-table`, `table/demo-table` | demo, not routed |
| `auth/register` | static demo (§1.4) |
| `calendar`, `chart` | demo or empty (§3.2) |
| `guard-details`, `site-details` | Admin drill-downs (§4.7, §5.4) |

---

## Bugs and risks found (summary, most serious first)

1. **`DELETE /gaurd/delete-all-guards-permanently`** (`controllers/guard/deleteGuardController.ts`) has its company filter **commented out**. Any Company, or CR with `employee_list`+`employee_delete`, can permanently delete **every guard on the platform**. No UI calls it. The backend owner should remove or fix it. The rebuild must never call it.
2. Several reads have **no server permission check**: the account delete request list, all dashboard endpoints, the sidebar counts, `/role/permission-list`, role details and the CR permission catalogue. `isPermission=true` is also used by edit pages and dropdowns.
3. Client-only rules the server does not enforce:
   - the time zone lock;
   - the 2-step code before resetting someone's password;
   - 18+ age for employees;
   - Latin-only names (the server is wider);
   - `/selfie-reminders/:id/review` needs only `missed_selfie_list` on the server.
4. Role handling:
   - toggling a role to **active** logs everyone with that role out;
   - moving a member to another role sends no event;
   - an emptied permission list is not stored;
   - the role status is not checked after sign-in.
5. Companies cannot add roles (button commented out). The default roles hold only `company_dashboard`.
6. A CR's language change silently fails without profile permissions.
7. After a password reset, the client calls the relative `router.push("auth/login")`. The `forceLogout` toast shows the raw key `auth.password_reset_by_admin`.
8. The holiday validator checks only the first item and refuses today.
9. Server regex searches are built from unescaped user text.
10. The site map defaults to a point in India. The peer verification site filter misses `isPermission=true`.

## Doc differences (product doc vs code)

| Product doc says | Code does |
|---|---|
| Site Management panel includes "Peer verification and missed selfie actions" and "profile update requests" | SM has no menu item or route for them; the server lists allow SM |
| CR creates site supervisors with "Supervisor List / Supervisor Add" | `site_supervisor_list` + `site_supervisor_add` (`supervisor_*` = staff accounts) |
| Site name allows letters, numbers, spaces, `_` and `-` | the server does; the portal refuses `_`, `-` and non-Latin letters |
| Company Role "such as CEO, HR, Finance, Sales, Operations, Technical Support" | the seeded roles are CEO, HR, Finance, Operations Manager, General Manager, Supervisor, Technical Team, Engineering Team, Others, each with `company_dashboard` only |
| Company Roles are created and managed by the company | Add role is hidden in the UI (§6.1) |
| Native doc: ≤5 documents of 5 MB, face check on the profile photo | same on the web, but the portal also caps the **total** at 5 MB |

## Simplify: the biggest wins for older users

1. **One sign-in page** at the main domain. One box takes an email or a phone number (Kuwait pre-selected), then the password. The user is sent to the right panel automatically. The "Forgot password" code and new password go on one screen.
2. **Dashboard = to-do list.** "Needs your action" tiles (leave, approvals, profile changes, delete requests, selfies) replace badges spread over 25 menu items.
3. **Short forms.** Employee and site supervisor forms in 3 steps, with only the required fields first. Generated passwords. Map search. Radius in metres.
4. **Words, not icons.** Every row action is a labelled button or one "More" menu. Each confirmation says what will happen.
5. **Roles as templates** with See / Add / Change / Delete per area, and the "Add role" button back.
6. **No Google Authenticator wall** for resetting a guard's password (use the owner's password or an SMS code).

## Open questions (only the owner can answer)

1. Sign-in redirect: should the backend accept **any** account type at one sign-in endpoint and return the panel to open? Today `checkLoginUserType` refuses other types with "User not found.".
2. Should Site Management see Peer Verification, Selfie Request and Profile Update Requests (read only), as the product doc says?
3. Should companies be able to create **new** roles, or only edit the 9 defaults?
4. Should the attendance time zone really be locked after the first save? (The server allows changes.)
5. Is Google Authenticator required for resetting staff and guard passwords, or can a simpler check replace it?
6. Should a role's "Activate" log its users out? (Probably not.)
7. May the rebuild allow Arabic names and site names, as the server already does?
8. Can `delete-all-guards-permanently` be removed from the backend?
9. Should "Delete my account" for a Company Role or Site Management user be approved by the company owner only (today) or also by Admin?

## Not covered

- Leave, leave policy, scheduling, attendance, manual entry, payroll, penalties and grace application (time inventory). Incidents, visitors, tasks, notes, deliveries, assets, policy, complaints, feedback, support, chat, news, announcements, notifications pages, send-email/notification, CMS, SOS and the public welcome page (operations inventory).
- The notification bell and page (see `inventory-admin-comms.md` §12). Networking, tokens, uploads, sockets and push (see `01-portal-networking.md`).
- Line-by-line detail of `EditGuard.tsx` (1859 lines) beyond what is listed. The full leave-policy-change preview contents. `ViewSiteSupervisor.tsx`. The internals of `ReviewSelfieReminderModal.tsx`/`SendSelfieReminderModal.tsx`. The grace modals. The fields of `SelfieReminderSettings.tsx` on the client (server rules are listed).
- Exact rate-limit numbers for sign-in and the change-credential endpoints (in `utils/rateLimitConfig.ts`).
- Admin-only pages (`company`, `package`, `subadmin`, `admin-setting`), apart from marking them admin-only.
