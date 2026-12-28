# Inventory: Company time, attendance and money (Company and Site Management panels)

Area: what the Company owner (userType 3), its staff accounts (Company Role, userType 4) and Site Management (userType 6) see and do about time, attendance and money in the old web portal: shifts, scheduling, workforce availability, change period, daily attendance, attendance approvals, manual entries, leave requests, leave policies, payroll (settings, salary history, month run, payslips), penalties, penalty options and site instructions.

Source: Next.js portal `portal/` and API `backend/` at commit `ea341bfb`. Read on 2026-12-28.

This file says what exists, what it calls, who may use it and what is unusual. It does not transcribe JSX. Read the portal files for layout detail.

## How to read this file

- Portal paths are relative to `portal/src/`. Pages live under `app/[lng]/[webUser]/(mainLayout)/`. Routes are written without the prefix: `/scheduling` means `/{lng}/company/scheduling` (or `/{lng}/site/scheduling`).
- `webUser` is `company` for Company (3) and Company Role (4), and `site` for Site Management (6). This file covers those two panels only. The Admin panel is in `docs/admin-web/`.
- Server calls live in `actions/*.ts` ("use server" functions that return `{status: 2, error, errorCode}` on failure). API paths come from `security/axios.ts` (`ADMIN_API_URL`) and are relative to the API base URL. The server spells the guard prefix `/gaurd`.
- Backend paths are relative to `backend/src/`.
- Account types (`UserType`): Admin 1, Sub Admin 2, Company 3, Company Role 4, Guard (employee) 5, Site Management 6, Site Supervisor 8.
- "Client gate" is what the portal checks (menu flag, route guard, button). "Server gate" is `JwtAuth([...types])` plus `checkUserPermissionMiddleware` on the route. "all-of" means every listed key is needed, "any-of" means one is enough.
- "Doc" is the owner's product documentation, `docs/product/maham-product-documentation.md`. Where it disagrees with code, code wins and the difference is listed under "Doc differences".
- UNVERIFIED marks something that could not be confirmed from code.
- Networking, encryption, tokens, uploads, sockets, push and i18n plumbing are in `docs/admin-web/01-portal-networking.md`. This file refers to it instead of repeating it.

## Facts that apply to every feature here

1. Client route guard. `helpers/routeConfiguration.ts` (`routeArray`) plus `context/MiddlewareProvider.tsx`. COMPANY (3), SITE_MANAGEMENT (6), SITE_SUPERVISOR (8) and ADMIN pass on user type alone. COMPANY_ROLE needs every `company` key of the entry unless it sets `differentMatch` (then any one). A failed check goes to `/permission_denied`. Special case: `/guard/view` opens for a COMPANY_ROLE that has `attendance_list` when the URL carries `isPermission=true` (`openedGuardFromAttendance`); the attendance list builds that link.
2. Menu. `components/data/menuData.tsx`. Company Role menu items show by flag: `cmpShiftingList` (`shifting_list`), `cmpInstructionList` (`instruction_list`), `cmpSchedulingList` (`scheduling_list`), `cmpEmployeeAvailabilityList` (`employee_availability_list`), `cmpLeavePolicyList` (`leave_policy_list`), `cmpLeaveList` (`leave_list`), `cmpPayrollList` (`payroll_setting_list`), `cmpAttendanceList` (`attendance_list`), `cmpAttendanceApprovalList` (`attendance_approval_list`), `cmpManualEntryList` (`manual_entry_list`), `cmpPenaltyList` (`penalty_list`), `cmpPenaltyOptionList` (`penalty_option_list`), `cmpMissedSelfieList` (`missed_selfie_list`). Company (3) sees every item. Groups: "Leave Management" (Leave policy, Leave), "Scheduling" (Shifting, Instruction, Scheduling list, Workforce availability), "Payroll", "Penalties" (Penalties, Penalty Options; the group link points at Penalty Options when the user lacks `penalty_list`), "Attendance" (Attendance, Approval list, Manual entry list), "Missed selfie actions" (Company and Role only), "Task Penalties" under Task. The Site Management menu (from line 1941) has Scheduling (Shifting, Instruction, Scheduling list; no availability), Leave, Attendance (all three) and Penalties; no Payroll, no Leave policy, no Penalty Options.
3. Server permission check. `checkUserPermissionMiddleware` (`middlewares/userPermission.ts`) checks only COMPANY_ROLE and SUB_ADMIN. COMPANY, SITE_MANAGEMENT and SITE_SUPERVISOR pass any permission list once `JwtAuth` lets them in. Default all-of; second argument `true` makes it any-of (`requiredPermissions.some`). Denied: HTTP 406 `permission.module_access_denied`. `JwtAuth` denial is HTTP 406 with an untranslated English "Access denied. Required roles..." message.
4. The bypass flag. The middleware skips the check when `req.method === "GET"` and `req.query.isPermission === "true"`. Writes are not affected. In this area the portal sends the flag on drop-down lists: sites (`sitesList`), guards (`getGuardList`), shifts (`shiftingList`), instructions (`getInstructionList`), active penalty options (`/penalty-options/active`), leave balances (`/gaurd/:guardId/leave-balances`), the guard picker in attendance, the payroll profile read (`getProfile({isPermission: true})`) and the guard view opened from attendance. Any Company Role can read those lists by adding the flag.
5. Permission catalogue. None of the permission keys in this area is in the code seeder (`utils/helper/permissionSeeder.ts` seeds about 20 other company keys). They live only in the database (`models/permissionModel.ts`, type 2 = company). The section "Permission keys used in this area" lists every key the code checks here.
6. Time zone. Every date the user picks or sees is meant to be in the company zone, `attendanceTimezone` (company setting). At this commit login (`controllers/user/authController.ts:171-190`) returns it for COMPANY, COMPANY_ROLE, SITE_MANAGEMENT and SITE_SUPERVISOR, and the profile also returns it. (`01-portal-networking.md`, written at 187463aa, says Company Role does not get it; that is out of date.) The portal keeps it in `adminData.attendanceTimezone` (`context/createAuthStore.ts:48,77`). Helpers: `helpers/timezoneHelper.ts` (`formatDateInTimezone`, default format `DD-MM-YYYY`; `getTimezoneTodayYmd`) and `lib/schedulingDateHelper.ts`. When the zone is missing they fall back to the browser zone (`moment.tz.guess()`). The portal sends plain `YYYY-MM-DD` strings; the server turns them into UTC instants with `toUtcStartOfLocalDay` / `toUtcEndOfLocalDay` in the company zone. Exceptions (browser time or UTC) are listed per feature.
7. Money. One currency, Kuwaiti dinar. `constants/currency.ts`: `APP_CURRENCY_CODE` and `APP_CURRENCY_SYMBOL` are `"KWD"`; `formatAppCurrency(amount)` returns `"KWD " + amount` and does not round. Its comment shows `KWD 10.500` (3 decimals, the normal KWD format: 1 dinar = 1000 fils), but every screen passes 2 decimals (`.toFixed(2)`) or the raw number. The server also rounds to 2 decimals (`controllers/payroll/newPayrollController.ts:1402-1403`, `controllers/penalty/penaltyController.ts:401,1221,1319`, `utils/helper/payrollHelper.ts:54,408,1214-1217`). Amount inputs allow at most 2 decimals (`helpers/penaltyAmountInputHelper.ts`; bonus input 5 integer digits and 2 decimals). `PENALTY_AMOUNT_MAX = 99999.99` on both sides (`utils/constants/penaltyAmountConstants.ts`, `helpers/penaltyAmountInputHelper.ts`). See open question 1.
8. Lists use `components/common/tables/DataTable.tsx` (TanStack). Page size 10 with a size selector and server paging (`page`, `limit`) unless noted. The "ID" column is a row number, shown in Arabic digits when the language is `ar` (`convertToArabicNumerals`). Paged responses are `{data: [...], meta: {total, page, limit}}`.
9. Exports follow `01-portal-networking.md` §11.1: GET with `exportType` 1 = Excel, 2 = PDF, `responseType: arraybuffer`; the browser names the file `<prefix>-YYYYMMDDHHmmss.<xlsx|pdf>` using browser time. The payroll modals build Excel on the client instead, with `lib/excelUtils.ts` `downloadExcel` (xlsx + file-saver), and export only the rows on screen.
10. Forms use Formik and zod through `createZodValidator`; client schemas are in `validation/validations.ts`. Server validators are zod files under `utils/validations/**`, wired with `validation("name")`. A failure is HTTP 422 `{error: {field: message}}` translated with `req.t`; `handleApiError(response, setFieldError)` puts messages under fields.
11. Confirmations use sweetalert2 with the API call inside `preConfirm`; feedback toasts (react-toastify) show the server `message`.
12. Latin-letter rule. Revoke reasons must contain a Latin letter (`/[A-Za-z]/`): `utils/validations/attendance/attendanceApprovalValidator.ts`, `utils/validations/attendance/manualEntryValidator.ts:74`, `utils/validations/penalty/penaltyValidator.ts:206,222`, and the client `modals/RevokePenaltyModal.tsx`. A reason written only in Arabic is refused with "Only digits and special characters are not allowed." (`penalty.revoke_reason_invalid`).
13. Uploads use `uploadS3File(files, folder)` (see `01-portal-networking.md`). Folders here: leave attachments `document`, payroll attachments `document`, penalty photos `image`.
14. Realtime. No screen in this area listens to a socket event itself. `context/SocketProvider.tsx:281-333`, on `notification` with type `new`, invalidates the sidebar counts and these list queries: `todayAttendanceSummary`, `attendance-approval-list`, `attendance-approval-tabs-pending-counts`, `penaltiesList`, `manual-entry-list`, `missedSelfieReminders`, `leave-list`, `site-leave-list` (and others outside this area). Nothing is emitted.
15. Sidebar badges come from GET `/dashboard/today-attendance-summary` (`todayAttendanceSummary`, `actions/authAction.ts:978`), fields `pendingApprovals`, `pendingApprovalsSiteSupervisors`, `pendingPenalties`, `pendingManualEntries`, `pendingLeaveRequests`, `pendingLeaveRequestsSiteSupervisors`, `pendingMissedSelfieActions`. Attendance badge = approvals (only when `canAddAttendanceApprovals`) + manual entries (only when the user can add or review them). Leave badge = `pendingLeaveRequests + pendingLeaveRequestsSiteSupervisors`. Penalties badge = `pendingPenalties`. Site Management gets 0 for the leave and penalty badges.
16. Site Supervisor (8). `menuData.tsx` (from line 2358) and many route entries include userType 8, but supervisors have no web panel slug (`01-portal-networking.md`). This file notes 8 only where a server rule depends on it.
17. Workforce tabs. Most lists here have two tabs, Employees (`assigneeUserType` 5) and Site Supervisors (8), kept in the URL as `?workforce=employee|siteSupervisor`.

---

## 1. Scheduling and shifts

### 1.1 Shifts (`/shifting`)

Purpose: shift templates per site (name, start time, end time) that schedules point to.

Who uses it

| Item | Client gate | Server gate |
|---|---|---|
| Menu and page | route `/shifting` [`shifting_list`] for 3, 4, 6 | GET `/shifting/shift-list`: JwtAuth 3, 4, 6, 8; [`shifting_list`] |
| Add button | Company, or Role `shifting_add` (hidden for site users) | POST `/shifting/add-shifting`: 3, 4; all-of [`shifting_list`, `shifting_add`]; validator `shiftingValidator` |
| Edit | Company with the site not deleted, or Role `shifting_update` | PUT `/shifting/update-shifting`: 3, 4; all-of [`shifting_list`, `shifting_update`]; `updateShiftingValidator` |
| Status badge toggle | Company with site not deleted, or Role `shifting_update` | PATCH `/shifting/shifting-status?shiftingId=`: 3, 4; all-of [`shifting_list`, `shifting_update`] |
| Delete | Company, or Role `shifting_delete` | DELETE `/shifting/delete-shifting?shiftingId=`: 3, 4; all-of [`shifting_list`, `shifting_delete`] |

Site Management: read-only list of its own site's shifts (site column and site filter hidden, badge not clickable, no add, edit or delete). The server scopes 6 to its own site and 8 to assigned sites.

Screens and files: `components/common/shifting/ShiftingList.tsx` (534 lines), `modals/ShiftingModal.tsx`; actions `actions/shiftingAction.ts`.

List

- Columns: ID (row number), Site (link `/site/view?id=&companyId=`, "Inactive" badge for an inactive site; hidden for site login), Shift name, Start time, End time (`hh:mm A`), Status badge.
- Filters: status All / Active / Inactive (sends `isActive` "", 1, 2); site select (hidden for site users and for a Role without `site_list`).
- Search: DataTable box, sent as `search`; server matches `shiftName` or the site name.
- Sort: server `startTime` ascending. Page size 10. Reads `response.meta.total` without a guard.

Form (ShiftingModal)

| Field | Type | Client (`validation/validations.ts:1614-1657`) | Server (`utils/validations/shifting/shiftingValidator.ts`) |
|---|---|---|---|
| Site | select (sites, `isPermission`) | required on add; cannot be changed on edit | `siteId` or `siteManagementId` required, "Site is required" |
| Shift name | select Morning / Afternoon / Evening | 2–100, ASCII regex | 2–55, trimmed, regex `^[\p{L}\p{M}0-9\s:_().-]+$`u |
| Start time, End time | time `HH:mm` | required; start ≠ end on add only | `HH:mm`; "Start time and end time cannot be same." End before start is allowed (overnight). |

- Duplicate: same site with identical start and end returns 409 "A shift with the same start and end time already exists for this site."
- Names like `Custom HH:mm-HH:mm` come from change period (1.3). When such a shift is edited the name is rebuilt from the times, and the server keeps custom names in sync (`controllers/shifting/shiftController.ts` update).
- Before opening Add, the portal loads `sitesList` (limit 500, `isPermission`) and shows a Swal "prerequisites missing" when there is no active site.

Actions

- Create: server checks the site is an active SITE_MANAGEMENT user of the company.
- Update: also recalculates gross minutes of schedules that have not started, in the company zone.
- Deactivate or delete is refused while active schedules use the shift (`Cannot_deactivate_shift_with_active_schedules`, `Cannot_delete_shift_with_active_schedules`). Delete is soft (`isDeleted = 1`, `isActive = 2`).
- After any change the list query is refetched.

Bugs and oddities

- Client name limit 100 vs server 55, client ASCII-only vs server Unicode. Harmless today because the name is chosen from three values.
- Edit skips the start ≠ end check on the client; the server still refuses.
- The description field is commented out in the form. Doc 2.2 lists "Description: optional".

Simplify: keep the three standard names as big buttons, show the shift as "07:00 AM → 03:00 PM (overnight)" when it crosses midnight, and open the add form with the site already chosen when the user came from a site.

### 1.2 Scheduling: list, add, edit, cancel, delete (`/scheduling`)

Purpose: assign an employee (guard) or a site supervisor to a site and shift for a date range. Creates the daily attendance rows the attendance screens use.

Who uses it

| Item | Client gate | Server gate |
|---|---|---|
| Menu and page | route `/scheduling` [`scheduling_list`] for 3, 4, 6 | GET `/scheduling/scheduling-list`: 3, 4, 8; [`scheduling_list`] (no 6) |
| Site Management list | uses another endpoint | GET `/scheduling/assigned-schedules`: 5, 6, 8; no permission check |
| "Add scheduling" button | Company or Role `scheduling_add` | POST `/scheduling/add-scheduling`: 3, 4; all-of [`scheduling_list`, `scheduling_add`]; `schedulingValidator` |
| Edit icon | Role `scheduling_update`, only when active, all linked records active and `toDate` > today | PUT `/scheduling/update-scheduling`: 3, 4; all-of [`scheduling_list`, `scheduling_update`]; `updateSchedulingValidator` |
| Cancel (click Active badge) | Role **`scheduling_delete`** (`canDeleteScheduling`), only when `toDate` > today and not deleted | PATCH `/scheduling/cancel-scheduling?schedulingId=`: 3, 4; all-of [`scheduling_list`, **`scheduling_update`**] |
| Delete icon | Role `scheduling_delete`, only before the start day | DELETE `/scheduling/delete-scheduling?schedulingId=`: 3, 4; all-of [`scheduling_list`, `scheduling_delete`] |
| View icon | always | none (data from the row) |

Site Management: read-only list through `/scheduling/assigned-schedules` (only active rows, `isCancel = 1`; date filter by overlap; sorted by `fromDate` ascending; scoped to its own site). No add, edit, cancel, delete or change period buttons.

Screens and files: `components/common/scheduling/SchedulingList.tsx` (1043 lines), actions `actions/schedulingAction.ts`, `modals/SchedulingModal.tsx` (692), `modals/SchedulingViewModal.tsx`, `modals/ChangeSchedulePeriodModal.tsx` (1037, see 1.3). `modals/ReassignGuardModal.tsx` (184) has no importer (dead). Backend `controllers/scheduling/schedulingController.ts` (2307 lines).

List

- Tabs: Employees / Site Supervisors (`?workforce=`), sent as `assigneeUserType`.
- Search box (`SearchInput`), sent as `search`. Server matches guard name, email, mobile; site name, email, mobile; shift name. The regex is built from user input without escaping.
- Date range (`DatePickerRange`, company zone), sent as `fromDate`, `toDate`. Server filters on the schedule's `fromDate` only, so a long schedule that started before the range is not found.
- Status: All / Active (`isCancel` 1) / Cancelled (2).
- Site filter (hidden for site users and for a Role without `site_list`), sent as `siteId`. Other server params: `assigneeId`, `shiftId`.
- Columns: ID, Name (link to guard or supervisor view), Site, Shift name (with "Inactive" badge), Shift time (`hh:mm A`), From date, To date (`formatDateInTimezone`, company zone, `DD-MM-YYYY`), Status badge.
- Sort: `createdAt` descending. Page size 10. GUARD filter also returns old rows without `assigneeUserType`.

Form (SchedulingModal)

| Field | Type, source | Client rules | Server (`utils/validations/scheduling/schedulingValidator.ts`) |
|---|---|---|---|
| Assignee type | Employee / Site Supervisor | required | `assigneeUserType` 5 or 8 only |
| Assignee | select: guards `getGuardList` (`isActive=1`, `isPermission`), supervisors `siteSupervisorList` (limit 500) | required | `assigneeId` required on create, "Assignee is required" |
| Site | select, auto-filled from the guard's `siteManagementId` or the supervisor's sites; locked while the schedule runs | required | `siteId` or `siteManagementId` required |
| Shift | select `shiftingList` (`siteId`, `isActive=1`, `isPermission`) | required | `shiftId` |
| Instructions | multi-select `getInstructionList` (`siteId`, `isPermission`) | optional | `instructions` objectId[]; must belong to the site |
| From date | date, default today in company zone, min today; locked once started | not in the past (company zone) | "From date must be today or a future date." |
| To date | date, min = from date | not in the past | "To date must be today or a future date.", "From date must be earlier than To date", "Invalid date format" |

- Arabic digits typed in the form are converted to Latin digits. Edit uses a looser schema.
- Update skips the future-date checks when the dates did not change.

Actions and server rules

- Create refuses today when the shift start has already passed (`Cannot_schedule_for_today`), before the join date (`Cannot_schedule_before_join_date`), and on overlap (`Conflict_guard_shift`, returned with **HTTP 404**). It then creates the daily attendance rows, sends a notification, and when the schedule starts today moves the guard's primary site and stops old chats (guard) or adds the site to the supervisor's sites.
- Update of a running schedule with a check-in today allows only `toDate` (≥ today) and `instructions`, otherwise 409 `Cannot_update_running_scheduling`. Cancelled rows cannot be updated.
- Cancel flips `isCancel`, but a cancelled schedule cannot be reactivated (`Cannot_reactivate_cancelled_scheduling`), past schedules are refused, and a same-day check-in blocks it. Cancel turns off the schedule's tasks and cancels scheduled tasks. The Swal text warns that tasks become inactive (HTML built in the Swal).
- Delete only before the start day (`Cannot_delete_started_scheduling`) and not with a same-day check-in. Soft delete; tasks off.
- After success: invalidates `scheduling-list` (and `attendance-list` after edit).

SchedulingViewModal shows name, assignee type, site, shift name and time, from and to dates, instructions.

Bugs and oddities

- Cancel: client checks `scheduling_delete`, server needs `scheduling_update`. Doc 4.7 agrees with the server. A Role with only update cannot see the cancel action; a Role with only delete sees it and gets 406.
- Conflict answered with 404 instead of 409.
- Date filter uses `fromDate` only (see List).
- Unescaped search regex.

Doc differences: none found beyond the cancel permission.

Simplify: one "Assign" form that starts from the person (site filled in automatically), a plain "Stop this schedule" button instead of clicking a badge, and a calendar strip per person showing which days are covered.

### 1.3 Change period (button on `/scheduling`)

Purpose: change the shift times for one or more people for part of an existing schedule, without deleting it.

Who uses it: header button "Change period" and the row icon (CalendarClock) for Company or Role `scheduling_update`. Server POST `/scheduling/change-period`: 3, 4; all-of [`scheduling_list`, `scheduling_update`]; validator `changePeriodSchedulingValidator`. Not in the Site Management panel.

Form (`modals/ChangeSchedulePeriodModal.tsx`)

- Site; assignee type; assignees (multi-select); schedule picker when more than one schedule overlaps (`schedulingListApi` with `isCancel=1`, limit 100); from date and to date (company zone).
- Shift mode radio: "old" (pick an existing shift of the site) or "new" (theme Morning / Afternoon / Evening plus `TimeInput` start and end). For today the start must be later than now.
- Body `{assigneeIds[], schedulingId, siteId, assigneeUserType, fromDate, toDate, startTime, endTime, shiftName?}`.
- Server: `assigneeIds` required ("Select at least one employee"), `startTime`, `endTime` `HH:mm` and not equal (overnight allowed), `shiftName` max 55.

Server behaviour: for each assignee it finds the one overlapping schedule and splits it into before / middle / after rows. The shift comes from `utils/helper/shiftResolveHelper.ts` `resolveShiftForTimes`: reuse an active shift of the site with the same times, else create one named after the chosen theme or `Custom HH:mm-HH:mm`. Answer `{successCount, total, results}` with message `Period_changed` or `Period_partial`, or 400 with the first error. The portal invalidates `scheduling-list` and `site-scheduling-list`.

Simplify: show a before/after picture of the person's days so the user sees what will change before saving.

### 1.4 Workforce availability (`/scheduling/employee-availability`)

Purpose: see who is free or about to become free, and which sites have no guard or no supervisor.

Who uses it: route [`employee_availability_list`] for 3, 4, **6**; menu only for Company and Role. Server GET `/scheduling/employee-availability`: 3, 4 only; [`employee_availability_list`]. Site tabs call GET `/dashboard/sites-without-assigned-guard` and GET `/dashboard/unassigned-site-managements` (JwtAuth 3, 4, 6; no permission check, so any Company Role can read them).

Screens and files: `components/common/guard-availability/GuardAvailabilityList.tsx`, `GuardAvailabilityFilters.tsx`, `SitesWithoutGuardPanel.tsx`, `hooks/useGuardAvailabilityQuery.ts`, `lib/guardAvailabilityPresentation.tsx`.

List

- Four tabs: Employees, Site Supervisors, Sites without guard, Sites without supervisor.
- People tabs: search by name (`search`); days filter All / Free / 1–7 days (`daysLeft`, `exactMatch=true`); `assigneeUserType`. Columns: ID, Name (link to guard or supervisor view), Site, Schedule from, Schedule to, Time left label.
- Site tabs: `search`, `page`, `limit`; columns Site name, Email, Status.
- Page size 10.

Bugs: route allows Site Management but the server refuses 6 (406).

Simplify: put "who is free tomorrow" at the top of the scheduling page instead of a separate page.

---

## 2. Attendance

### 2.1 Daily attendance list (`/attendance`)

Purpose: one row per person per day with check-in and check-out, selfies, location, hours and status; starting point for corrections.

Who uses it

| Item | Client gate | Server gate |
|---|---|---|
| Menu and page | route `/attendance` [`attendance_list`] for 3, 4, 6, 8 | GET `/attendance/daily-attendance/list`: 3, 4, 6, 8; [`attendance_list`] |
| Export Excel / PDF | same as page | GET `/attendance/daily-attendance/export-list`: 3, 4, 6, 8; [`attendance_list`] |
| Edit check-in / check-out | Company or Role `attendance_upsert_manual`, not today | POST `/attendance/manual/update`, `/attendance/manual/create`, `/attendance/manual/times`: 3, 4, 8; [`attendance_upsert_manual`] |
| Delete session | Company or Role `attendance_delete`, not today | DELETE `/attendance/delete_attendance?_id=`: 3, 4, 8; [`attendance_delete`] |
| Add manual entry for a day | `canManualAttendanceUpsert` (see 2.2) | POST `/attendance/manual/create` (above) |

Site Management: view only (no edit, delete or manual entry). Server scopes 6 and 8 to their sites.

Screens and files: `components/common/attendance/AttendanceList.tsx` (1015 lines), `AttendanceListItem.tsx` (1959), `SelfiePreviewModal.tsx`, `RenderTimelin` (timeline bar), `modals/LeaveMapViewModal.tsx` (map), `modals/AttendanceUpdateModal.tsx` (579), `modals/ManualEntryCreateModal.tsx` (551). Permission helpers: `helpers/attendanceManualApprovalHelper.ts`.

List

- Page size **31**, fixed, own `Pagination` component, no size selector.
- Date modes: last 30 days (default), monthly (month buttons plus year), range (`DatePickerRange`), today (from URL `?today`).
- Status: All / On time / Late (sent as `checkInTiming`) / Absent (`status` 2) / Leave (3). URL keeps `status`, `checkInTiming`, `today`, `workforce`.
- Site filter (hidden for 6 and 8 and for a Role without `site_list`); person filter (guard or supervisor list; Role sends `isPermission=true`); workforce tabs.
- Columns: Date, Name, Site, Visual (timeline bar), Effective hours, Gross hours, Log.
- Row content (AttendanceListItem): site and person links (person link carries `isPermission=true`); check-in and check-out as `DD/MM/YYYY hh:mm A` in the company zone; check-in and check-out selfies and selfie-reminder photos (SelfiePreviewModal); location on a map; status labels present, absent, leave, holiday, week off, scheduled, full day off, auto checkout, missing; penalty labels "(KWD x)" with the raw amount.
- Server statuses (`DailyAttendanceStatus`): PRESENT 1, ABSENT 2, LEAVE 3, HOLIDAY 4, CMP_NOT_AVAILABLE 5, SCHEDULED 6. Server default range: last 30 days in the company zone.
- Export: `exportAttendanceListApi` with `fromDate`, `toDate`, `assigneeId`, `assigneeUserType`, `siteId`, `status`, `checkInTiming`, `exportType`; file `attendance-list-report-YYYYMMDDHHmmss.xlsx|.pdf`.

Bugs and oddities

- "Last 30 days" on the client is built from the browser's `toISOString()` (UTC date), with `endDate` = tomorrow, not the company zone. In Kuwait (UTC+3) between 00:00 and 03:00 the range is one day behind.
- The GET list also writes: it clears stale penalty stamps and marks elapsed no-shows absent. Opening the page changes data.
- `searchText` state exists but is not used.
- The server delete has no "not today" rule; only the client hides the button.

Simplify: open on "Today" with three big counters (present, late, absent) and a single "Fix this day" button per row that leads to one correction form (edit times, mark absent, or add a manual entry).

### 2.2 Correcting attendance from the list (edit, delete, manual entry)

Purpose: change a past day's check-in or check-out, delete a session, or create a manual entry when the person forgot to punch.

Client rules (`helpers/attendanceManualApprovalHelper.ts`)

| Helper | True for |
|---|---|
| `canListAttendanceApprovals` | users with the approval list page |
| `canAddAttendanceApprovals` | Company and Site Supervisor always; Role `attendance_approval_add`; Site Management never |
| `canListManualEntries` | users with `manual_entry_list` |
| `canAddManualEntries` | Company, Site Supervisor, Role `manual_entry_add` |
| `canReviewManualEntries` | Company, Role `manual_entry_add` (same key as create) |
| `canManualAttendanceUpsert`, `canEditAttendanceSession`, `canDeleteAttendanceSession` | Company, or Role `attendance_upsert_manual` / `attendance_delete` |

- "Add manual entry" shows when the user may upsert, the day is not today, there is no pending approval or manual entry for the day, and (for a supervisor actor) only on guard subjects.
- AttendanceUpdateModal: edit check-in or check-out; it uses `createManualEntryRequest` or `applyManualEntry` and asks for a reason and, for a penalty action, an amount.
- Delete: Swal confirm, then DELETE `/attendance/delete_attendance?_id=`.

Server validators (`utils/validations/attendance/attendanceValidator.ts`)

- `manualAttendanceUpdateValidator`: `type` 1 (check-in) or 2 (check-out), `attendanceId`, `date` (ISO date), `time` `HH:mm`.
- `manualAttendanceCreateValidator`: `guardId`, `schedulingId`, `date`, `checkInTime` and `checkOutTime` (both required unless the action is absent; `At_least_one_time_required`), `actionType` 1 PENALTY_DEDUCTION / 2 HALF_DAY / 3 ABSENT (enum also has 4 DELETE_ATTENDANCE, 5 EDIT_ATTENDANCE), `penaltyAmount` > 0 for a penalty, `reason` 2–500 required, `attendanceId` optional. Handled by `manualEntryController.submitManualEntryCreate`.
- `manualAttendanceTimesValidator`: `guardId`, `schedulingId`, `date`, `checkIn`, `checkOut` required.
- PATCH `/attendance/:attendanceId/status` (3, 4; [`attendance_upsert_manual`]) exists with its validator commented out; the portal does not call it.

Money: penalty amount 2 decimals, KWD, max 99999.99.

### 2.3 Attendance approvals (`/attendance-approval`, `/attendance-approval/details`)

Purpose: late check-in and early check-out requests that need a decision. Two steps: site supervisor review (`siteStatus`), then the company decision (`companyStatus`).

Who uses it

| Item | Client gate | Server gate |
|---|---|---|
| Menu, list, details | route [`attendance_approval_list`] for 3, 4, 6, 8 | GET `/attendance/approval/list`, `/attendance/approval/detail`: 3, 4, 5, 6, 8; any-of [`attendance_approval_list`] |
| Approve, Reject | `canAddAttendanceApprovals` (Company, Role `attendance_approval_add`) | POST `/attendance/approval/approve`, `/attendance/approval/reject`: 3, 4, 8; any-of [`attendance_approval_add`] |
| Revoke penalty | Company or Role `penalty_review` | POST `/attendance/approval/revoke-penalty`: 3, 4; [`penalty_review`] |

Site Management: list and details, view only.

Screens and files: `components/common/attendance-approval/AttendanceApprovalList.tsx` (1011 lines), `AttendanceApprovalDetails.tsx` (472) and its sections, `modals/AttendanceApprovalApproveModal.tsx`, `modals/AttendanceApprovalRejectModal.tsx`, `modals/RevokePenaltyModal.tsx`, `SelfiePreviewModal`.

List

- Tabs Employees / Site Supervisors; per-tab pending counts (`attendance-approval-tabs-pending-counts`).
- Filters: status All / Pending / Approved / Rejected / Escalated; site; type (Late check-in 1, Early check-out 2); date range (company zone); search. Query names `page`, `limit`, `search`, `status`, `siteStatus`, `companyStatus`, `type`, `fromDate`, `assigneeUserType`.
- Columns: ID, Name, Type, Scheduled time, Actual time, Site status, Company status, Created at; actions Approve, Reject, Revoke.
- Statuses: PENDING 1, APPROVED 2, REJECTED 3, ESCALATED 4. Page size 10.
- The same component is reused inside payroll with `revocableOnly` (loads 500 rows and pages on the client).

Forms (`utils/validations/attendance/attendanceApprovalValidator.ts`)

- Approve: `{approvalRequestId}`.
- Reject: `{approvalRequestId, rejectionReason (2–500), rejectionActionType}` with 1 FULL_DAY_ABSENT, 2 HALF_DAY_LEAVE, 3 PENALTY_DEDUCTION; for 3 also `penaltyAmount` > 0 and `penaltyOptionId` (an active option). The reject modal loads active penalty options and pre-fills the amount; client mirrors 2–500.
- Revoke: `{approvalRequestId, revokeReason (must contain a Latin letter), attendanceAction "approve" | "keep_previous"}`.

After an action the list, the tab counts and the sidebar summary refresh.

Simplify: show approvals as cards ("Ali was 25 min late at Site X — Accept / Refuse") with the three refusal outcomes as large buttons.

### 2.4 Manual entries (`/manual-entry`, `/manual-entry/details`)

Purpose: requests (mostly from site supervisors) to add or change a day's attendance by hand, and the company's decision.

Who uses it

| Item | Client gate | Server gate |
|---|---|---|
| Menu, list, details | route [`manual_entry_list`] for 3, 4, 6 | GET `/attendance/manual/list`, `/detail`, `/shift-context`: 3, 4, 5, 6, 8; any-of [`manual_entry_list`] |
| Approve, Reject | `canReviewManualEntries` (Company, Role `manual_entry_add`) | POST `/attendance/manual/approve`, `/attendance/manual/reject`: 3, 4; any-of [`manual_entry_add`] |
| Revoke penalty | Company or Role `penalty_review` | POST `/attendance/manual/revoke-penalty`: 3, 4; [`penalty_review`] |
| Cancel own request | not on the web | POST `/attendance/manual/cancel`: 8 only |

Site Management: list and details, view only.

Screens and files: `components/common/manual-entry/ManualEntryList.tsx` (969 lines), `ManualEntryDetails.tsx` (525) and panels, `modals/ManualEntryApproveModal.tsx`, `modals/ManualEntryRejectModal.tsx`, `modals/ManualAttendanceApprovalPromptModal.tsx`.

List

- Tabs Employees / Site Supervisors with pending counts (`MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY`).
- Filters: status All / Pending / Applied / Rejected / ... (`status`, a number or a comma list); created date range (`fromDate`, `toDate`); site (`siteManagementId`); site supervisor (`siteSupervisorId`); search; `hasPenalty` from the URL. Server also takes `shiftDate`.
- Columns: index, Name, Site, Shift date, Created at, Created by, Shift time, Action, Session time, Status; row actions Approve, Reject, Revoke.
- Statuses: PENDING 1, APPLIED 2, REJECTED 3, CANCELLED 4, SUPERSEDED 5, REVOKED 6. Page size 10 (server default 10).

Forms (`utils/validations/attendance/manualEntryValidator.ts`)

- Approve: `{requestId, appliedActionType 1|2|3, appliedCheckInTime, appliedCheckOutTime, appliedPenaltyAmount > 0}`.
- Reject: `{requestId, rejectionReason 2–500}`.
- Cancel: `{requestId}` (supervisor only).
- Revoke: reason with a Latin letter.

Bugs and oddities: the same key `manual_entry_add` allows both creating and approving manual entries, so a Role that can file requests can also approve its own.

Simplify: merge 2.3 and 2.4 into one "Needs your decision" inbox with a filter by kind.

### 2.5 Selfie and location rules shown on the web

- The attendance row shows the check-in selfie, the check-out selfie and selfie-reminder photos, opened in `SelfiePreviewModal`; the location opens on a map (`LeaveMapViewModal`).
- Approval details show the related selfies the same way.
- The rules themselves (reminder times, grace, missed-selfie penalties) are set in settings pages outside this area (see Not covered).

---

## 3. Leave

### 3.1 Leave requests (`/leave`, `/leave/details`)

Purpose: see, file, approve, reject, edit and cancel leave for employees and site supervisors. Two steps: site review (`siteStatus`, by the site supervisor), then the company decision (`companyStatus`). Days are taken from the balance when the request is saved and given back on rejection or cancellation (Doc 6).

Who uses it

| Item | Client gate | Server gate |
|---|---|---|
| Menu and list | route `/leave` [`leave_list`] for 3, 4, 6, 8; badge (fact 15) | GET `/leave/leave-list`: 3, 4, 5, 8; any-of [`leave_list`, `payroll_release`] (no 6) |
| Site Management list | own endpoint | GET `/leave/get-site-leave-list`: 6, 8; no permission check |
| Export Excel / PDF | same as list | GET `/leave/export`: 3, 4, 5, 6, 8; any-of [`leave_list`, `payroll_release`] |
| Details page | route `/leave/details` all-of [`leave_list`, `leave_view`]; View icon for Company and Site always, Role `leave_view` | GET `/leave/leave-details/:leaveId`: 3, 4, 5, 6, 8; [`leave_view`] |
| "Apply leave" button | Company, Role `leave_add` | POST `/leave/apply-leave`: 3, 4, 5, 8; **no permission check**; validator `leaveValidator` |
| Edit (same modal, sends `_id`) | `canEditLeave`: Company, or Role `leave_list` + `leave_update`; row not cancelled, salary not released, not policy-changed, company status not Rejected (`canAdminEditLeave`); never Site | POST `/leave/apply-leave` (same, no permission check) |
| Approve, Reject | `canUserActOnLeave` and (Company or Role `leave_status_update`); company may act only after the site step (site status Approved, Rejected or Escalated) and while company status is Pending | POST `/leave/update-leave-status`: 3, 4, 8; [`leave_status_update`]; `approveLeaveValidator` |
| Bulk approve / reject (payroll month review) | inside Run payroll (4.4) | POST `/leave/bulk-update-leave-status`: 3, 4; [`leave_status_update`]; `bulkApproveLeaveValidator` |
| Cancel | `canCancelLeave`: Company or Role `leave_list` + `leave_update`; only final-approved leave, not policy-changed, every date on or after the first day of last month (company zone) | PUT `/leave/:leaveId/cancel`: 3, 4, 5, 8; all-of [`leave_list`, `leave_update`]; `leaveCancelValidator` |

Site Management: list (through `get-site-leave-list`), export and details, view only. No apply, edit, approve, reject or cancel.

Screens and files: `components/common/leave/LeaveList.tsx` (1289 lines), `LeaveDetails.tsx` (726) and its timeline files, `modals/ApplyLeaveModal.tsx`, `modals/LeaveRejectModal.tsx`, `modals/BulkLeaveApproveRejectModal.tsx`; rules in `helpers/leaveApprovalStatusHelper.ts` and `helpers/leaveCancellationDateHelper.ts`; actions `actions/leaveAction.ts`; backend `controllers/attendance/leaveController.ts`, `utils/helper/leaveListFilterHelper.ts`.

List

- Tabs Employees / Site Supervisors (`assigneeUserType`).
- Filters: status All / Pending 1 / Approved 2 / Rejected 3 / Escalated 4 / Cancelled 99 (99 is a client sentinel for "cancelled by an actor"; the server enum is PENDING 1, APPROVED 2, REJECTED 3, CANCELED 4); site; date range (company zone, `startDate`, `endDate`); search. Server also reads `siteStatus`, `companyStatus`, `leaveType`, `siteId`, `isAll`. The old Paid / Unpaid / Comp-off / Floater type filter is commented out.
- Site filter fallback loads up to 5000 rows (`SITE_FILTER_FETCH_LIMIT`) and filters on the client.
- Columns: ID, Name, Applied by, Leave type, Start date, End date, Applied on, Site status, Company status, Site.
- Row actions: View, Edit, Approve (`{leaveId, status: 2}` after a Swal), Reject (LeaveRejectModal), Cancel (Swal, PUT cancel).
- Before opening details for an inactive or deleted person, a warning Swal "Employee inactive or deleted" is shown.
- Export: `isAll: true` plus the filters; files `leave-list-report-YYYYMMDDHHmmss.xlsx|pdf`. Page size 10.

Apply / edit form (ApplyLeaveModal)

| Field | Client (`applyLeaveValidationSchema`, `editLeaveValidationSchema`) | Server (`utils/validations/leave/leaveValidator.ts`) |
|---|---|---|
| Person (`assigneeId`) | required ("guard required"); omitted when the user applies for themself | required for company actors (`validation.guardId_required` / `guardId_invalid`) |
| Leave type (`companyLeaveTypeId`) | required, 24-hex id; list from the person's policy | objectId |
| Dates (`leaveDate[]` with `date`, `durationType` 1 first half / 2 second half / 3 full day) | from date must be no later than the end of the 3rd month ahead (`leave.from_date_within_three_months`); to date required | at least one; each needs `date` and a valid `durationType`; sorted range must be valid |
| Reason | 5–500 on apply; not editable on edit (old reason kept) | 2–300 ("Reason must be less than 300 characters.") |
| Attachments | PNG, JPG, WEBP, PDF; max 5; 5 MB each; folder `document`; thumbnails; required when the leave type needs a medical document (`policyErrors.medicalDocument`) | arrays `attachments`, `removeAttachments` |

- Balance shown from `remainingDays` (or `allocatedDays - takenDays`).
- Edit sends empty `attachments` and `removeAttachments`, so files cannot be changed when editing.
- Server rules per Doc 6 (controller checks not traced line by line, UNVERIFIED): at least one working day after holidays and week-offs, no duplicate or overlapping pending/approved date, not before the join date, not in a month whose salary is released, enough balance.

Reject form (LeaveRejectModal): `{leaveId, status: 3, rejectionReason}`; client 5–500 (`leaveRejectValidationSchema`); server only "required" and at least 2 characters, no maximum.

Details page: person info (name, email, type), applied by, applied on, leave type, dates with duration, total days, reason, attachments (images open in a preview, PDFs by link; thumbnail from `thumbnail` or the S3 key), site supervisor approval block, company approval block (by, on, reason), edit history timeline. Approve, reject, edit and cancel are also on this page with the same gates.

Bugs and oddities

- `/leave/apply-leave` has no permission check: a Company Role without `leave_add` or `leave_update` can file or edit leave by calling the API.
- Reason limits differ (client 5–500, server 2–300); a 301–500 character reason passes the form and fails on the server.
- `leaveEditValidator` exists but no route uses it.
- Native inventory `docs/native-apps/inventory-time-pay.md` says the list needs both `leave_list` and `payroll_release`; the code passes `true` (any-of).

Doc differences: Doc 10.1 lets the company cancel leave in general; the portal shows Cancel only on final-approved leave. Doc 10.2 allows editing only before the leave start date; the portal lets the company edit after the start as long as the salary is not released.

Simplify: one "Request leave" form with a calendar where the user taps days (half day by a second tap), the balance shown next to each leave type, and approvals as the same "Needs your decision" inbox as attendance.

### 3.2 Leave policies (`/leave-policy/list`, `/leave-policy/add`, `/leave-policy/view`)

Purpose: company leave policies (year type, who they apply to) and their leave types (days per year, carry forward, notice rules, medical document).

Who uses it

| Item | Client gate | Server gate (`routes/companyLeavePolicy/`, mounted at `/company-leave-policy`) |
|---|---|---|
| Menu, list, view | route [`leave_policy_list`] for 3, 4 | GET `/company-get-leave-policies` (also used to read one policy): 3, 4, 5; [`leave_policy_list`]; GET `/company-get-leave-types`: 3, 4, 5, 8; [`leave_policy_list`] |
| "Add leave policy" button and `/leave-policy/add` | **no permission check** beyond `leave_policy_list` | POST `/company-add-leave-policy`: 3, 4; all-of [`leave_policy_list`, `leave_policy_upsert`]; `companyLeavePolicyValidator` |
| Year-type check while adding | same | GET `/company-check-leave-year-type?leaveYearType=&applicableFor=`: 3, 4; all-of [list, upsert] |
| Add / edit leave type, toggle its status (view page) | Company or Role `leave_policy_upsert` | POST `/company-add-leave-type?policyId=`, PUT `/company-update-leave-type?leaveTypeId=` (`updateLeaveTypeValidator`), PATCH `/company-update-leave-type-status?leaveTypeId=`: 3, 4; all-of [list, upsert] |

Not in the Site Management panel. `/leave-policy` itself renders nothing (all code commented out).

Screens and files: `components/common/company-leave-policy/LeaveList.tsx` (279 lines), `AddLeavePolicy.tsx` (1510), `ViewLeavePolicy.tsx` (1597), `companyLeavePolicyEnums.ts`, `utils/leavePolicyUtils.ts`; actions `actions/companyLeavePolicyAction.ts`. Legacy and unused: `components/common/leave-policy/{PaidLeave,UnpaidLeave,CompOffLeave,FloaterLeave}` with `actions/leavePolicy.ts` (`/leave-policy/get-leave-policy1`, `/leave-policy/add-leave-policy1`).

List: columns #, Policy name, Leave year type (Calendar 1 / Financial 2 / Anniversary 3), Applicable for (Employee 1 / Site supervisor 2 / Both 3), Total leaves; action View. Filters leave year type and applicable for (`leaveYearType`, `applicableFor`); search; page size 10.

Form (add policy; server `utils/validations/companyLeavePolicy/companyLeavePolicyValidator.ts`)

| Field | Client | Server |
|---|---|---|
| Policy name | max 50, only A–Z, a–z, 0–9 and single spaces (`sanitizeLeaveAlphabeticNameInput`) | 2–50, `^[\p{L}\p{M}0-9]+( [\p{L}\p{M}0-9]+)*$`u ("Only alphanumeric characters are allowed") |
| Leave year type | select 1/2/3 | required enum |
| Applicable for | select 1/2/3 | required enum |
| Financial year start | date, only for Financial | required when Financial (`financial_year_start_required`) |
| One policy per year type and applicable-for | the check endpoint answers `{exists, message}`; the form blocks saving | same rule in the controller |
| Leave types (at least one) | rows | `at_least_one_leave_type` |
| ‣ Leave name | max 50, same ASCII rule | 1–50, Unicode letters and digits |
| ‣ Leave code | max 10 | max 10, `^[A-Z]+$` |
| ‣ Paid / unpaid (`leaveType` 1 / 0) | toggle | required |
| ‣ Eligible after days | number | ≥ 0 |
| ‣ Days per year | number | integer 1–365 |
| ‣ Carry forward days | digits only, max 365 | integer 0–365 and not above days per year |
| ‣ Medical document required | toggle | boolean |
| ‣ Advance notice required + rules (`advanceNoticeDays[]`: `leaveDays`, `applyBeforeDays`) | rows | at least one rule when required; `leaveDays` ≥ 0.5 with one decimal, unique; `applyBeforeDays` integer ≥ 1 |

Bugs and oddities

- Client allows only English letters in names; the server accepts Arabic. Arabic policy names cannot be typed.
- The Add button and add page are open to every Role with `leave_policy_list`; saving needs `leave_policy_upsert`, so such a Role fills the whole form and then gets 406.

Simplify: start from a ready-made Kuwait policy (annual, sick, emergency) that the owner only adjusts.

### 3.3 Leave balances and policy change of one person

Shown on the guard and site supervisor views, not in this area: GET `/gaurd/:guardId/leave-balances` (optional `isPermission`), GET `/gaurd/:id/leave-policy/can-change`, PUT `/gaurd/:id/leave-policy/change`, POST `/gaurd/:id/leave-policy/confirm` (`modals/GuardLeaveBalanceModal.tsx`, `modals/GuardLeavePolicyChangeModal.tsx`). See Not covered.

---

## 4. Payroll

Facts for payroll

- Month and year are numbers (`month` 1–12). The server month rules use **UTC** (`utils/validations/payroll/payrollValidator.ts` `isPastMonth`, `isCurrentMonth` with `moment().utc()`), not the company zone: from 00:00 to 03:00 Kuwait time on the 1st, the server still thinks it is the previous month.
- The portal's month cards use browser time (`moment()`).
- A payroll setting (wages and bank) is created automatically, with zeros, when a guard or supervisor is added (`controllers/guard/guardController.ts` near line 1393, `controllers/siteSupervisor/siteSupervisorController.ts`). The `/payroll/add` page renders an empty fragment; `components/common/payroll/AddPayRoll.tsx` (579 lines) is unused; POST `/payroll/payroll-setting/create` (`payrollSettingValidator`) stays reachable by API.
- Money: KWD through `formatAppCurrency`; payslip and dashboard values use `.toFixed(2)`; list and history show the raw number.
- Not in the Site Management panel (no menu, routes for 3 and 4 only).

### 4.1 Payroll list (`/payroll/list`)

Purpose: everyone's wages, with links to edit, salary history, payslips and the month run.

| Item | Client gate | Server gate (`routes/payroll/payrollSettingRoutes.ts`, prefix `/payroll/payroll-setting`) |
|---|---|---|
| Menu and page | route [`payroll_setting_list`] for 3, 4 | GET `/list`: 3, 4; [`payroll_setting_list`] |
| Edit icon | Company or Role `payroll_setting_update` | see 4.2 |
| Salary history icon | Company (and Site in code) or Role `payroll_setting_history_list` | see 4.3 |
| Payslip icon | Company or Role `payroll_summary` | see 4.5 |
| "Run payroll" button | Company or Role `payroll_release` | see 4.4 |

- Actions column shows only for Company or a Role with any of `payroll_setting_update`, `payroll_summary`, `payroll_setting_list`, `payroll_setting_history_list`.
- Tabs Employees / Site Supervisors (`assigneeUserType`). Search box ("name, email"), sent as `search`. Page size 10.
- Columns: ID, Name (link to guard or supervisor view), Email, Basic wage, Gross wage, Net wage (`formatAppCurrency`, raw value).
- `handleViewData` pushes `view?id=` but there is no `/payroll/view` page (unused handler).

### 4.2 Edit wages and bank details (`/payroll/edit?id=`)

Route all-of [`payroll_setting_list`, `payroll_setting_update`]. Server: GET `/get?payrollSettingId=` (3, 4, **no permission check**), GET `/date-limit/:guardId` (3, 4, **no permission check**, answers `{minDate: "YYYY-MM"}`), PUT `/update` (3, 4; all-of [`payroll_setting_list`, `payroll_setting_update`]; `updatePayrollSettingValidator`).

| Field | Client (`payRollValidationSchema`) | Server (`utils/validations/payroll/payrollSettingValidator.ts`) |
|---|---|---|
| Person | read-only name | `guardId` |
| Basic wage, Gross wage, Net wage | number ≥ 0, required | number ≥ 0, required |
| Effective date (`effectedDate`) | month input `YYYY-MM`, min = `minDate` or the current month | `^\d{4}-\d{2}$` and not before the month after the latest released salary (or the join month): "effected date cannot be before {limit}" |
| Account number | 9–18 digits | 9–18 digits |
| Account holder name | 2–55, `^[A-Za-z\s]+$` | 2–55, `PERSON_NAME_PATTERN` |
| Bank name | 2–55, `^[A-Za-z0-9\s]+$` | 2–55, no pattern |
| SWIFT code | 8–16, letters and digits | 8–16, no pattern |
| Hidden: `hourlyWage`, `overTimeWage` (default 1), `attachments` (folder `document`), `removeDocument` | sent as is | `notes`, `pfContribution`, `pfContributionType` optional |

- Stored effective date is the 1st of the month in UTC (`Date.UTC`), read back with `toISOString().substring(0, 7)`: consistent.
- Success: hardcoded English toast "Payroll updated successfully.", back to the list, invalidates `payrollList`.
- No check that net ≤ gross or that basic ≤ gross.

### 4.3 Salary history (`/payroll/salary-history?guardId=`)

Route: company [`payroll_setting_history_list`] (admin [`employee_salary_history_view`]) for 1, 2, 3, 4. Server GET `/payroll/payroll-setting/history?guardId=`: 1, 2, 3, 4, 5, 8; Role [`payroll_setting_history_list`], Sub Admin [`employee_salary_history_view`].

Screen: `components/common/payroll/SalaryHistoryPage.tsx`, `SalaryHistoryTimeline.tsx`, `SalaryHistoryTimelineItem.tsx`. A timeline: "Current salary" then each "Salary revision" with Basic, Gross, Net (KWD, raw) and the effective date. Empty, missing employee, load-failed and retry states.

### 4.4 Run payroll (`/payroll/run?workforce=`)

Purpose: the month process: review leave, bank details, bonuses and penalties, recalculate, release payslips and email them.

Route all-of [`payroll_setting_list`, `payroll_release`] for 3, 4. Server (`routes/payroll/newPayrollRoutes.ts`, prefix `/payroll`): every call below is 3, 4 and Role all-of [`payroll_setting_list`, `payroll_release`] unless stated.

Screen: `components/common/payroll/RunPayroll.tsx` (751 lines, page title hardcoded "Pay Slips") and the modals below.

Month picker

- Year select from the company start year (`getProfile({isPermission: true})`, `startDate` or `createdAt`) to this year.
- Month cards from GET `/payroll/monthly-status?year=&assigneeUserType=` (rows `{month, paid, totalGuards}`), status worked out in the browser: PENDING (past, nothing paid), PARTIAL, COMPLETED, CURRENT, UPCOMING (`payroll_status.*` labels). Months before the company start are hidden unless they have people.
- Summary of the chosen month: GET `/payroll/dashboard-summary?month=&year=&assigneeUserType=` (Role [`payroll_release`] only): `totalGuards`, `guardToBePaid`, `totalBankTransfer` (KWD).

Review cards and buttons (disabled for upcoming months; "Process payroll" and bonus also for the current month, with a tooltip)

| Card / button | Modal | Calls |
|---|---|---|
| Leaves summary | `modals/BulkLeaveApproveRejectModal.tsx` | leave list of the month; POST `/leave/bulk-update-leave-status` `{leaves: [{leaveId, status 2|3, rejectionReason}]}` (reason ≥ 2 when rejecting) |
| Bank details | `modals/BankDetailsModal.tsx` (678) | GET `/payroll/guard-list` (`month`, `year`, `page`, `search`); PUT `/payroll/payroll-setting/update-multiple-bank-details` `{guards: [...]}` per selected row with `accountNumber`, `accountHolderName`, `bankName`, `swiftCode` (row id field UNVERIFIED); `updateMultipleBankDetailsValidator` |
| Bonus and overtime | `modals/BonusOvertimeModal.tsx` (843) | GET `/payroll/guard-list`; POST `/payroll/update-overtime-bonus` `{month, year, guards: [{id, bonus, bonusNote, penaltyDeductions}]}` (changed rows only); `updateOvertimeBonusValidator` |
| Penalty list | `modals/PayrollPenaltyListModal.tsx` | `PenaltyList` with `revocableOnly` and module tabs Penalties, Selfie, Task, Attendance approval, Manual entry (section 5) |
| Review all employees | `modals/ReviewAllGuardModal.tsx` (494) | GET `/payroll/bulk-monthly-summary`; recalculation POST `/payroll/calculate-salary` `{month, year, assigneeUserType}` (`calculateSalaryValidator`) |
| Process payroll | `modals/ProcessPayrollModal.tsx` (777) | see below |

Bank details form: account number 16–30 digits, holder 2–55, bank 2–55, SWIFT 8–16 (client `backDetailsUpdateValidationSchema`, server `updateMultipleBankDetailsValidator`). This differs from 4.2 (9–18 digits).

Bonus form: bonus up to 5 integer digits and 2 decimals; bonus note required (≥ 2) when bonus > 0, server max 200; penalty deductions editable; net pay worked out on the client (`computeNetPay`: wage + overtime + bonus − leave − absent − penalty, `.toFixed(2)`); rows with a released payslip are locked. Error toast hardcoded "Failed to update bonus and overtime".

Review all employees: per person attendance, attendance %, leaves (paid, unpaid), wages, per-day wage, present-days wage, bonus, leave / absent / penalty deductions, net salary, salary status. Excel through `downloadExcel`, file `<payroll.payroll_report>_<Month>_<Year>.xlsx`.

Process payroll

1. List GET `/payroll/bulk-monthly-summary` `{month, year, page, limit, assigneeUserType, search?, guardTypeId?}`; guard type filter (`getGuardTypeList` limit 500, `isPermission`); search; page size 10.
2. Columns: checkbox (only rows with a payroll setting), S.No, Name, Email, Guard type, Job title (fallback hardcoded "Security Employee"), Net salary (KWD), Payslip released (Yes/No), Email sent (Yes/No).
3. "Download Excel": `Payroll_All_Records_<Month>_<Year>.xlsx`.
4. "Release payslips": GET `/payroll/incomplete-task-penalties` `{guardIds, month, year}`. If tasks are open, `modals/IncompleteTaskPenaltyDecisionModal.tsx` asks per task: apply penalty yes/no, amount > 0, comments 5–500; POST `/payroll/incomplete-task-penalties/decide` `{month, year, decisions: [{scheduledTaskId, applyPenalty, penaltyAmount?, comments?}]}` (`IncompleteTaskPenaltyDecisionsValidator`). Then a Swal confirm runs POST `/payroll/release-bulk` `{month, year, guardIds, assigneeUserType}` (`ReleaseBulkSalaryValidator`: month must be in the past, "Cannot release salary for current or future month"). If the server answers that salaries must be recalculated, a second Swal offers POST `/payroll/calculate-salary` and retries. Partial failures (net wage missing) are listed in a Swal with "View employees".
5. "Send payslips by email": only released rows not yet emailed; Swal confirm; POST `/payroll/send-payslip-email` `{month, year, guardIds, ...}` (`ReleaseBulkSalaryValidator`).

### 4.5 Payslip of one person (`/payroll/payslip?id=<personId>&userType=`)

Route all-of [`payroll_setting_list`, `payroll_summary`]. Server: GET `/payroll/monthly-summary` (3, 4; Role [`payroll_summary`]) and GET `/payroll/download-salary-slip` (3, 4, 5; Role all-of [`payroll_setting_list`, `payroll_summary`]).

Screen: `components/common/payroll/PaySlipPage.tsx` (833 lines, title hardcoded "Pay Slips").

- Year select and month list from the join date to now (or to the deletion date for a deleted person).
- Body from `/payroll/monthly-summary` `{month, year, guardId}`: employee number, email, mobile, guard type, date joined; account holder, account number, SWIFT; total working days, actual payable days, holidays; basic, gross, net wage; total wage, present-days wage, bonus and note, penalty, unpaid leave cut, tax, payable salary, salary in words; note "All amounts displayed in this payslip are in KWD". Amounts `formatAppCurrency(x.toFixed(2))`.
- Not released: a "Not released" button that does nothing and "Payslip will be generated once salary is released".
- Released: "Download" calls `/payroll/download-salary-slip` `{guardId, month, year}` (arraybuffer), refuses a non-PDF answer, saves `payslip-<guardNumber>-<month>-<year>.pdf`.
- Hardcoded English toast "Invalid month selected".

### 4.6 Dead and unsafe payroll code

- `modals/ReleasePayslipModal.tsx` (382 lines) is imported by PaySlipPage but its opener is commented out. It calls POST `/payroll/release`, whose route is commented out (`routes/payroll/newPayrollRoutes.ts:47-56`). Dead on both sides.
- **POST `/payroll/send-email-funcation` has no `JwtAuth`, no permission check and no validator** (`routes/payroll/newPayrollRoutes.ts:153-157`; handler `sendEmailFunction`, `controllers/payroll/payrollController.ts:1758`). Body `{email, companyId, guardId, month, year}`. It builds the payslip PDF with puppeteer into `uploads/guardSalarySlip/payslip-<guardNumber>-<m>-<y>.pdf` and mails it through the SMTP settings (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`). Anyone who can reach the API can send any person's payslip to any address. The portal does not call it.
- The `updateSalary` action posts to `/payroll/calculate-salary`; the URL key `updateSalary` (`/payroll/update-salary`, `updateSalaryValidator`, current month only) is not used by the portal.
- `BonusOvertimeModal` lets the user overwrite `penaltyDeductions` directly, so the salary can disagree with the penalty records.
- `ReviewAllGuardModal` Excel fills the "Basic Wage" column with `netWage`.
- Process payroll Excel is named "All_Records" but holds only the current page.

Simplify (payroll): one guided month screen with four steps in order (check leave → check bank → bonuses and penalties → release and email), each step showing a green tick when done; release and email in one button; KWD amounts always with the same decimals.

---

## 5. Penalties

### 5.1 Penalty list, issue, review, revoke (`/penalties/list`, `/penalties/details`)

Purpose: money deductions raised against employees or site supervisors, reviewed by the company and taken from the month salary.

Who uses it

| Item | Client gate | Server gate (`routes/penalty/*`, prefix `/penalties`) |
|---|---|---|
| Menu and list | route `/penalties/list` [`penalty_list`] for 1, 2, 3, 4, 6; badge `pendingPenalties` | GET `/penalties`: 3, 4, 5, 6, 8; [`penalty_list`] |
| Export Excel / PDF | shown when the list has rows | GET `/penalties/export`: same |
| Details and View icon | route `/penalties/details` all-of [`penalty_list`, `penalty_view`]; icon for non-Role or Role `penalty_view` | GET `/penalties/:id`: [`penalty_view`] |
| "Issue penalty" | Company, Site Management, or Role `penalty_list` + `penalty_add` | POST `/penalties`: 3, 4, 6, 8; [`penalty_add`]; `createPenaltyValidator` |
| Salary cap in the form | same | GET `/penalties/salary-limit/:guardId`: 3, 4, 6, 8; no permission check |
| Approve, Reject (pending rows) | Company or Role `penalty_review` | PATCH `/penalties/:id/review`: 3, 4; [`penalty_review`]; `reviewPenaltyValidator` |
| Revoke (approved rows) | Company or Role `penalty_review` | PATCH `/penalties/:id/revoke`: 3, 4; [`penalty_review`]; `revokePenaltyValidator` |

Site Management: list, details, export and Issue penalty (its penalties start as Pending). No review or revoke.

Screens and files: `components/common/penalty/PenaltyList.tsx` (1727 lines), `PenaltyDetails.tsx` (606), `PenaltyAmountInput`, `modals/IssuePenaltyModal.tsx`, `modals/ApprovePenaltyModal.tsx`, `modals/RejectPenaltyModal.tsx`, `modals/RevokePenaltyModal.tsx`; actions `actions/penaltyAction.ts`; backend `controllers/penalty/penaltyController.ts`, `utils/helper/penaltySalaryLimitHelper.ts`.

List

- Tabs Employees / Site Supervisors. Module tabs (Penalties, Selfie, Task, Attendance approval, Manual entry) appear only inside payroll (`revocableOnly`).
- Filters: site and site supervisor (hidden for 6, 8 and for a Role without `site_list` or `site_supervisor_list`), status All / Pending / Approved / Rejected / Revoked (sent by name), date range (`fromDate`, `toDate`, company zone), search. Query names `page`, `limit`, `search`, `status`, `siteId`, `siteSupervisorId`, `fromDate`, `toDate`, `source: "standard"`, `assigneeUserType`; server also `guardId`, `siteManagementId`.
- Columns: ID, Name, Site name (hidden for site login), Site penalty amount, Company amount, Status, Created by, Date, Created date, Action.
- Statuses: PENDING 1, APPROVED 2, REJECTED 3, REVOKED 4. Sources: MANUAL 1, SELFIE_REMINDER 2, INSPECTION 3. Page size 10.
- Export: files `penalty-list-report-YYYYMMDDHHmmss.xlsx|pdf` with the same filters plus `exportType`.

Issue form (IssuePenaltyModal; server `utils/validations/penalty/penaltyValidator.ts` and the controller)

| Field | Client | Server |
|---|---|---|
| Site | select (`sitesList`, `isActive=1`, `isPermission`) | `siteManagementId` |
| Person | employees (`getGuardList` by site, `isPermission`) or supervisors (`siteSupervisorList`) | `guardId` required, valid id |
| Date | `AdvanceDatePicker`, max today in the company zone | not in the future ("Future date is not allowed."), not before the 1st of last month in the company zone ("Penalty date must be within the current or previous month.") |
| Penalty option | active options (`/penalty-options/active`), label with amount `.toFixed(2)` | required, must exist and be active |
| Amount | pre-filled from the option, > 0, 2 decimals, max = monthly net wage (hint "Max: x (employee monthly salary)", English fallback) | > 0 and ≤ the person's monthly net wage: "Please add salary details first before taking a penalty action." / "Penalty amount cannot exceed employee monthly salary." |
| Comments | optional | required, ≥ 5, when the option title is "Other" or "Others" |
| Photos | PNG, JPG, WEBP; max 5; 5 MB each; folder `image`; thumbnails | at most 5, type checked |
| Location | not sent by the web | `latitude` and `longitude` optional, both or neither, range checked |

Body `{guardId, assigneeUserType, siteManagementId?, comments, penaltyOptionId, penaltyAmount, date?, attachments?}` or `{..., scheduledTaskId}` for a task penalty.

Server effect: when Company or Company Role issues it, the penalty is **approved at once** (`companyPenaltyAmount` = amount) and added to that month's salary `penaltyDeductions` (rounded to 2 decimals). From Site Management or a supervisor it is Pending.

Review and revoke

- Approve (ApprovePenaltyModal): the company amount can be changed (2 decimals); `{status: 2, companyPenaltyAmount > 0}`.
- Reject (RejectPenaltyModal): `{status: 3, rejectReason}` required.
- Revoke (RevokePenaltyModal): `{revokeReason, attendanceAction?}`; the reason needs a Latin letter; `attendanceAction` (`approve` | `keep_previous`) is required when the penalty came from an attendance decision.
- Details page shows name, site, option, site amount, company amount, date, created date, created by, site comments, photos, location ("Open in Google Maps"), review block (by, at, reject reason), revoke block (by, at, reason), with the same actions.

Bugs and oddities

- A Company Role with `penalty_add` creates approved penalties with no second look.
- The salary-limit endpoint has no permission check.
- The penalty date window and the salary month are in the company zone, but payroll month checks are UTC (section 4 facts).

Simplify: "Issue penalty" from the attendance row or the person's page with the person and date filled in; options as big buttons with their amount.

### 5.2 Penalty options (`/penalty-options`)

Purpose: the list of penalty reasons with an optional preset amount.

| Item | Client gate | Server gate (prefix `/penalty-options`) |
|---|---|---|
| Menu and page | route [`penalty_option_list`] for 3, 4 | GET `/`: 3, 4; [`penalty_option_list`] |
| Add | Company or Role `penalty_option_add` | POST `/`: 3, 4; [`penalty_option_add`] |
| Edit, status toggle | Company or Role `penalty_option_update` | PUT `/`, PATCH `/status?optionId=`: 3, 4; [`penalty_option_update`] |
| Drop-down in forms | everyone with the form | GET `/active`: 3, 4, 6, 8; no permission check |

Screens: `components/common/penalty/PenaltyOptionList.tsx` (277 lines), `modals/PenaltyOptionModal.tsx`; actions `actions/penaltyOptionAction.ts`; backend `controllers/penalty/penaltyOptionController.ts`, `utils/validations/penalty/penaltyOptionValidator.ts`.

- List columns: ID, Name (title in the current language), Amount (`.toFixed(2)`, no currency), Status badge (clickable for `canUpdate`). Filter All / Active 1 / Inactive 2 (`isActive`); search.
- Form: title in English and Arabic, both required, 2–150, `^[\p{L}\p{N} .'’,\-_]+$`u (client mirrors 2–150); English title must be unique (case-insensitive); amount optional, positive, ≤ 99999.99. The model also stores `hi` and `ur` titles (filled by `normalizeMultiLangTitle`).

Bugs and oddities

- **Penalty options are global.** `models/penaltyOptionModel.ts` has no company field, and create, list, update and status do not filter by company. Any company owner (or Role with the key) adds, renames or deactivates options for every company, and the uniqueness check runs across all companies.
- Both GET endpoints also write: they run `seedDefaultOptions` (migrate old titles, remove old defaults, insert `DEFAULT_OPTIONS`) on every call.

Doc differences: Doc 5.4 says the standard options are created "the first time the Company opens Penalty Options" and that "the Company can add additional options", which reads as per company. In code the options (`DEFAULT_OPTIONS`, `controllers/penalty/penaltyOptionController.ts:17`, the Doc 5.5 catalogue from KWD 5 to KWD 30 plus Others) are one global set seeded on every list call.

### 5.3 Task penalties (`/task/penalties`)

Route [`penalty_list`] for 3, 4, 6; menu under Task. `components/common/penalty/TaskPenaltyList.tsx` (483 lines). Server GET `/task/incomplete-task-penalties` (company task actors and Guard; Role [`penalty_list`]) and POST `/task/incomplete-task-penalties/revoke` (3, 4; [`penalty_review`]; `revokeIncompleteTaskPenaltyValidator`, reason with a Latin letter). Internals not mapped here (Not covered).

---

## 6. Instructions (`/instruction`)

Purpose: written instructions per site (title and rich-text description) that schedules can attach.

Who uses it

| Item | Client gate | Server gate (prefix `/instruction`) |
|---|---|---|
| Menu and list | route [`instruction_list`] for 3, 4, 6 | GET `/get-instruction`: 3, 4, 6, 8; [`instruction_list`] |
| Add | Company or Role `instruction_add` (button hidden for site users) | POST `/create-instruction`: 3, 4; all-of [`instruction_list`, `instruction_add`] |
| Edit | Company or Role `instruction_update` | PUT `/update-instruction` (body `_id`): 3, 4; all-of [list, `instruction_update`] |
| Delete | Company or Role `instruction_delete` | DELETE `/delete-instruction` (`instructionId`): 3, 4; all-of [list, `instruction_delete`] |
| Status | no UI | PATCH `/update-instruction-status?instructionId=`: 3, 4; all-of [list, `instruction_update`] |
| View | everyone | none |

Site Management: list and view only.

Screens: `components/common/instruction/InstructionList.tsx` (456 lines), `modals/InstructionModal.tsx` (ReactQuill editor), `modals/InstructionViewModel.tsx`; actions `actions/instruction.ts`; backend `controllers/instruction/instructionController.ts`, `utils/validations/instruction/instructionValidator.ts`.

- List columns: ID, Site (hidden for site users), Title, Description (HTML stripped). Search on title and site name. The status filter is commented out but `isActive` is still sent; the server ignores it. Sort `createdAt` descending. Reads `response.meta.total` without a guard.
- Form: site required; title 2–255 (both sides), unique per site and creator (`validateUniqueTitle` with `userId: req.user._id`); description: client strips HTML and needs ≥ 10 text characters, max 500 counted on the raw HTML; server min 10 counted on the HTML, no maximum.

Bugs and oddities

- **Company Role cannot edit, delete or toggle.** `getInstructionScopeFilter` (`controllers/instruction/instructionController.ts:16-22`) filters update, delete and status by `{company: user._id}`; for a Role that is the staff id, while create stored `company: companyId`. Result 404 `Instruction_not_found`.
- **Unsafe HTML.** The view modal renders `description` with `dangerouslySetInnerHTML` without sanitising.
- Create checks only that the site is some SITE_MANAGEMENT user (`findUserByType`), not that it belongs to the company. Doc 3.2 says "Must be an active site belonging to the same company".
- Uniqueness per creator means two staff of one company can create the same title for the same site.
- `handleChangeStatus` is unused and has hardcoded English text.

Simplify: plain text with bullet points instead of a rich editor; attach instructions to the site so every schedule there gets them by default.

---

## Permission keys used in this area

| Key | Client use | Server use |
|---|---|---|
| `shifting_list`, `shifting_add`, `shifting_update`, `shifting_delete` | menu, route, buttons (1.1) | shifting routes |
| `scheduling_list`, `scheduling_add`, `scheduling_update`, `scheduling_delete` | menu, route, buttons; cancel uses `scheduling_delete` | scheduling routes; cancel needs `scheduling_update` |
| `employee_availability_list` | menu, route | availability list |
| `instruction_list`, `instruction_add`, `instruction_update`, `instruction_delete` | menu, route, buttons | instruction routes |
| `attendance_list` | menu, route, guard-view link, penalty attendance tab | daily list and export |
| `attendance_upsert_manual`, `attendance_delete` | edit and delete session | manual update/create/times, delete, status |
| `attendance_approval_list`, `attendance_approval_add` | menu, route, approve/reject | approval routes (any-of) |
| `manual_entry_list`, `manual_entry_add` | menu, route, create and review | manual list (any-of), approve/reject |
| `leave_list`, `leave_view`, `leave_add`, `leave_update`, `leave_status_update` | menu, route, buttons | leave routes (`leave_add` not checked) |
| `leave_policy_list`, `leave_policy_upsert` | menu, route, view-page buttons | leave policy routes |
| `payroll_setting_list`, `payroll_setting_add`, `payroll_setting_update`, `payroll_setting_history_list`, `payroll_summary`, `payroll_release` | menu, routes, buttons | payroll routes; `payroll_release` also opens the leave list |
| `penalty_list`, `penalty_view`, `penalty_add`, `penalty_review` | menu, routes, buttons | penalty routes, revoke in attendance and task penalties |
| `penalty_option_list`, `penalty_option_add`, `penalty_option_update` | menu, route, buttons | penalty option routes |
| `site_list`, `site_supervisor_list` | show site and supervisor filters | (other area) |

---

## Open questions

1. Money format: should KWD amounts show and round to 3 decimals (fils), as the currency comment says, or stay at 2 as every screen and the server do today?
2. Penalty options are shared by all companies. Should each company have its own list (with the defaults copied in)?
3. Should a penalty raised by a Company Role be approved at once, or go to the owner for review?
4. Bank account number: 9–18 digits (single edit) or 16–30 digits (bulk modal)? Should it accept a Kuwait IBAN (30 characters, starts with "KW", letters and digits)?
5. Which permission should cancel a schedule: "update" (server, Doc) or "delete" (old portal)?
6. Should approving manual entries have its own permission instead of sharing `manual_entry_add` with creating them?
7. Should reasons written only in Arabic be accepted for revokes?
8. Should a Company Role be able to apply or edit leave without the leave add or update permission (the server allows it)?
9. Should Site Management see workforce availability (the portal route allows it, the server refuses)?
10. Payroll month boundaries: should "this month" follow the company zone (Kuwait) instead of UTC?
11. Leave reason length: 2–300 (server) or 5–500 (portal)?

## Not covered

- Settings pages that drive these rules: holidays (`/settings/holiday-setting` [`holiday_setting_view`], `modals/HolidayModal.tsx`), grace configuration (`/settings/grace-configuration`, `actions/graceConfigAction.ts`, `/grace-config`, `/guard-groups`), selfie reminder settings (`/settings/selfie-reminder-setting`), common setting (`common_setting_view`, attendance-day settings); availability and leave settings are disabled in the menu.
- Missed selfie actions page (`/selfie-reminders/missed` [`missed_selfie_list`]).
- Task penalty list internals (`TaskPenaltyList.tsx`).
- Guard and site supervisor views: schedule history (`GuardScheduleHistoryModal`), leave balance and policy change modals and `/gaurd/:id/leave-policy/*`.
- Dashboard widgets that read attendance, leave or payroll figures.
- Exact response bodies of `/payroll/bulk-monthly-summary`, `/payroll/guard-list` and `/payroll/monthly-summary` beyond the fields the screens read.
- Native iPhone and Android apps (used only as a cross-check).
