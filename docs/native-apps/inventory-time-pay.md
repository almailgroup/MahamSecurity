# Inventory: Time and Pay

Area: leave, attendance approval, manual entry (manual attendance requests), company payroll, payslips, shifting (shift definitions), shift (my schedule), instruction, employee availability.

Source: Flutter app at commit `09708150` (branch `main`). Read on 2026-11-30.

This file says what exists, how big it is, what it depends on and what is unusual. It does not transcribe UI. Read the Flutter files for layout detail.

## How to read this file

- Flutter paths are relative to `mobile/lib/src/`. Feature folders are under `presentation/ui/`.
- "ApiClient" is the class `ApiClientService` in `data/services/api_client_service.dart`. Paths are relative to the API base URL.
- Backend paths are relative to `backend/src/`.
- Account types and their numeric `userType`: Company owner = 3, Company staff role = 4, Guard = 5, Site Supervisor = 8. Site Management = 6 cannot sign in to the mobile app (`UserType.allowsMobileAppLogin` in `utils/enum.dart`), but several screens still carry branches for it. Ignore those branches in the native apps unless told otherwise.
- "Doc" is the owner's product documentation. Where it disagrees with code, code wins and the difference is listed.
- UNVERIFIED marks something that could not be confirmed from code.

## Facts that apply to every feature here

1. Permissions on the client. Only a Company staff role (userType 4) is checked. The check is `rolePermissionList.contains(RolePermissionEnum.<x>.key)` from `UserProfileBloc`. A Company owner passes every check. Guard and Site Supervisor are controlled by user type, not by permission names. The wrapper widget is `PermissionGuard` in `presentation/components/permission_guard.dart`; denied users see `AccessDeniedView`.
2. Permissions on the server. `checkUserPermissionMiddleware` in `middlewares/userPermission.ts` checks only COMPANY_ROLE (and SUB_ADMIN). It requires all listed permissions unless the route passes `true` as second argument (then any one is enough). It is skipped completely when the request carries the query flag `isPermission=true`. The Flutter client sends that flag on several list calls (noted per feature).
3. Lists. Most lists use `PaginationListBloc` (`core/logic/pagination_list/`): page size 10, pull to refresh, load more at scroll end, search with a 500 ms debounce. Process payroll and Employee availability implement the same behaviour in their own blocs.
4. Workforce tabs. Company screens split lists into two tabs, Employees and Site Supervisors. The tab sets the query parameter `assigneeUserType` to 5 or 8.
5. Dates. Dates and "today" are computed in the company attendance timezone (`CommonRepository.getCompanyTimeZone()`), not the device timezone.
6. Badges. Pending counts come from `DashboardSummaryBloc` (`presentation/logic/dashboard_summary/`). After approve, reject, cancel or revoke the counts are refreshed, either by dispatching `RefreshDashboardSummaryEvent` through `EventDispatcher` (`utils/event/`) or by adding `FetchDashboardSummary` to the bloc directly.
7. Network. The shared Dio client encrypts JSON request bodies with AES and decrypts JSON responses (`data/services/network/interceptors.dart`). File downloads in this area (leave export, payslip PDF) do not use the shared client. They use a second plain Dio with a manual `Authorization` header and the header `env: test`, and they have no token refresh.
8. Currency. Amounts are labelled `KWD`. The label is hardcoded in several places and also exists as the localization key `usd` (its value is "KWD").
9. Realtime. None of the nine folders uses the socket client. Updates arrive only by refresh, by returning from a pushed screen, or by notification taps.
10. Hardcoded English. Several strings in this area are not localized (listed per feature). The native apps need them in English, Arabic, Hindi and Urdu.

---

## 1. Leave

Folder: `presentation/ui/profile/options/leave`

### Purpose

Leave requests for guards and site supervisors. A person applies for leave against the leave types of the leave policy assigned to them. A guard request is reviewed at site level by a site supervisor and then decided by the company. The company and site supervisors can also apply on behalf of people.

Leave policy setup, leave settings and the "My leave policy" screen are in the settings folders and are not part of this inventory.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | List for employees and for site supervisors, apply on behalf, approve or reject (company step), edit, cancel approved leave, export | none |
| Company staff role | Same as owner, per permission | Menu group "Leave Management" shows with `leave_list` or `leave_policy_list`; "Leave" item and list screen need `leave_list`; open details needs `leave_view`; apply button needs `leave_add` and `leave_list`; apply/edit form is wrapped in `PermissionGuard(leave_add)`; Edit button needs `leave_update`; Approve/Reject need `leave_status_update`; Cancel needs `leave_list` and `leave_update` |
| Site Supervisor | Tab 1: leave of guards on assigned sites (site-step approve or reject, apply on behalf, edit, export). Tab 2: own leave (apply, balances, history, edit, cancel) | none |
| Guard | Own leave: apply, pending list, balances and history, details, edit, cancel | none |

Server gates (`routes/attendance/leaveRoutes.ts`, `controllers/attendance/leaveController.ts`):

| Endpoint | User types | Staff role permissions |
| --- | --- | --- |
| POST `/leave/apply-leave` | GUARD, COMPANY, COMPANY_ROLE, SITE_SUPERVISOR | new: `leave_list` and `leave_add`; edit: `leave_list` and `leave_update` (checked inside the controller) |
| GET `/leave/leave-list` | COMPANY, GUARD, SITE_SUPERVISOR, COMPANY_ROLE | `leave_list` and `payroll_release` (both required, see open question 1) |
| GET `/leave/export` | COMPANY, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR, COMPANY_ROLE | `leave_list` and `payroll_release` |
| POST `/leave/update-leave-status` | COMPANY, COMPANY_ROLE, SITE_SUPERVISOR | `leave_status_update` |
| POST `/leave/bulk-update-leave-status` | COMPANY, COMPANY_ROLE | `leave_status_update` |
| GET `/leave/leave-details/:leaveId` | COMPANY, COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR | `leave_view` |
| PUT `/leave/:leaveId/cancel` | GUARD, SITE_SUPERVISOR, COMPANY, COMPANY_ROLE | `leave_list` and `leave_update` |
| GET `/leave/get-site-leave-list` | SITE_MANAGEMENT, SITE_SUPERVISOR | none |

### Entry points

- Profile menu (`presentation/ui/profile/profile_view.dart`): Guard "Leave", Site Supervisor "Leave", Company "Leave Management" then "Leave". Route `/home/profile/leave`. Badge: `pendingLeaveRequests + pendingLeaveRequestsSiteSupervisors`.
- Home cards (`presentation/ui/home/security/home_view.dart`): "Leave" card for Company (staff role needs `leave_list`) and Site Supervisor. Route `/home/leave`.
- Site detail screen (`presentation/ui/site_detail/site_detail_view.dart`), company only: opens `/home/profile/leave` with `extra: SiteData`. The list is then filtered by `siteId`.
- Notification tap (`presentation/ui/notifications/notifications_screen.dart`): opens `/home/notification-screen/leave/leave-details` with the leave id, or `/home/notification-screen/leave` when the notification has no leave id.
- The whole leave route tree is registered three times in `app/routes/routes.dart`: under `/home/notification-screen`, under `/home` and under `/home/profile`. Children: `leave`, `leave/apply-leave` (+ `common-list`, `document-view`), `leave/leave-balance` (+ `apply-leave`, `leave-details`), `leave/leave-details` (+ `document-view`). Route extras: `LeaveResponseData` for apply/edit, leave id `String` for details, file path `String` for the viewer.

### Screens

| File | Kind | What it shows and offers |
| --- | --- | --- |
| `leave_view.dart` | switch | Picks the screen by user type: 3 and 4 `CompanyLeaveScreen`, 5 `SecurityLeaveScreen`, 8 `SiteSupervisorLeaveScreen`. Types 1, 2, 6 throw `UnimplementedError` |
| `company/company_leave_screen.dart` | screen | "Leave list". Company: tabs Employees / Site Supervisors with pending badges. Search, filter, export menu (Excel, PDF), cards, floating button to apply on behalf. Also embedded without app bar in the supervisor screen |
| `company/widget/widget.dart` | card, sheet, dialogs | `CompanyLeaveItemView` (person, site status and company status tiles, leave type and code, site, date range, days, half-day label, attachment count, reason, rejection reason, raised by, approved or rejected by; row actions Edit, Cancel, Reject, Approve). `filterLeaveDialog` bottom sheet (status, leave type, date range). `onApproveLeave` confirm dialog. `onRejectLeave` dialog with reason field |
| `site_supervisor_leave_screen.dart` | screen | Two tabs: "Employee Leave" (embedded `CompanyLeaveScreen`) and "Site Supervisor Leave" (embedded `SecurityLeaveScreen` with `personalLeave: true`) |
| `security/security_leave_screen.dart` | screen | Own leave home: two cards (Apply leave, Leave balances) and the "Pending leave list" (status pending only) with View info and Cancel |
| `security/leave_balances/leave_balance_screen.dart` | screen | Two tabs: Leave balance (one tile per leave type: consumed, available, annual quota) and Leave history (all statuses, View info, Cancel) |
| `security/leave_balances/widgets/widgets.dart` | card, sheet, dialog | `LeaveBalanceItemView`, `LeaveBalanceTile`, `LeaveBalanceDetailBottomSheet` (ring chart of consumed, available, quota plus "Apply leave" button), `onCancelLeave` confirm dialog |
| `leave_details/leave_details_screen.dart` | screen | Sections: user, leave information (status, site approval, company approval, site, leave type and code, applied by and role, duration, total days, applied on, dates), reason, uploaded documents, activity timeline. App bar edit icon. Bottom actions: Cancel leave, Reject, Approve. Pops `true` when anything changed |
| `apply_leave/apply_leave_screen.dart` | screen | Apply leave / Edit leave. Hosts the form and the Apply or Update button |
| `apply_leave/widgets/apply_leave_form.dart` | form, dialog, sheet | Assignee type (company only), employee or site supervisor picker (pushes the shared `common-list` screen), date range dialog (Syncfusion range picker), leave type bottom sheet with balance per type, Full day / Custom switch (custom sets First half, Second half or Full day per day), week-off and holiday banners, total days, note to approver, documents |
| `apply_leave/widgets/widgets.dart` | logic | Working-day counting, non-working spans, supervisor schedule check, zero balance check |
| `widgets/leave_approval_action_helper.dart` | logic | Every "can edit / cancel / approve" rule (see Rules) |
| `widgets/widgets.dart` | widget | `CommonTileButton` |

Count: 6 screens, 7 sheets or dialogs.

### State and logic

| Class | File | Main events or methods |
| --- | --- | --- |
| `CompanyLeaveHistoryBloc` | `company/logic/company_leave_list_bloc.dart` | `ApproveLeave`, `RejectLeave`, `CancelCompanyLeave`, `SearchLeaveList`, `DebouncedSearchLeaveList`, `OnApplyFilterEvent`, `ClearLeaveFilters`, `ChangeLeaveWorkforceTab`, `ExportLeaveListEvent` |
| `LeaveHistoryBloc` | `security/leave_balances/leave_history_logic/leave_history_bloc.dart` | `CancelLeave`; optional fixed status filter |
| `LeaveBalanceBloc` | `security/leave_balances/leave_balance_logic/leave_balance_bloc.dart` | `LeaveBalanceData` |
| `LeaveDetailsBloc` | `leave_details/logic/leave_details_bloc.dart` | `GetLeaveDetails`, `CancelLeave`, `ApproveLeave`, `RejectLeave` |
| `LeaveCubit` | `apply_leave/logic/apply_leave_cubit.dart` (1,089 lines) | `loadHolidays`, `getGuardList`, `getSiteSupervisorList`, `onAssigneeTypeChanged`, `onGuardChanged`, `onSupervisorChanged`, `getAvailableLeaves`, `setStartDate`, `setEndDate`, `onSelectedIndexChanged`, `updateDailyDuration`, `addToFiles`, `removeFile`, `submitEntry` (own leave), `applyCompanyLeave`, `updateCompanyLeave` (on behalf), `isLeaveDataEdited` |

Models: `data/services/network/response/leave_response.dart` (`LeaveResponseData`, `CommonUserData`), `request/leave_request.dart` (`LeaveRequest`, `LeaveDate`), `request/leave_approve_request.dart`, `response/leave_setting.dart` (`LeaveData`), `response/leave_policy_response.dart` (`LeaveTypeData`, `AdvanceNoticeDaysData`).

### API

Through `LeaveRepository` (`data/repository/leave_repository.dart`) unless another repository is named.

| ApiClient method | HTTP | Path | Notes |
| --- | --- | --- | --- |
| `applyLeave` | POST | `/leave/apply-leave` | Create and update share this endpoint. Update sends `_id`. Body: `assigneeId` (on behalf only), `leaveType`, `companyLeaveTypeId`, `leaveDate[] {date "yyyy-MM-dd", durationType}`, `reason`, `attachments[] {path, name, size, type "document"}`, `removeAttachments[]` (document ids). The server requires `companyLeaveTypeId` and does not read `leaveType` |
| `getLeaveList` | GET | `/leave/leave-list` | Company list and own list. Query: `page`, `limit`, `search`, `status`, `leaveType`, `startDate`, `endDate`, `siteId`, `assigneeUserType` |
| `getSiteLeaveList` | GET | `/leave/get-site-leave-list` | Supervisor's employee tab, always with `assigneeUserType=5` |
| `getLeaveDetails` | GET | `/leave/leave-details/{leaveId}` | |
| `approveLeave` | POST | `/leave/update-leave-status` | Used for approve and reject. Body: `leaveId`, `status` 2 or 3, `rejectionReason` |
| `cancelLeave` | PUT | `/leave/{leaveId}/cancel` | No body |
| none (`ExportService.downloadFile`) | GET | `/leave/export` | Query: list filters plus `exportType` 1 Excel or 2 PDF. Returns file bytes |
| `getLeaveBalances` | GET | `/gaurd/{guardId}/leave-balances` | Balances, leave types, week-off days, assigned policy. The path spelling `gaurd` is the real path |
| `getLeaveSetting` | GET | `/leave-setting/get-leave-setting?isPermission=true` | Fallback when no subject id is known |
| `getLeaveTypes` | GET | `/company-leave-policy/company-get-leave-types` | Query: `policyId`, `assigneeId`, `isPermission=true` |
| `getHoliday` | GET | `/holiday-setting/get-holiday-setting` | `CompanyRepository.getHolidayList`, page 1, limit 500, `isPermission=true` |
| `getGuardsList` | GET | `/gaurd/guard-list?isPermission=true` | `GuardRepository.getGuardList`, full list for the picker |
| `getGuardsOne` | GET | `/gaurd/get-guard` | Week-off days and join date of the selected guard |
| `getSiteSupervisorList` | GET | `/site-supervisor/list` | `SiteSupervisorRepository.fetchList`, company only |
| `getSiteSupervisor` | GET | `/site-supervisor/get` | Week-off days, join date, policy id of the selected supervisor |
| `getScheduleList` (assigned) | GET | `/scheduling/assigned-schedules` | `CompanyRepository.getScheduleList`. Supervisor applying for a guard: that guard's active schedules on the supervisor's sites |
| `getUploadSignedUrl` | POST | `/upload/get-upload-signed-url` | `AmazonRepository.uploadUserImagesToS3` (`utils/aws_upload_file_helper.dart`), folder `document`, then a direct PUT of each file to the signed URL |

`bulkUpdateLeaveStatus` (POST `/leave/bulk-update-leave-status`) exists in `LeaveRepository` but is used only by Payroll, Leave summary (section 4).

### Realtime

No socket events. Notification types that open leave (values of `NotificationType` in `utils/enum.dart`): `leaveApplied` 4, `approveLeave` 5, `rejectLeave` 6, `leaveAppliedOnBehalf` 13, `leavePendingReminder` 35, `leaveEscalated` 70, `cancelLeave` 74.

### Device capabilities used

- File picker for documents (`pickFiles` in `presentation/ui/profile/widgets/profile_widgets.dart`): pdf, jpeg, jpg, png, webp. Maximum 30 MB per file, maximum 6 files. No camera capture in this form.
- Upload to S3 through a pre-signed URL.
- In-app document viewer (`presentation/ui/profile/widgets/document_view.dart`): PDF viewer, zoomable image, SVG.
- Date range picker (calendar range selection, week starts on Monday).
- Export download: file saved to the device, a local notification "Download Complete", and a snackbar with "Open" that opens the file in another app. Android path is the public `Download/Security-Saas` folder; iOS path is the app documents folder (`data/services/export_service.dart`).

### Rules worth knowing

Enum values (exact):

| Meaning | Values |
| --- | --- |
| `durationType` (`LeaveOptions`) | 1 first half, 2 second half, 3 full day |
| `leaveType` (`LeaveRequestType`) | 1 paid, 2 unpaid, 3 comp off, 4 floater. The server derives 1 or 2 from the policy leave type |
| Overall `status` (`LeaveRequestStatus`, server `LeaveStatus`) | 1 pending, 2 approved, 3 rejected, 4 cancelled |
| `siteStatus`, `companyStatus` (server `LeaveApprovalStatus`) | 1 pending, 2 approved, 3 rejected, 4 escalated |
| Decision sent to the server (`CompanyLeaveDecisionStatus`) | 2 accept, 3 reject |
| Week-off days | 0 Sunday to 6 Saturday |

Easy to get wrong: the Flutter model decodes `siteStatus` and `companyStatus` with the overall-status enum, so a site step that is escalated (4) is displayed as "Canceled". The native apps need a separate enum for the two step statuses.

Status flow (server, `services/leaveApprovalService.ts`):

- Guard applies for self: site pending, company pending. If no active site supervisor covers the dates, the site step starts as escalated. A background job also escalates after the company's threshold (Doc: default 48 hours).
- Site supervisor acts once (approve or reject). This is a recommendation only. Company stays pending.
- Company can act only when the site step is approved, rejected or escalated. Company decision is final.
- Site supervisor applies for self, or for a guard: site approved at creation, company pending.
- Company applies on behalf: site approved, company approved, overall approved at creation.
- Cancel: overall 4, `isCancelled` true, and both step statuses are rewritten to 3 (rejected). The client therefore shows a single "Cancelled" badge and hides the two step tiles.
- The company list from the server contains only leaves whose site step is approved, rejected or escalated, plus cancelled ones. Site-pending leaves are not visible to the company.
- When a site supervisor edits a guard leave that was site-approved, the server resets the company step to pending.

Button rules on the client (`widgets/leave_approval_action_helper.dart`):

- Locked means: salary released, policy changed, cancelled, or overall status rejected.
- Approve and Reject: Company and staff role when company status is pending. Site supervisor when site status and company status are both pending. Never on one's own leave.
- Edit in the company or supervisor list: not locked and company status pending or approved. On the details screen the edit icon for a leave that is not one's own (company, staff role, supervisor) shows for overall status pending or approved, without the lock check.
- Company Cancel: company status approved, policy not changed, and every leave date on or after the first day of the previous month. A pending leave cannot be cancelled by the company on mobile; it is rejected instead.
- Guard or supervisor cancelling own leave: overall status pending or approved and today is before the first leave date. The server is wider: it allows cancel inside the previous-month window even after the start date.
- Guard edit: site and company both pending and today before the first leave date. Supervisor editing own leave: company pending and before the first leave date (see open question 2).

Apply form rules (`apply_leave/`):

- Date window, same on client and server: own leave (guard, supervisor for self) from today minus 5 days to today plus 3 calendar months. On behalf (company, staff role, supervisor for a guard) from today minus 1 calendar month to today plus 3 calendar months. The lower bound moves up to the person's join date.
- Leave days are working days only. Week-off days are skipped in the count. Holidays are shown as banners. The server drops holidays and week-off days from the request and rejects it when nothing is left.
- A half day counts 0.5.
- Note to approver: required, 2 to 300 characters, at least one letter (any script).
- Document required when the leave type has `medicalDocumentRequired`. The client enforces this for every applicant; the server only for own leave.
- Advance notice: the tier is the rule with the highest `leaveDays` not above the requested days, otherwise the smallest rule. Days until the first leave day must be at least `applyBeforeDays`. The client enforces it for guard and supervisor accounts; the server only for own leave.
- Apply is disabled when the person has no leave policy, when no leave type has remaining balance (new requests), when the count is 0 days, or when a required document is missing.
- Supervisor applying for a guard: every working day in the range must lie inside an active schedule of that guard on the supervisor's sites. Apply stays disabled until the schedules have loaded.
- Editing a leave as Company, staff role or supervisor on behalf: only the leave type can be changed. Person, dates, durations, note and documents are read-only. Editing one's own leave leaves all fields open.
- Update with no change returns success without calling the API.
- The apply and edit form requires `leave_add` on the client even for edit, while the server requires `leave_update` for edit.

Differences from the Doc (Leave, lines 576 to 930):

- The Doc gives only the company window (1 month back, 3 months ahead). Code adds the own-leave window (5 days back).
- The Doc says a leave can be edited only before its start date. In code that limit applies to own leave only. Company and supervisor-on-behalf edits are accepted after the start date.
- The Doc says a supervisor can edit a guard leave "they originally applied for". Code lets a supervisor edit any guard leave whose dates fall inside that guard's schedule on the supervisor's sites.
- The Doc lists bulk approve and reject for the company. On mobile bulk decisions exist only in Payroll, Leave summary.
- The Doc filter list is date, status, site step, company step. The mobile filter is overall status, leave category (paid, unpaid, comp off, floater) and date range.
- Export on the client sends the chosen overall status as both `siteStatus` and `companyStatus`. For "Cancelled" that sends 4, which the server reads as escalated (the server's cancelled filter value for step statuses is 99). Do not copy this.

Hardcoded English: "Employee" and the role names in the "Applied by role" row of the details screen.

### Size

27 Dart files, 8,482 lines (apply_leave 3,749; security 1,600; company 1,571; leave_details 1,252). Complexity XL: three role-specific flows, a two-step approval with separate status fields, and an apply form driven by policy rules, schedules, week-offs, holidays and balances.

### Depends on

- Shared components: `CustomAppBar`, `SearchTextField`, `FillTabBar`, `TabBadgeText`, `CommonFilterBottomSheet`, `CommonDateRangeRow`, `CustomDropDown`, `CustomAlertDialog`, `EmptyStateView`, `EmptyDataView`, `LoadMoreListener`, `ExportPopupMenuButton`, `PermissionGuard`, `AccessDeniedView`, shimmer widgets.
- Shared screens: `CommonListScreen` (`presentation/ui/common/list/list_screen.dart`) as the person picker, `DocumentView`.
- Other features: guard list, site supervisor list, holiday settings, leave policy (types and balances), scheduling (assigned schedules), S3 upload helper, dashboard summary, notifications.
- `utils/guard_selection.dart` for unique labels when two people share a name.

---

## 2. Attendance approval

Folder: `presentation/ui/profile/options/attendance_approval`

### Purpose

Review queue for late check-in and early check-out requests. The server creates one request automatically when a punch is outside the grace period. Each request has a site step and a company step. A rejection applies one of three actions to the attendance day (absent, half day, salary penalty). The company can later revoke the action that is currently applied to the day.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | View, approve, reject, revoke | none |
| Company staff role | Per permission | Menu group "Attendance" shows with any of `attendance_list`, `attendance_approval_list`, `manual_entry_list`; this item and both screens need `attendance_approval_list`; Approve/Reject need `attendance_approval_add`; Revoke needs `penalty_review` |
| Site Supervisor | View requests of guards on assigned sites; approve or reject while both steps are pending | none |
| Guard | No entry point in the app | The server lets a guard list own requests, but no menu item or notification tap leads here |

Server gates (`routes/attendance/attendanceApprovalRoutes.ts`): list and detail allow COMPANY, COMPANY_ROLE (`attendance_approval_list`), SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD. Approve and reject allow COMPANY, COMPANY_ROLE (`attendance_approval_add`), SITE_SUPERVISOR. Revoke allows COMPANY and COMPANY_ROLE (`penalty_review`).

### Entry points

- Profile menu, "Attendance" group, "Attendance Approval": route `/home/profile/attendance-approval`. Badge: `pendingApprovals + pendingApprovalsSiteSupervisors`.
- Notification tap for types 23 and 71: route `/home/notification-screen/attendance-approval` (Company, staff role, Site Supervisor only).
- Embedded as a tab in Payroll, Penalty list (section 4) with `embedded: true` and a bloc in payroll review mode.
- The detail screen has no named route. It is pushed with `Navigator.push(MaterialPageRoute)` from the list and returns a result map.

### Screens

| File | Kind | What it shows and offers |
| --- | --- | --- |
| `attendance_approval_list_view.dart` | screen | Tabs Employees / Site Supervisors with pending badges (Company, staff role, Site Supervisor), search, filter, cards with inline Reject and Approve, or Revoke |
| `attendance_approval_detail_view.dart` | screen | Header card, then two tabs. "Shift actions": other requests that exist for the same person, day and shift. "Action history": timeline of this request and a collapsible group per other request. Bottom bar: "Revoke current final action", or Reject and Approve |
| `widgets/attendance_approval_list_item.dart` | card | Person, request type, scheduled time against actual time, minutes late or early, grace minutes, site approval and company approval tiles, entry badges (manual entry, again check-in, again check-out), final status block (rejection action, penalty amount, reason), ownership badge (current final action, replaced by newer, revoked) |
| `widgets/attendance_approval_filter_dialog.dart` | bottom sheet | Request type, site status, company status, date range (from 1 January two years back to today) |
| `widgets/approve_attendance_dialog.dart` | dialog | Request summary, list of existing actions on the shift with a warning, confirm |
| `widgets/reject_attendance_dialog.dart` | dialog | Rejection action (radio), penalty option and amount (penalty only), reason |
| `widgets/attendance_request_details_box.dart` | widget | Read-only request summary used inside dialogs |
| `widgets/attendance_approval_inline_action_buttons.dart` | widget | Reject / Approve button pair and the single action button |
| `widgets/attendance_approval_actions.dart` | flow helper | Opens the dialogs, runs the callback, shows the success message |
| `widgets/attendance_approval_helpers.dart` | logic, badge | Labels, colours, visibility rules, `AttendanceRejectionActionType`, `DayFinalOwnershipBadge` |
| `widgets/cascade_action_note.dart` | widget | Info note shown when more than one request exists on the shift |
| `helpers/attendance_approval_action_ui_helper.dart` | logic | Formats action and history labels |

The revoke dialog is shared and lives in `presentation/ui/profile/options/penalties/widgets/revoke_penalty_dialog.dart`.

Count: 2 screens, 3 own sheets or dialogs, 1 shared dialog.

### State and logic

| Class | File | Main events or methods |
| --- | --- | --- |
| `AttendanceApprovalListBloc` | `logic/attendance_approval_list_bloc.dart` | Events `SearchAttendanceApprovalList`, `DebouncedSearchAttendanceApprovalList`, `ApplyAttendanceApprovalFilter`, `ClearAttendanceApprovalFilters`, `RemoveAttendanceApprovalItem`, `UpdateAttendanceApprovalItem`. Methods `approveItem`, `rejectItem`, `revokePenalty`, `getApprovalDetail`, `applyAssigneeUserType`. Flags `payrollReview`, `filtersLocked`, `hasPenalty` |
| `AttendanceApprovalDetailCubit` | `logic/attendance_approval_detail_cubit.dart` | `fetchDetail`, `approve`, `reject`, `revokePenalty` |

Model: `data/model/attendance_approval_model.dart` (844 lines). One class `AttendanceApprovalModel` serves both attendance approvals and manual entry requests. Nested: `ShiftContext`, `ExistingRequestAction`, `RequestActionHistoryEntry`, `ShiftActionHistoryByRequest`, `ManualEntryShift`, `ManualEntryTargetAttendance`.

### API

Through `AttendanceApprovalRepository` (`data/repository/attendance_approval_repository.dart`).

| ApiClient method | HTTP | Path | Notes |
| --- | --- | --- | --- |
| `getAttendanceApprovalList` | GET | `/attendance/approval/list` | Query: `page`, `limit`, `type`, `status` (one value or a comma list), `siteStatus`, `companyStatus`, `search`, `fromDate`, `toDate`, `hasPenalty`, `assigneeUserType` |
| `getAttendanceApprovalCount` | GET | `/attendance/approval/list` | Same query with `limit=1`; reads `meta.total`. Used by the penalties tab counters |
| `getAttendanceApprovalDetail` | GET | `/attendance/approval/detail` | Query: `approvalRequestId` |
| `approveAttendanceApproval` | POST | `/attendance/approval/approve` | Body: `approvalRequestId` |
| `rejectAttendanceApproval` | POST | `/attendance/approval/reject` | Body: `approvalRequestId`, `rejectionReason`, `rejectionActionType`, `penaltyAmount`, `penaltyOptionId` |
| `revokeAttendancePenalty` | POST | `/attendance/approval/revoke-penalty` | Body: `approvalRequestId`, `revokeReason`, `attendanceAction` (`approve` or `keep_previous`) |
| `getActivePenaltyOptions` | GET | `/penalty-options/active` | `PenaltyRepository`, loaded when "Penalty deduction" is chosen in the reject dialog |

### Realtime

No socket events. Notification types: `attendanceApprovalRequest` 23 and `attendanceApprovalEscalated` 71 open the list. `attendanceApprovalGranted` 24 and `attendanceApprovalRejected` 42 have no tap action.

### Device capabilities used

None beyond standard forms and dialogs.

### Rules worth knowing

Enum values (exact, same on server):

| Meaning | Values |
| --- | --- |
| Request `type` | 1 late check-in, 2 early check-out |
| `status`, `siteStatus`, `companyStatus` (`AttendanceApprovalStatus`) | 1 pending, 2 approved, 3 rejected, 4 escalated (site step only) |
| `rejectionActionType` (`AttendanceRejectionActionType`) | 1 full day absent, 2 half day leave, 3 penalty deduction |
| History `eventType` | 1 approved, 2 shift rejected, 3 shift action updated, 4 action revoked |

- The meaning of the `status` query depends on the caller: company status for Company and staff role, site status for Site Supervisor. The filter sheet values are mapped accordingly in `attendance_approval_list_view.dart`.
- The company list contains only requests whose site step is approved, rejected or escalated. Requests still waiting at the site are hidden from the company.
- Inline actions: Site Supervisor when site and company are both pending. Company and staff role when company is pending.
- A site supervisor's own request skips the site step and goes to the company (Doc section 8.3; the server reports the site step as approved for supervisor subjects).
- Reject form: action required (default full day absent). Reason required; the server needs 2 to 500 characters, the client only checks non-empty. For penalty: a penalty option must be chosen and the amount must be greater than 0 (two decimals). The amount field is locked until an option is chosen and is pre-filled from the option amount.
- Revoke: only Company, or staff role with `penalty_review`. The request must own the day's current final action (`isDayFinalAttendanceAction` true), company status must be rejected, it must not be revoked already, and the rejection action must be 1, 2 or 3. The dialog asks for a reason and one of two results: `approve` ("Approve this attendance") or `keep_previous` ("Keep previous action"). `keep_previous` is offered only when `hasPreviousDayFinalAction` is true.
- The revoke reason must contain at least one Latin letter (`[A-Za-z]`) on both client and server. A reason written only in Arabic, Hindi or Urdu is refused.
- Before opening the approve or reject dialog from the list, the client loads the request detail to get `shiftContext` (other actions on the same shift).
- After an action the client updates the row in place, or removes it when the status filter is "pending". It does not reload the list.
- Payroll review mode: one call with `status=1,3`, limit 500, for the selected month. The client keeps company-pending rows and rejected rows that still own the day's final action.

Differences from the Doc (Attendance, sections 8 to 11): none found in the parts that were read (list scoping, who can act, form validation, revoke rules). The day and salary effects of each action were not traced in the backend. The Doc does not mention the Latin-letter limit on the revoke reason.

Hardcoded English: "This will record your approval for this attendance request.", "Request Details", "Employee Name", "Shift", "Scheduled Time", "Actual Time".

### Size

17 Dart files, 4,236 lines. Complexity L: two-step approval, three rejection actions with penalty catalogue, revoke with two outcomes, and shift context and history tabs.

### Depends on

- Penalties feature: `revoke_penalty_dialog.dart`, `penalty_helpers.dart` (`canReviewPenalties`), `PenaltyRepository`, `PenaltyOptionModel`.
- Manual entry feature: `ManualEntryShiftDetailAccordion` for the existing-actions list.
- Shared components: `CommonAlertDialog`, `CommonFilterBottomSheet`, `CommonDateRangeRow`, `CustomDropDown`, `FillTabBar`, `TabBadgeText`, `SearchTextField`, `LoadMoreListener`, `DataErrorView`, `EmptyDataView`.
- Dashboard summary for badges.

---

## 3. Manual entry (manual attendance requests)

Folder: `presentation/ui/profile/options/manual_entry`

### Purpose

Queue of manual attendance corrections for past days. A site supervisor files a request for a guard and it waits for the company. A company correction is applied at once and appears here as an applied row. This folder holds the list, the detail, and the approve, reject, cancel and revoke actions.

Creating a correction is not in this folder. The form is `AddManualAttendanceView` in `presentation/ui/profile/options/attendance/` (route `.../attendance/create-manual-attendance`, endpoints `/attendance/manual/create`, `/attendance/manual/times`, `/attendance/manual/shift-context`). It belongs to the attendance inventory.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | View, approve (keep or change the action), reject, revoke | none |
| Company staff role | Per permission | List and detail need `manual_entry_list`; Approve/Reject need `manual_entry_add`; Revoke needs `penalty_review` |
| Site Supervisor | View requests for assigned sites; cancel a pending request | none |
| Guard | No entry point in the app | The detail screen hides all actions for a guard |

Server gates (`routes/attendance/attendanceRoutes.ts`): list, detail and shift-context allow COMPANY, COMPANY_ROLE (`manual_entry_list`), SITE_MANAGEMENT, SITE_SUPERVISOR, GUARD. Approve and reject allow COMPANY and COMPANY_ROLE (`manual_entry_add`). Cancel allows SITE_SUPERVISOR only. Revoke allows COMPANY and COMPANY_ROLE (`penalty_review`).

### Entry points

- Profile menu, "Attendance" group, "Manual Entry": route `/home/profile/manual-entry`. Badge: `pendingManualEntries + pendingManualEntriesSiteSupervisors`.
- From the attendance day view (`presentation/ui/profile/options/attendance/company/view_info/widget/widget.dart`): opens `/home/profile/manual-entry` with `extra: {initialSearch: <guard name>, status: 1}`. The route also accepts `fromDate` and `toDate`.
- Notification tap for type 30: `/home/notification-screen/manual-entry` (Company and staff role only).
- Embedded as a tab in Payroll, Penalty list (section 4).
- The detail screen is pushed with `Navigator.push(MaterialPageRoute)`.

### Screens

| File | Kind | What it shows and offers |
| --- | --- | --- |
| `manual_entry_list_view.dart` | screen | Tabs Employees / Site Supervisors with pending badges, search, filter, cards. Inline actions on pending rows: Reject and Approve for the company, Cancel for a site supervisor. Revoke on applied rows that own the day |
| `manual_entry_detail_view.dart` | screen | Header card, a compare card ("site requested" against "company applied" plus reason), then two tabs: "Shift actions" (manual requests for the same day) and "Action history" (reuses the attendance approval history tab). Bottom bar: Revoke, or Reject and Approve, or Cancel |
| `widgets/manual_entry_list_item.dart` | card | Person, status pill, ownership badge, site (company view only), date, request time, shift time, session time, entry action |
| `widgets/manual_entry_filter_dialog.dart` | bottom sheet | Status and date range |
| `widgets/manual_entry_approve_dialog.dart` | dialog | For a delete request: confirm only. Otherwise: company action (radio), check-in and check-out time pickers, penalty amount |
| `widgets/manual_entry_reject_dialog.dart` | dialog | Rejection reason |
| `manual_entry_actions.dart` | flow helper, dialog | Opens approve and reject dialogs; cancel confirmation dialog |
| `widgets/manual_entry_shift_detail_accordion.dart` | widget | Collapsible list of existing actions on the shift (also used by the attendance approval dialogs) |
| `widgets/manual_entry_helpers.dart` | logic | Status labels, filter values, revoke rules |

Count: 2 screens, 4 sheets or dialogs.

### State and logic

| Class | File | Main events or methods |
| --- | --- | --- |
| `ManualEntryListBloc` | `logic/manual_entry_list_bloc.dart` | Events `SearchManualEntryList`, `DebouncedSearchManualEntryList`, `ApplyManualEntryFilter`, `ClearManualEntryFilters`, `RemoveManualEntryItem`, `UpdateManualEntryItem`. Methods `approveItem`, `rejectItem`, `cancelItem`, `revokePenalty`, `applyAssigneeUserType`. Flags `payrollReview`, `filtersLocked`, `hasPenalty` |
| `ManualEntryDetailCubit` | `logic/manual_entry_detail_cubit.dart` | `fetchDetail`, `approve`, `reject`, `cancel`, `revokePenalty` |

### API

Through `AttendanceApprovalRepository`.

| ApiClient method | HTTP | Path | Notes |
| --- | --- | --- | --- |
| `getManualEntryList` | GET | `/attendance/manual/list` | Query: `page`, `limit`, `status` (one value or comma list), `search`, `fromDate`, `toDate`, `hasPenalty`, `assigneeUserType` |
| `getManualEntryCount` | GET | `/attendance/manual/list` | `limit=1`, reads `meta.total` |
| `getManualEntryDetail` | GET | `/attendance/manual/detail` | Query: `id` |
| `approveManualEntry` | POST | `/attendance/manual/approve` | Body: `requestId`, `appliedActionType`, `appliedCheckInTime` "HH:mm", `appliedCheckOutTime` "HH:mm", `appliedPenaltyAmount` |
| `rejectManualEntry` | POST | `/attendance/manual/reject` | Body: `requestId`, `rejectionReason` |
| `cancelManualEntry` | POST | `/attendance/manual/cancel` | Body: `requestId` |
| `revokeManualEntryPenalty` | POST | `/attendance/manual/revoke-penalty` | Body: `requestId`, `revokeReason`, `attendanceAction` (`approve` or `keep_previous`) |

### Realtime

No socket events. Notification type `manualEntryRequest` 30 opens the list for Company and staff role. `manualEntryApproved` 31 and `manualEntryRejected` 32 have no tap action.

### Device capabilities used

Time picker (check-in and check-out in the approve dialog).

### Rules worth knowing

Enum values (exact, server `utils/enum.ts`):

| Meaning | Values |
| --- | --- |
| Request `status` (`ManualEntryRequestStatus`) | 1 pending, 2 applied (the app labels it "Approved"), 3 rejected, 4 cancelled, 5 superseded (the app labels it "Replaced"), 6 revoked |
| `actionType`, `appliedActionType` (`ManualEntryActionType`) | 1 penalty deduction, 2 half day, 3 absent, 4 delete attendance, 5 edit attendance |
| `source` | 1 site request, 2 company direct |

Easy to get wrong: the action numbers differ from attendance approval. Here 1 is penalty and 3 is absent. In attendance approval 1 is absent and 3 is penalty.

- Status filter values offered: all, 1, 2, 3, 4, 6. Status 5 is not offered.
- Approve dialog: the company may keep or change the action (1, 2 or 3). Check-in and check-out times are required unless the action is absent. Penalty amount greater than 0 is required for penalty. The server accepts only 1, 2 or 3 as `appliedActionType`.
- A delete request (`actionType` 4) is approved with a plain confirmation and no body fields besides the id.
- Reject: reason required. The server needs 2 to 500 characters; the client only checks non-empty.
- Cancel: site supervisor only, pending rows only.
- Revoke: Company, or staff role with `penalty_review`. Row must be status 2, own the day's final action, and have action 1, 2 or 3. Same dialog and same Latin-letter rule as attendance approval.
- After a cancel the client writes status 5 into the row (list bloc and detail result), which displays as "Replaced". The server value for cancelled is 4. Do not copy this.
- Payroll review mode: one call with `status=1,2`, `hasPenalty=true`, limit 500. The client keeps pending rows and applied rows that still own the day's final action.

Differences from the Doc (Attendance, section 12): statuses and the who-can-do-what rules match in the parts that were read. The Doc names status 2 "Applied"; the app shows "Approved". Action types 4 and 5 are only touched on in Doc section 12.9.

Hardcoded English: action labels in `data/model/attendance_approval_model.dart` ("Deduct penalty from salary (KWD x)", "Half day", "Absent", "Delete attendance", "Attendance edited", "Check-in / Check-out"), and in the approve dialog ("Company Action", "Shift Time", "Site Action", both intro sentences), "Manual entry requests for this day", "No reason", "Unknown".

### Size

14 Dart files, 3,379 lines. Complexity L: shares the model and several widgets with attendance approval, has its own status set, an approve-with-changes dialog and three different action sets by role.

### Depends on

- Attendance approval feature: helpers, inline buttons, history tab, sticky tab header, request details box, cascade note.
- Penalties feature: revoke dialog and `canReviewPenalties`.
- Attendance feature: creation form and the day view that links here.
- Shared components as in section 2.

---

## 4. Company payroll

Folder: `presentation/ui/profile/options/company_payroll`

### Purpose

Company-side payroll. It covers the wage and bank settings per person, the salary revision history, a month dashboard, the monthly review lists (leave, bank details, bonus and penalty deductions, penalties), salary calculation, bulk release of payslips, sending payslips by email, and a payslip viewer per person with PDF download.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | Everything | none |
| Company staff role | Per permission | Menu item "Payroll" and the list need `payroll_setting_list`; Edit needs `payroll_setting_update`; history icon needs `payroll_setting_history_list`; "Payslips" row button needs `payroll_summary`; the Manage payslips icon needs `payroll_release` and `payroll_setting_list` |
| Site Supervisor, Guard | No access | not in their menu |

Server gates (`routes/payroll/newPayrollRoutes.ts`, `routes/payroll/payrollSettingRoutes.ts`), all COMPANY and COMPANY_ROLE only unless stated:

| Endpoint | Staff role permissions |
| --- | --- |
| GET `/payroll/payroll-setting/list` | `payroll_setting_list` |
| POST `/payroll/payroll-setting/create` | `payroll_setting_list` and `payroll_setting_add` |
| PUT `/payroll/payroll-setting/update` | `payroll_setting_list` and `payroll_setting_update` |
| GET `/payroll/payroll-setting/history` | `payroll_setting_history_list` (also open to GUARD and SITE_SUPERVISOR) |
| PUT `/payroll/payroll-setting/update-multiple-bank-details` | `payroll_setting_list` and `payroll_release` |
| GET `/payroll/dashboard-summary` | `payroll_release` |
| GET `/payroll/monthly-summary` | `payroll_summary` |
| GET `/payroll/monthly-status`, GET `/payroll/bulk-monthly-summary`, GET `/payroll/guard-list`, POST `/payroll/calculate-salary`, POST `/payroll/release-bulk`, POST `/payroll/send-payslip-email`, POST `/payroll/update-overtime-bonus`, GET `/payroll/incomplete-task-penalties`, POST `/payroll/incomplete-task-penalties/decide` | `payroll_setting_list` and `payroll_release` |
| GET `/payroll/download-salary-slip` | `payroll_setting_list` and `payroll_summary` (user types COMPANY, COMPANY_ROLE, GUARD) |

### Entry points

- Profile menu, "Payroll": route `/home/profile/company-payroll`.
- Guard details screen (`presentation/ui/profile/options/add_guard/guard_details_view.dart`): app bar icon opens `.../guard-details/payroll-guard-detail` (salary revision history). The icon has no user-type or permission check on the client.
- Child routes of `company-payroll`: `manage-payslips` (+ `leave-summary`, `review-all-employees`, `bank-bonus-overtime`, `payroll-penalty-list`, `process-payroll`), `add-payroll` (+ `common-list`), `payroll-guard-detail`, `release-salary` (+ `create-pay-slip`).

### Screens

| File | Kind | What it shows and offers |
| --- | --- | --- |
| `payroll_list_view.dart` | screen | "Payroll list". Tabs Employees / Site Supervisors, search, one card per person. App bar icon opens Manage payslips. The floating "add" button is commented out |
| `widgets/widgets.dart` | card, dialog | `PayrollListItemView` (name, email, basic, gross and net wage; bank icon opens a bank details dialog; history icon; row buttons Edit and Payslips) |
| `add_payroll/add_payroll_view.dart`, `add_payroll/widgets/widgets.dart` | screen, dialog | Add or edit payroll setting. Fields: person (picker through `common-list`), effective month (month picker dialog), basic wage, gross wage, net wage, bank account number, account holder name, bank name, SWIFT code |
| `guard_details/payroll_guard_details_view.dart`, `guard_details/widgets/widgets.dart` | screen | "Payroll history": header card and a timeline of salary revisions (effective month, basic, gross, net, "current" marker) |
| `manage_payslips/manage_payslips_view.dart`, `manage_payslips/widgets/widgets.dart` | screen, sheet | Month dashboard. Year selector (bottom sheet), horizontal month cards with status, buttons "Process payroll" and "Review all employees / site supervisors", four tiles (Leave summary, Bank details, Bonus and penalty deductions, Penalty list), totals card (total people, people to be paid, bank transfer total) |
| `manage_payslips/options/process_payroll/process_payroll_view.dart`, `.../widgets/widgets.dart` | screen, sheet, dialogs | Month list of people with checkboxes and select-all, search, employee-type filter sheet, buttons "Release payslips" and "Send payslips by email". Dialogs: recalculation required, missing net wage, partial release errors, release confirmation |
| `manage_payslips/options/process_payroll/widgets/incomplete_task_penalties_modal.dart` | dialog | Per incomplete task day: choose "Apply penalty" (amount and comments) or "Do not apply", then "Save and continue release" |
| `manage_payslips/options/review_all_employees/review_all_employees_view.dart`, `.../widgets/widgets.dart` | screen | "Monthly salary summary": read-only card per person (bank details, department, salary breakdown, net salary). For the current month a "Process payroll" button recalculates salaries and shows "Last processed" |
| `manage_payslips/options/bank_bonus_overtime/bank_bonus_overtime_view.dart`, `.../widgets/widgets.dart` | screen (two modes) | Mode "Bank Details": bulk edit of bank fields for selected people. Mode "Bonus and Overtime" (screen title "Bonus and penalty deductions"): bulk edit of bonus and bonus note for selected people; the penalty deduction is shown read-only and sent back unchanged; net pay is previewed live (present-days wage + overtime + bonus, minus leave, absences, penalties and tax). Both modes: search, select-all, Save. Bonus mode adds a banner that jumps to rows with a missing bonus note |
| `manage_payslips/options/leave_summary/leave_summary_view.dart`, `.../widget/widget.dart` | screen, sheet, dialogs | Leave requests of the month. Search, status filter sheet, approve or reject per row, select-all with bulk approve or bulk reject (reason per row) |
| `manage_payslips/options/payroll_penalty_list/payroll_penalty_list_view.dart` | screen | "Penalty list" for the month. Tabs Employees / Site Supervisors, then tabs Penalties, Selfie penalties (employees only), Task penalties, Attendance approvals, Manual attendance entry. Each tab embeds a list from another feature with filters locked to the month |
| `release_salary/release_salary_view.dart`, `release_salary/widgets/widgets.dart` | screen | Titled "Pay slip". Payslip viewer for one person: month and year dropdowns, payslip content, Download button when the salary was released. Despite the folder name it releases nothing |
| `release_salary/create_pay_slip/*` (4 files, 686 lines) | screen | Dead code. Nothing navigates to `create-pay-slip`, and its endpoint POST `/payroll/release` is commented out on the server |

Count: 11 screens (one dead), 11 sheets or dialogs.

### State and logic

| Class | File | Main events or methods |
| --- | --- | --- |
| `PayrollListBloc` | `logic/payroll_list_bloc.dart` | `SearchPayrollList`, `DebouncedSearchPayrollList`, `ChangePayrollWorkforceTab` |
| `AddPayrollCubit` | `add_payroll/logic/add_payroll_cubit.dart` | `getGuardList`, field change methods, `addPayroll`, `updateTask` (update), `isPayrollEdited` |
| `PayrollGuardDetailsCubit` | `guard_details/logic/payroll_guard_details_cubit.dart` | `fetchPayrollHistory` |
| `ManagePayslipsBloc` | `manage_payslips/logic/manage_payslips_bloc.dart` | `GetMonthlyStatusData`, `GetDashboardSummary`, `SelectMonth`, `SelectYear`, `RefreshPage` |
| `ProcessPayrollBloc` | `manage_payslips/options/process_payroll/logic/process_payroll_bloc.dart` | `FetchData`, `LoadMore`, `RefreshPage`, `LoadGuardTypes`, `SearchQueryChanged`, `ApplyGuardTypeFilter`, `TogglePayrollItemSelection`, `ToggleSelectAllPayrollItems`, `CheckIncompleteTasksBeforeRelease`, `SubmitIncompleteTaskDecisions`, `ReleasePayslips`, `CalculateSalary`, `SendPayslipsByEmail`, plus dialog-clearing events |
| `ReviewAllEmployeesBloc` | `manage_payslips/options/review_all_employees/logic/review_all_employees_bloc.dart` | list fetch, `GetSalaryUpdate` |
| `BankBonusOvertimeListBloc` | `manage_payslips/options/bank_bonus_overtime/logic/bank_bonus_overtime_bloc.dart` | `applySearch`, `saveBankDetails`, `saveBonus` |
| `LeaveSummaryBloc` | `manage_payslips/options/leave_summary/logic/leave_summary_bloc.dart` | `SearchLeaveSummary`, `ApplyLeaveSummaryStatusFilter`, `ClearLeaveSummaryStatusFilter`, `ApprovePayrollLeave`, `RejectPayrollLeave`, `BulkDecidePayrollLeaves` |
| `ReleaseSalaryBloc` | `release_salary/logic/release_salary_bloc.dart` | `GetOneGuardEvent`, `MonthYearEvent`, `MonthEvent`, `YearEvent`, `GetMonthlyPayrollEvent`, `DownloadPaySlipEvent` |
| `CreatePaySlipCubit` | `release_salary/create_pay_slip/logic/create_pay_slip_cubit.dart` | dead code |

The payroll penalty list creates five blocs from other features with locked filters: two `PenaltyListBloc`, `TaskPenaltyListBloc`, `AttendanceApprovalListBloc` and `ManualEntryListBloc` (the last two in payroll review mode, page size 500).

### API

Through `UserRepository` (`data/repository/user_repository.dart`) unless another repository is named.

| ApiClient method | HTTP | Path | Used by |
| --- | --- | --- | --- |
| `getCompanyPayrollList` | GET | `/payroll/payroll-setting/list` | Payroll list. Query: `page`, `limit`, `search`, `assigneeUserType` |
| `addPayroll` | POST | `/payroll/payroll-setting/create` | Add form. Body: `guardId`, `basicWage`, `grossWage`, `netWage`, `effectedDate` "yyyy-MM", `accountNumber`, `accountHolderName`, `bankName`, `swiftCode` |
| `updatePayroll` | PUT | `/payroll/payroll-setting/update` | Edit form. Same body plus `payrollSettingId` |
| `getPayrollSettingHistory` | GET | `/payroll/payroll-setting/history` | Payroll history. Query: `guardId` |
| `getMonthlyStatusResponse` | GET | `/payroll/monthly-status` | Month cards. Query: `year`, `assigneeUserType` |
| `getDashboardSummaryResponse` | GET | `/payroll/dashboard-summary` | Totals card. Query: `month`, `year`, `assigneeUserType` |
| `bulkMonthlyPayrollSummary` | GET | `/payroll/bulk-monthly-summary` | Process payroll and Review all. Query: `month`, `year`, `page`, `limit` 10, `guardTypeId`, `search`, `assigneeUserType` |
| `monthlyPayrollSummary` | GET | `/payroll/monthly-summary` | Payslip viewer. Query: `guardId`, `month`, `year` |
| `updateSalary` | POST | `/payroll/calculate-salary` | Recalculate. Body: `month`, `year`, `assigneeUserType`. The response rows with `code` `NET_WAGE_NOT_SET` give the names of people without a net wage |
| `releaseBulkPayslips` | POST | `/payroll/release-bulk` | Release. Body: `year`, `month`, `guardIds[]`, `assigneeUserType` |
| `sendPayslipByEmail` | POST | `/payroll/send-payslip-email` | Same body as release |
| `getIncompleteTaskPenalties` | GET | `/payroll/incomplete-task-penalties` | Query: `month`, `year`, `guardIds` (comma list) |
| `decideIncompleteTaskPenalties` | POST | `/payroll/incomplete-task-penalties/decide` | Body: `month`, `year`, `decisions[] {scheduledTaskId, applyPenalty, penaltyAmount, comments}` |
| `bankDetailsAndBonusAndOvertime` | GET | `/payroll/guard-list` | Bank and bonus lists. Query: `month`, `year`, `page`, `limit`, `search`, `assigneeUserType` |
| `updateBonusOvertime` | POST | `/payroll/update-overtime-bonus` | Body: `month`, `year`, `guards[] {id, bonus, bonusNote, penaltyDeductions}` |
| `updateMultipleBankDetails` | PUT | `/payroll/payroll-setting/update-multiple-bank-details` | Body: `month`, `year`, `guards[] {guardId, accountNumber, accountHolderName, bankName, swiftCode}` |
| none (plain Dio in `ReleaseSalaryBloc`) | GET | `/payroll/download-salary-slip` | PDF bytes. Query: `guardId`, `month`, `year` |
| `releasePayroll` | POST | `/payroll/release` | Dead. Called only by the unreachable create-pay-slip screen; route disabled on the server |
| `getGuardsList`, `getSiteSupervisorList` | GET | `/gaurd/guard-list?isPermission=true`, `/site-supervisor/list` | Person picker in the add form (`GuardRepository`, `SiteSupervisorRepository`) |
| `getGuardsOne`, `getSiteSupervisor` | GET | `/gaurd/get-guard`, `/site-supervisor/get` | Join date for the payslip viewer |
| `getGuardType` | GET | `/gaurd/get-guard-types` | Employee-type filter in Process payroll (`GuardRepository`) |
| `getLeaveList`, `approveLeave`, `bulkUpdateLeaveStatus` | GET, POST, POST | `/leave/leave-list`, `/leave/update-leave-status`, `/leave/bulk-update-leave-status` | Leave summary (`LeaveRepository`) |

`downloadPayrollSlip` in ApiClient (GET `/payroll/download-salary-slip` with a body) is unused.

The Penalty list screen also drives the list endpoints of the penalties, task penalties, attendance approval and manual entry features. See their inventories.

### Realtime

None. No socket events and no notification type opens payroll.

### Device capabilities used

- PDF download to the device and open in another app (`open_file`). Android path is the public `Download/Security-Saas` folder; iOS path is the app documents folder. A storage permission check runs first (needed only below Android 13; see `StoragePermissionDelegate` in `utils/permission_delegate.dart`).
- Month picker dialog for the effective month.
- Email is sent by the server; the app only triggers it.

### Rules worth knowing

Release flow (Process payroll):

1. Select people. A row is selectable when it has a payroll setting and either the salary is not released or the email is not sent.
2. "Release payslips" takes the selected rows that are not released yet and first calls the incomplete-task check.
3. If incomplete task days exist, a dialog forces a decision for every item: apply (amount greater than 0 and at most 99999.99, comments at least 5 characters) or do not apply. The decisions are saved, then the release confirmation appears.
4. Release. Three outcomes:
   - Success: list reloads, selection cleared.
   - `recalculation_required` (returned as an error): a dialog offers "Calculate". After calculation either the "missing net wage" dialog lists the names, or the release confirmation is shown again.
   - Partial failure: the response lists `name` and `error` per person; a dialog shows them.
5. "Send payslips by email" takes the selected rows that are released and not yet emailed.

Server refusals per person on release (`controllers/payroll/newPayrollController.ts`): pending leave request, pending manual entry, pending attendance approval, pending penalty, pending incomplete-task decision, salary already released, net wage not set. The release and email endpoints accept past months only (not the current or a future month).

Month status values: the server returns `NO_EMPLOYEES`, `PENDING`, `PARTIAL`, `COMPLETED` for each of the 12 months. The month card derives `CURRENT` and `UPCOMING` locally for display. The dashboard also tests the server status for `CURRENT` and `UPCOMING` to disable tiles; those tests never match, so in practice the only disabled control is "Process payroll" when the selected month number equals the current month number.

Other rules:

- A month card can be selected only when its month number is not greater than the current month number. Both this check and the "Process payroll" check ignore the year.
- Years offered: from the company account creation year to the current year. Months before the company creation month are hidden.
- Payroll setting form (single edit), client: wages are sent as integers (decimals are lost), maximum 8 characters each; bank account number digits only, minimum 16, no maximum; SWIFT code minimum 8; effective month not before the current month.
- Payroll setting, server (`utils/validations/payroll/payrollSettingValidator.ts`): wages numbers of 0 or more; account number digits only, 9 to 18; holder name 2 to 55, letters of any script and spaces; bank name 2 to 55; SWIFT 8 to 16; `effectedDate` in the form `YYYY-MM`, not before the join month, or not before the month after the last released salary.
- A payroll setting is created automatically with the employee (Doc, employee section). The add button on the list is commented out, so only edit is reachable in the app.
- Row "Edit" is hidden when the person is deleted and all salaries are released, or when `hasValidWorkPeriod` is false.
- Bulk bank edit, client: holder name 2 to 55 (the field accepts Latin letters and spaces only), account number 16 to 30 (the field accepts letters, digits and spaces), bank name 2 to 55, SWIFT 8 to 16. Server for the bulk endpoint: account number digits only, 16 to 30; the other limits are the same.
- The account number limits therefore differ between the single form (client 16 or more, server 9 to 18) and the bulk form (16 to 30). See open question 8.
- Bonus edit: a bonus greater than 0 needs a note of at least 2 characters, maximum 200. Only changed rows are sent. There is no overtime input although the endpoint and enum are named "overtime".
- Leave summary: only rows with overall status pending can be selected. Bulk reject needs a reason of at least 2 characters for each selected row. This is the only place in the app that uses bulk leave decisions.
- Payslip viewer: default selection is the previous month. Months offered run from the join month to the previous month. The initial values use `DateTime.now().month - 1`, which is 0 in January (see open question 6). Download is offered only when `isSalaryGiven` is true.
- Selfie penalties tab is shown for employees only.
- Salary history endpoint: when the caller is a guard or site supervisor the server ignores the `guardId` query and returns the caller's own history. The payroll history icon on the guard details screen is shown to any viewer, so a site supervisor who opens it from a guard's details gets their own history under the guard's screen (see open question 19).
- Incomplete-task decision: the Doc says the comment is optional when applying. Code requires at least 5 characters on client and server.

Doc coverage: there is no payroll section in the Doc. Related text: permission list (line 8089) and incomplete task days in payroll (lines 3636 to 3680).

Hardcoded English: the Process payroll title "Guards - <Month>,<Year>" (also used for site supervisors), month names from `Month.label` in payslip titles, "KWD".

### Size

49 Dart files, 10,878 lines (manage_payslips 6,636; release_salary 1,892 including 686 dead; add_payroll 1,012; guard_details 480). Complexity XL: ten live screens, a multi-step release flow with four dialog branches, two bulk editors, and a review screen that embeds five lists from other features.

### Depends on

- Penalties feature (`PenaltyListScreen`, `TaskPenaltyListScreen`, their blocs, `PenaltyTabCountLoader`), attendance approval and manual entry lists (sections 2 and 3).
- Leave repository and leave widgets, guard and site supervisor repositories, employee types.
- Shared: `CommonListScreen`, `CommonFilterBottomSheet`, `CustomDropDown`, `SearchTextField`, `FillTabBar`, `TabBadgeText`, `CommonCard`, `CustomAlertDialog`, `storagePermission` helper (`presentation/ui/profile/options/edit_profile/widgets/widgets.dart`).
- No import from the payslips folder. The company payslip viewer and the employee payslip (section 5) are two separate widgets that share the name `ReleaseSalaryContain`; the employee one imports `PaySlipShimmer` from here.

---

## 5. Payslips

Folder: `presentation/ui/profile/options/payslips`

### Purpose

A guard or site supervisor views their own payslip for a month and downloads it as PDF.

### Who uses it

Guard and Site Supervisor. Both have "Payslips" in the profile menu. No permission names apply.

Server gates: GET `/payroll` allows GUARD and SITE_SUPERVISOR and returns the caller's own salary record. GET `/payroll/download-salary-slip` allows COMPANY, COMPANY_ROLE and GUARD. SITE_SUPERVISOR is not in that list (see open question 4).

### Entry points

Profile menu "Payslips": route `/home/profile/payslips`. Children: `payroll-details` (extra `PaySlipsDetailsArgs {guardId, month, year}`) and `payroll-history` (no navigation leads to it).

### Screens

| File | Kind | What it shows and offers |
| --- | --- | --- |
| `payslips_view.dart` | screen, sheet | "Payslips for <year>" with a year bottom sheet, and a list of months (newest first). Tapping a month opens the payslip |
| `payslips_details/payslips_details_view.dart`, `payslips_details/widgets/widgets.dart` | screen | Payslip: person and bank details, salary details (payable days, holidays, working days, loss-of-pay days), earnings and deductions (basic, gross, net, present-days wage, overtime, bonus and note, penalty deduction, leave deduction), payable salary, currency note. App bar download icon |
| `payroll_history/payroll_history_view.dart` | screen | Stub. Its bloc generates 100 fake rows with today's date. Not reachable |

Count: 3 screens (one stub), 1 sheet.

### State and logic

| Class | File | Main events |
| --- | --- | --- |
| `PayslipsBloc` | `logic/payslips_bloc.dart` | empty |
| `PayslipsDetailsBloc` | `payslips_details/logic/payslips_details_bloc.dart` | `GetOneSalaryEvent`, `DownloadPaySlipDetailEvent` |
| `PayrollHistoryBloc` | `payroll_history/logic/payroll_history_bloc.dart` | fake data only |

Model: `data/model/slips_details_model.dart` (`SlipsDetailsData`).

### API

| ApiClient method | HTTP | Path | Notes |
| --- | --- | --- | --- |
| `getOneSalary` | GET | `/payroll` | `UserRepository.getOneSalary`. Query: `month`, `year` only; the server uses the caller's id |
| none (plain Dio in `PayslipsDetailsBloc`) | GET | `/payroll/download-salary-slip` | PDF bytes. Query: `guardId`, `month`, `year` |

### Realtime

None.

### Device capabilities used

PDF download and open in another app, with the same storage paths and permission check as section 4.

### Rules worth knowing

- Years offered: from the join year to the current year. Months offered: from the join month to the current month, including the current month.
- Join date comes from `guardDetails.joinDate`, else `joinDate`, else `createdAt` of the profile.
- When the server returns no record (empty object), the screen shows "No payslip data" and hides the download icon.
- The screen does not check whether the salary was released. The server returns the salary record for the month whatever its status (see open question 5).
- The server does not compare the `guardId` query of the download with the caller (see open question 4).

Doc: no section. The role overview lists "Payslips" for Guard and Site Supervisor.

### Size

12 Dart files, 1,113 lines. Complexity S: two live screens and one download; the history screen is a stub.

### Depends on

`UserRepository`, `storagePermission` helper, `NoDataWidget`, `CommonCard`, shimmer from the company payslip viewer (`PaySlipShimmer` in `company_payroll/release_salary/widgets/widgets.dart`).

---

## 6. Shifting (shift definitions)

Folder: `presentation/ui/profile/options/shifting_list`

### Purpose

The company defines the shifts of each site: a name (Morning, Afternoon or Evening) with a start and end time. Shifts are later picked when scheduling people. Site supervisors can see the shifts of their sites.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | List, add, edit, activate or deactivate, delete | none |
| Company staff role | Per permission | Menu item, bottom tab content and home card need `shifting_list`; add button needs `shifting_add` and `shifting_list`; add and edit forms are wrapped in `PermissionGuard` (`shifting_add` or `shifting_update`); Edit needs `shifting_update`; Delete needs `shifting_delete`. The status toggle has no client permission check |
| Site Supervisor | View only (no add, edit, toggle or delete) | by user type |
| Guard | No access | |

Server gates (`routes/shifting/shiftingRoutes.ts`): list allows COMPANY, COMPANY_ROLE (`shifting_list`), SITE_MANAGEMENT, SITE_SUPERVISOR. Add needs `shifting_list` and `shifting_add`. Update and status change need `shifting_list` and `shifting_update`. Delete needs `shifting_list` and `shifting_delete`. All writes are COMPANY and COMPANY_ROLE only. The client calls the list with `?isPermission=true`, which skips the permission check.

### Entry points

- Bottom bar tab "Shifting" for Company and staff role (`presentation/components/bottom_bar.dart`, `MainNavDestination.shifting`), shown without a back arrow.
- Profile menu "Shifting" for Company and Site Supervisor: `/home/profile/shifting-list`.
- Home card "Shifting" for Company and Site Supervisor: `/home/shifting-list`.
- Site detail screen (company): pushes `<base>/shifting-list` with `extra: SiteData` to pre-filter by site, where `<base>` is `/home` or `/home/profile` depending on how the site list was opened. Only the `/home/shifting-list` route reads the extra; `/home/profile/shifting-list` ignores it, so the list is then not filtered.
- Form routes: `.../shifting-list/create-shifting`, and from the bottom tab `/home/create-shifting`. Extra: `CreateShiftingArgs`.

### Screens

| File | Kind | What it shows and offers |
| --- | --- | --- |
| `shifting_list_view.dart` | screen | "Shifting list": search, filter, cards, floating add button |
| `widgets/widgets.dart` | card, sheet, dialogs | `ShiftingItemView` (shift name, time range, site, status badge used as activate or deactivate toggle, Edit, Delete). `shiftingFilterStatusDialog` bottom sheet (site, status). `onDeleteShifting` and `onActiveInActiveShift` confirm dialogs |
| `create_shifting/create_shifting_screen.dart` | screen | Add or edit shifting. Shows a prerequisite banner when the company has no active site |
| `create_shifting/widgets/widgets.dart` | form | Duty type (Morning, Afternoon, Evening), site, from time, to time (time picker, dial only) |

Count: 2 screens, 3 sheets or dialogs.

### State and logic

| Class | File | Main events |
| --- | --- | --- |
| `ShiftingListBloc` | `logic/shifting_list_bloc.dart` | `DeleteShifting`, `UpdateShifting` (status toggle), `SearchShiftingList`, `DebouncedSearchShiftingList`, `ChangeStatusEvent`, `ClearShiftingFilters`, `GetShiftingFilterData` |
| `CreateShiftingBloc` | `create_shifting/logic/create_shifting_bloc.dart` | `GetSitesList`, `SetCreateShiftingList`, `ChangeDropdownValue`, `ChangeTime`, `CreateShift` |

Model: `data/model/shifting_model.dart` (`ShiftingModel`: `shiftName`, `startTime`, `endTime`, `isActive`, `site`).

### API

| ApiClient method | HTTP | Path | Repository and notes |
| --- | --- | --- | --- |
| `getShiftingList` | GET | `/shifting/shift-list?isPermission=true` | `CompanyRepository.getShiftingList`. Query: `page`, `limit`, `search`, `isActive`, `siteId` |
| `addShifting` | POST | `/shifting/add-shifting` | `ShiftingRepository`. Body: `siteManagementId`, `shiftName`, `startTime` "HH:mm", `endTime` "HH:mm" |
| `updateShifting` | PUT | `/shifting/update-shifting` | `ShiftingRepository`. Same body plus `shiftingId` |
| `activeInactiveShifting` | PATCH | `/shifting/shifting-status` | `CompanyRepository`. Query: `shiftingId` |
| `deleteShifting` | DELETE | `/shifting/delete-shifting` | `CompanyRepository`. Query: `shiftingId` |
| `getSitesList` | GET | `/site/site-list?isPermission=true` | `CompanyRepository.getSiteList`. Site filter and site field (company only) |

### Realtime

None.

### Device capabilities used

Time picker.

### Rules worth knowing

- Active status values (`ActiveStatus`): 1 active, 2 inactive. Filter "All" sends nothing.
- Shift names sent to the server are the English titles "Morning", "Afternoon", "Evening" (`ShiftingTypeEnum.title`), whatever the app language.
- Start and end time cannot be equal. End before start is allowed and means an overnight shift.
- Choosing a new start time clears the end time.
- The site cannot be changed in edit mode. Only active sites are offered.
- The form is blocked with a banner when the company has no active site.
- Edit is offered only when the shift's site is active and not deleted. The status toggle is offered when the site is not deleted. Delete is always offered to those allowed.
- Server rules (`utils/validations/shifting/`): a shift is rejected when another shift on the same site has the same start and end time; name 2 to 55 characters; times in `HH:mm`. The Doc adds that a shift with an active schedule cannot be deactivated or deleted; that rule was not traced in the backend.
- A site supervisor's list is scoped by the server to assigned sites. The client sends the supervisor's own user id as `siteId`; the server ignores it. Because of that value the filter icon always looks "active" for a supervisor.
- Shifts named "Custom <start>-<end>" are created by the Change period flow (scheduling inventory). The mobile edit form has no Custom option: for such a shift no duty type is preselected and Update stays disabled until Morning, Afternoon or Evening is chosen, so saving sends a new name (see open question 7).

Differences from the Doc (Scheduling, section 2):

- The Doc lists an optional description. The mobile form has no description field.
- The Doc says the status badge needs the Shifting Update permission. The mobile app shows the toggle to every staff role user and relies on the server to refuse.
- The Doc access table names Company, Company Role and Site Management. On mobile the Site Supervisor also sees the list, read-only, and the server allows it.
- The Doc says a Custom shift keeps its name when edited. The mobile form cannot keep it.

### Size

10 Dart files, 1,777 lines. Complexity M: one list with filters and a four-field form.

### Depends on

Site list, `PermissionGuard`, `CommonFilterBottomSheet`, `CustomDropDown`, `SearchTextField`, `CustomAlertDialog`, main navigation bloc (bottom tab back handling).

---

## 7. Shift (my schedule)

Folder: `presentation/ui/profile/options/shift`

### Purpose

A guard or site supervisor sees the schedules assigned to them: shift, site, date range, and the instructions attached to the schedule.

### Who uses it

Guard and Site Supervisor only. No permission names apply. The server endpoint allows GUARD, SITE_MANAGEMENT and SITE_SUPERVISOR.

### Entry points

- Bottom bar tab "Shift" for Guard and Site Supervisor (`MainNavDestination.shift`), without a back arrow.
- Notification tap for type `schedulingCreated` 7 (Guard and Site Supervisor): `/home/notification-screen/shift-list`.
- Home "Today's schedule" card, info icon: `/home/shift-details` with the schedule as extra.
- Route `/home/profile/shift` exists, but no menu lists it.
- Details routes: `.../shift-list/shift-details`, `.../shift/shift-details`, `/home/shift-details`. Extra: `GuardShiftData`.

### Screens

| File | Kind | What it shows and offers |
| --- | --- | --- |
| `shift_screen.dart` | screen | "Shift": search, date filter, cards with "View info" |
| `widgets/widgets.dart` | card, sheet | `GuardShiftItemView` (shift name and time, site name, email, mobile, from date, to date, address). `filterShiftDialog` bottom sheet (date range) |
| `shift_details/shift_details_view.dart` | screen | Shift details, employee details, site details, and the list of instructions (title and rich text with read more) |

Count: 2 screens, 1 sheet.

### State and logic

`ShiftBloc` in `logic/shift_bloc.dart`: `SearchShiftList`, `DebouncedShiftList`, `OnApplyFilterEvent`, `ClearShiftFilters`. The details screen has no bloc; it renders the object passed as route extra.

Model: `data/model/guard_shift_model.dart` (`GuardShiftData` with `shift`, `site`, `guard`, `instructions[]`, `fromDate`, `toDate`, `isCancel`).

### API

| ApiClient method | HTTP | Path | Notes |
| --- | --- | --- | --- |
| `getGuardShift` | GET | `/scheduling/assigned-schedules` | `GuardRepository.getGuardShift`. Query: `page`, `limit`, `search`, `fromDate`, `toDate`, and `assigneeUserType=8` when the caller is a site supervisor |

### Realtime

No socket events. Notification type `schedulingCreated` 7 opens the list.

### Device capabilities used

Read-only rich text for instructions (HTML converted to a rich text document). Links inside an instruction open in the browser.

### Rules worth knowing

- For a site supervisor the server scopes this endpoint by `assigneeUserType`: 8 returns the supervisor's own schedules, 5 returns schedules of guards on the supervisor's sites (the leave form uses this), and no value returns both. This screen always sends 8 for a supervisor.
- The endpoint returns only schedules that are not cancelled and not deleted (`isCancel` 1 means active).
- The filter sheet shows only the date range. Site filter fields exist in the bloc but are never filled.
- The date filter starts at the profile creation date.
- Check-in is not on this screen. It is on the home screen (attendance inventory).

Doc (Scheduling, section 4.9): employees and site supervisors can view the schedules assigned to them and cannot change them. The app matches this.

### Size

6 Dart files, 885 lines. Complexity S: one read-only list and one read-only details screen.

### Depends on

`QuillReadMoreViewer` (`utils/quill_read_more_view.dart`), `VisitorSiteList` sliver from the visitor feature, `CommonFilterBottomSheet`, `CommonDateRangeRow`.

---

## 8. Instruction

Folder: `presentation/ui/profile/options/instruction`

### Purpose

Site instructions written by the company: a title and a formatted text for one site. Instructions are attached to schedules and then shown to the scheduled person in the shift details.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | List, add, edit, delete | none |
| Company staff role | Per permission | Menu item and list need `instruction_list`; add button needs `instruction_add` and `instruction_list`; forms are wrapped in `PermissionGuard` (`instruction_add` or `instruction_update`); Edit needs `instruction_update`; Delete needs `instruction_delete` |
| Site Supervisor | View only | by user type |
| Guard | No list screen. Sees instructions inside shift details | `InstructionView` throws `UnimplementedError` for a guard |

Server gates (`routes/instruction/instructionRouter.ts`): list allows COMPANY, COMPANY_ROLE (`instruction_list`), SITE_MANAGEMENT, SITE_SUPERVISOR. Create needs `instruction_list` and `instruction_add`; update `instruction_list` and `instruction_update`; delete `instruction_list` and `instruction_delete`; writes are COMPANY and COMPANY_ROLE only. The client calls the list with `?isPermission=true`.

### Entry points

- Bottom bar tab "Instruction" for Company and staff role (`MainNavDestination.instruction`).
- Profile menu "Instruction" for Company and Site Supervisor: `/home/profile/instruction`.
- Route `/home/instruction` exists; the home card switch handles "Instruction" but no home card with that key is defined.
- Form routes: `.../instruction/instruction-entry` and `/home/instruction-entry`. Extra: `AddInstructionArgs`.

### Screens

| File | Kind | What it shows and offers |
| --- | --- | --- |
| `instruction_view.dart` | switch | 3, 4 and 8 open `CompanyInstructionView` |
| `company/company_instruction_view.dart` | screen | "Instruction": search, site filter (company only), cards, floating add button |
| `company/widget/widget.dart` | card, sheet, dialog | `InstructionItemView` (title with read more, formatted description with read more, site name and mobile, Edit, Delete). `filterInstructionDialog` bottom sheet (site). `onDeleteInstruction` confirm dialog |
| `company/add_instruction/add_instruction_view.dart` | screen | Add or edit instruction, with the same "no active site" banner as shifting |
| `company/add_instruction/widgets/widgets.dart` | form | Site, title, instruction text (rich text editor) |

There is no separate details screen. The list card shows the full text behind "read more".

Count: 2 screens, 2 sheets or dialogs.

### State and logic

| Class | File | Main events or methods |
| --- | --- | --- |
| `CompanyInstructionBloc` | `company/logic/company_instruction_bloc.dart` | `DeleteInstructionList`, `SearchInstructionList`, `DebouncedSearchInstructionList`, `OnApplyFilterEvent`, `ClearInstructionFilters`, `GetSiteList` |
| `AddInstructionCubit` | `company/add_instruction/logic/add_instruction_cubit.dart` | `getSitesList`, `onSiteChanged`, `onTitleChanged`, `onDescriptionChanged`, `onAddInstruction`, `onUpdateInstruction` |

### API

Through `InstructionRepository` (`data/repository/instruction_repository.dart`).

| ApiClient method | HTTP | Path | Notes |
| --- | --- | --- | --- |
| `getInstruction` | GET | `/instruction/get-instruction?isPermission=true` | Query: `page`, `limit`, `search`, `siteId` |
| `createInstruction` | POST | `/instruction/create-instruction` | Body: `site`, `title`, `description` (HTML) |
| `updateInstruction` | PUT | `/instruction/update-instruction` | Body: `_id`, `site`, `title`, `description` (HTML) |
| `deleteInstruction` | DELETE | `/instruction/delete-instruction` | Query: `instructionId` |
| `getSitesList` | GET | `/site/site-list?isPermission=true` | `CompanyRepository.getSiteList` |

### Realtime

None.

### Device capabilities used

Rich text editor (`presentation/components/common_quill_editor.dart`, package `flutter_quill` 11.5). The toolbar config switches on bold and link (with a custom link dialog) and switches off undo, redo, font size, font family, clipboard, search, header, quote, check list, code block, alignment, clear format, strikethrough, indent, subscript, superscript, inline code, text colour and background colour. Italic, underline, numbered list and bullet list are not set in the file and stay at the package default (UNVERIFIED: the package default shows them). The text is stored as HTML: the editor document is converted to HTML on save (`vsc_quill_delta_to_html`, email-safe options) and HTML is converted back to an editor document on edit and on display (`flutter_quill_delta_from_html`). Links open in the browser.

### Rules worth knowing

- The description is HTML on the wire. Both native apps must write HTML that the web panel and the other mobile platform can read, and must render HTML written by them.
- Title: required, at least 2 characters, at least one letter. The server maximum is 255 and the title must be unique per site. The client allows up to 500.
- Description: at least 10 characters. The client counts the plain text; the server counts the HTML string.
- The site cannot be changed in edit mode. Only active sites are offered. Edit is offered only when the instruction's site is active.
- A site supervisor's list is scoped by the server.

Differences from the Doc (Scheduling, section 3):

- The Doc describes a "view" icon that shows site, title and description. The mobile app has no details view; the card shows the content inline.
- The Doc gives the title length as 2 to 255. The mobile form allows up to 500 and leaves the 255 limit to the server.
- The Doc access table names Company, Company Role and Site Management. On mobile the Site Supervisor also sees the list, read-only.

### Size

10 Dart files, 1,489 lines. Complexity M: simple list and form, but the rich text editor and HTML round trip need care on each platform.

### Depends on

`CommonQuillEditor`, `QuillReadMoreViewer`, site list, `PermissionGuard`, `CommonFilterBottomSheet`, main navigation bloc.

---

## 9. Employee availability

Folder: `presentation/ui/employee_availability`

### Purpose

A read-only planning view for the company: which employees and site supervisors are free now or will be free within 7 days, and which sites have no employee scheduled today or no site supervisor assigned.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | View | none |
| Company staff role | View | Menu item, home overview widget and screen need `employee_availability_list`. The "Scheduling" menu group shows with `scheduling_list` or `employee_availability_list` |
| Site Supervisor, Guard | No access | |

Server gates: GET `/scheduling/employee-availability` allows COMPANY and COMPANY_ROLE with `scheduling_list` (`routes/scheduling/schedulingRoutes.ts`). The two dashboard endpoints allow COMPANY, COMPANY_ROLE and SITE_MANAGEMENT with no permission check (`routes/dashboard/dashboardRouter.ts`). So a staff role needs `employee_availability_list` on the client and `scheduling_list` on the server. This matches the Doc, which asks for both.

### Entry points

- Profile menu, "Scheduling" group, "Availability": `/home/profile/employee-availability`.
- Home overview widget for the company (`presentation/ui/home/security/widgets/employee_availability_overview_widget.dart`), "view more": `/home/employee-availability`, with `?workforce=siteSupervisor` for the supervisor section.
- The query parameter `workforce` selects the first tab: `siteSupervisor` tab 2, `sitesWithoutGuard` tab 3, `sitesWithoutSupervisor` tab 4.

### Screens

| File | Kind | What it shows and offers |
| --- | --- | --- |
| `employee_availability_view.dart` | screen, sheet | Four tabs: Employees, Site Supervisors, Sites without employee, Sites without supervisor. People tabs: search, availability filter sheet, cards (initial, name, badge "Free" or days left, tooltip for free days before the next schedule, site, schedule from and to) |
| `sites_without_guard_list.dart` | tab body | Search and a list of site names. Used for both site tabs |

Count: 1 screen with 4 tabs, 1 sheet.

### State and logic

`EmployeeAvailabilityBloc` in `logic/employee_availability_bloc.dart`: `FetchEmployeeAvailability` (with load more), `SearchEmployeeAvailability`, `FilterEmployeeAvailability`, `ChangePageLimit`, `ChangeEmployeeAvailabilityWorkforce`. The bloc is a `HydratedBloc`: the unfiltered list is saved on the device and shown immediately on the next open. The site lists keep their state inside the widget (`sites_without_guard_list.dart`).

### API

Through `CompanyRepository`.

| ApiClient method | HTTP | Path | Notes |
| --- | --- | --- | --- |
| `getEmployeeAvailability` | GET | `/scheduling/employee-availability` | Query: `page`, `limit`, `search`, `daysLeft` (`free` or `1` to `7`), `exactMatch=true`, `assigneeUserType` |
| `getSitesWithoutAssignedGuard` | GET | `/dashboard/sites-without-assigned-guard` | Query: `page`, `limit`, `search` |
| `getUnassignedSiteManagements` | GET | `/dashboard/unassigned-site-managements` | Returns the full list; the client filters by search text |

### Realtime

None.

### Device capabilities used

Local persistence of the last list (cache).

### Rules worth knowing

- Row fields: `guardName`, `siteName`, `scheduleFrom`, `scheduleTo`, `daysLeft`, `status` (the client only tests for `free`), `gapFreeDays`.
- Badge text: "Free", or 1 to 7 days, or "Ends today" when `daysLeft` is 0 or missing.
- Filter options: All, Free, 1 to 7 days. The request uses `exactMatch=true`.
- The cache is cleared when a search or filter is active, so only the unfiltered first view is restored.
- Categories and counting rules (week-offs and approved full-day leave are not working days) are computed by the server. See Doc, Scheduling section 7.
- The first-letter fallback "G" is hardcoded.

Differences from the Doc (Scheduling, section 7):

- The Doc says tapping a name opens the profile and tapping a site opens the site. The mobile rows are not tappable.
- The Doc lists the row field "time remaining" and four categories (ending soon, gap, upcoming, free). The mobile card shows one badge ("Free" or a day count) and a tooltip for the gap; it does not name the category.

### Size

5 Dart files, 1,079 lines. Complexity M: one screen, but four tabs, three endpoints with different paging, and a persisted cache.

### Depends on

`CompanyRepository`, `FillTabBar`, `SearchTextField`, `CommonFilterBottomSheet`, `CustomDropDown`, `LoadMoreListener`, home overview cubit (`EmployeeAvailabilityOverviewCubit`, home inventory).

---

## Notes for planning across these features

- One data model serves two features. `AttendanceApprovalModel` carries both attendance approvals and manual entry requests. The status and action numbers mean different things in each (sections 2 and 3). Two separate native models are safer.
- Shared pieces to build once: the revoke dialog (penalties feature), the existing-actions accordion, the action history tab, the two-button Reject / Approve bar, the workforce tab bar with badges, the filter bottom sheet with a date range, the person picker screen, the document viewer, the file download helper (export and payslip PDF).
- Build order that follows the dependencies: attendance approval, then manual entry, then the payroll Penalty list (it embeds both). Leave before payroll Leave summary. Instruction before Shift details (same rich text renderer). Shifting has no dependency on the others.
- Three places must agree on the HTML format of instructions: Flutter today, the web panel, and both native apps.
- Dead or stub code that should not be rebuilt without a decision: `company_payroll/release_salary/create_pay_slip` (686 lines), `payslips/payroll_history` (225 lines), the commented-out "add payroll" button, the unused ApiClient methods `releasePayroll` and `downloadPayrollSlip`.

## Summary table

| # | Feature | Folder (under `presentation/ui/`) | Accounts | Staff role permissions (client) | Live screens | Sheets and dialogs | API endpoints | Dart files | Lines | Complexity |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Leave | `profile/options/leave` | Company owner, staff role, Site Supervisor, Guard | `leave_list`, `leave_view`, `leave_add`, `leave_update`, `leave_status_update` | 6 | 7 | 17 | 27 | 8,482 | XL |
| 2 | Attendance approval | `profile/options/attendance_approval` | Company owner, staff role, Site Supervisor | `attendance_approval_list`, `attendance_approval_add`, `penalty_review` | 2 | 3 (+1 shared) | 6 | 17 | 4,236 | L |
| 3 | Manual entry | `profile/options/manual_entry` | Company owner, staff role, Site Supervisor | `manual_entry_list`, `manual_entry_add`, `penalty_review` | 2 | 4 | 6 | 14 | 3,379 | L |
| 4 | Company payroll | `profile/options/company_payroll` | Company owner, staff role | `payroll_setting_list`, `payroll_setting_update`, `payroll_setting_history_list`, `payroll_summary`, `payroll_release` (server also `payroll_setting_add`) | 10 (+1 dead) | 11 | 25 (+1 dead) | 49 | 10,878 | XL |
| 5 | Payslips | `profile/options/payslips` | Guard, Site Supervisor | none | 2 (+1 stub) | 1 | 2 | 12 | 1,113 | S |
| 6 | Shifting | `profile/options/shifting_list` | Company owner, staff role, Site Supervisor (view) | `shifting_list`, `shifting_add`, `shifting_update`, `shifting_delete` | 2 | 3 | 6 | 10 | 1,777 | M |
| 7 | Shift (my schedule) | `profile/options/shift` | Guard, Site Supervisor | none | 2 | 1 | 1 | 6 | 885 | S |
| 8 | Instruction | `profile/options/instruction` | Company owner, staff role, Site Supervisor (view) | `instruction_list`, `instruction_add`, `instruction_update`, `instruction_delete` | 2 | 2 | 5 | 10 | 1,489 | M |
| 9 | Employee availability | `employee_availability` | Company owner, staff role | `employee_availability_list` (server: `scheduling_list`) | 1 (4 tabs) | 1 | 3 | 5 | 1,079 | M |
| | Total | | | | 29 live | 33 | 71 (not de-duplicated across features) | 150 | 33,318 | |

File and line counts were measured with `find ... -name '*.dart'` and `wc -l` on each folder. They exclude the shared models, repositories and components that these features use.

## Open questions

1. Leave list permission on the server. GET `/leave/leave-list` and GET `/leave/export` require a staff role to hold both `leave_list` and `payroll_release`. A role with only `leave_list` sees the Leave menu in the app but the list call is refused (HTTP 406). Is "both" intended, or should either one be enough?
2. Site supervisor editing own leave. The app shows the edit icon while the company step is pending and the leave has not started. The server path for own leave requires the site step and the company step to be pending, and a supervisor's own leave is created with the site step already approved. From the code the server refuses this edit (`leave.Cannot_edit_leave_both_must_pending`). UNVERIFIED at runtime. Which side is right?
3. Escalated site step. The server uses 4 for "escalated" on the site step; the Flutter app shows it as "Canceled". Should the native apps show "Escalated"? The leave export also sends the overall status as step filters (4 is read as escalated, cancelled is 99 on the server). Should export filter by overall status only?
4. Payslip download for site supervisors. GET `/payroll/download-salary-slip` allows COMPANY, COMPANY_ROLE and GUARD. A site supervisor can open the payslip screen and tap download, and the server refuses (HTTP 406). Should supervisors be allowed? Also, the endpoint takes `guardId` from the query and does not compare it with the caller when the caller is a guard.
5. Unreleased salary visible to employees. GET `/payroll` returns the caller's salary record for the month whatever its status, and the employee month list includes the current month. Should the payslip be hidden until the salary is released?
6. Company payslip viewer in January. The default month is "current month minus 1", which gives month 0 in January and no selected month. What should the default be in January (December of the previous year)?
7. Custom shifts. A shift named "Custom <times>" comes from the Change period flow. The mobile edit form offers only Morning, Afternoon and Evening, and Update stays disabled until one is chosen, so an edit from mobile tries to rename the shift. The Doc says a Custom shift must keep its name. Whether the server accepts the rename was not traced. Should the native form show a Custom shift with a read-only name and editable times?
8. Bank account number limits. Single edit: client 16 or more digits, server 9 to 18. Bulk edit: 16 to 30 on both sides, but the client field also accepts letters and spaces while the server wants digits only, and the holder-name field accepts Latin letters only while the server accepts any script. Which limits are correct? (A Kuwait IBAN has 30 characters and contains letters.)
9. Manual entry action types 4 (delete attendance) and 5 (edit attendance). For type 5 the approve dialog shows the three day actions with none selected and would send 5, which the server validator refuses. Can a site supervisor file type 4 or 5 requests today? UNVERIFIED.
10. Manual entry cancel. The Flutter app marks a cancelled row as status 5 ("Replaced") until the list reloads; the server value is 4. The native apps will use 4 unless told otherwise.
11. Manage payslips dashboard. Month checks compare month numbers without the year, and the tile-disable logic tests for statuses the server never returns. Which controls must be disabled for the current month and for future months? The server itself only refuses release and email for the current and future months.
12. Revoke reason language. The reason must contain a Latin letter on client and server. Should a reason written only in Arabic, Hindi or Urdu be accepted?
13. Leave edit permission. The edit form is guarded by `leave_add` on the client, while the server asks for `leave_update`. Should the native apps guard edit with `leave_update`?
14. Shifting status toggle. The client shows the activate / deactivate toggle to every staff role user; the server needs `shifting_update`. Should the toggle be hidden without that permission?
15. `isPermission=true`. The client adds this flag to the shifting, instruction, site, guard and several leave look-up lists, which switches off the server permission check for staff roles. Should the native apps keep sending it everywhere the Flutter app does?
16. Dead and stub screens. Confirm that these are out of scope: single-person "create pay slip" release, employee "payroll history", and the "add payroll" button.
17. Amount precision. Wages are sent as integers, payslips show two decimals, KWD has three decimal places, and the server accepts any number of 0 or more. Should wages allow decimals, and how many?
18. Hardcoded English strings listed in sections 1 to 4 and 9 need translations in Arabic, Hindi and Urdu. Who supplies them?
19. Payroll history icon on guard details. It is shown to every viewer. For a site supervisor the server returns the supervisor's own salary history instead of the guard's. Should the icon be limited to Company and staff roles with `payroll_setting_history_list`?
