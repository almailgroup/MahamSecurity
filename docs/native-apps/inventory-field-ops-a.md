# Inventory: Field operations A

Tasks, assignee task updates, penalties, selfie requests, peer verification, SOS.

This file maps six feature folders of the Flutter app (`mobile/lib/src/presentation/ui/`) so they can be rebuilt as native apps (SwiftUI on iOS 17+, Kotlin + Jetpack Compose on Android). It says what exists, how big it is, what it depends on and what is unusual. It does not transcribe UI code.

| # | Feature | Folder |
|---|---|---|
| 1 | Task management (creator and reviewer side) | `profile/options/task` |
| 2 | My tasks (assignee side) | `tasks_logs` |
| 3 | Penalties, penalty options, task penalties | `profile/options/penalties` |
| 4 | Selfie requests (missed selfie actions) | `profile/options/missed_selfie_actions` |
| 5 | Peer verification | `profile/options/peer_verification` |
| 6 | SOS | `sos` |

Sources read: the Flutter code (source of truth for app behaviour), `backend/src` (source of truth for server rules), and the owner's product documentation (reference only; disagreements are listed per feature). Where something could not be confirmed it is marked UNVERIFIED.

---

## 0. Facts that apply to every feature in this file

### 0.1 Account types

`UserType` in `mobile/lib/src/utils/enum.dart` (same raw values as `backend/src/utils/enum.ts`):

| Dart case | Raw value | Product name | Can sign in to the mobile app |
|---|---|---|---|
| `admin` | 1 | Admin | No |
| `subAdmin` | 2 | Sub Admin | No |
| `company` | 3 | Security Company (owner) | Yes |
| `companyRole` | 4 | Company staff role | Yes |
| `guard` | 5 | Guard (employee) | Yes |
| `siteManagement` | 6 | Site Management | No |
| `siteSupervisor` | 8 | Site Supervisor | Yes |

`UserType.allowsMobileAppLogin` allows only 3, 4, 5 and 8. The code in this area still has branches for `subAdmin` and `siteManagement` (copied from the web rules). They cannot be reached on mobile.

Naming trap in the Flutter code: a local variable called `isSupervisor` means `companyRole` (company staff). `isSites` or `isSiteRole` means `siteSupervisor`.

### 0.2 Permission checks

- Only `companyRole` users are checked against permission names. The list of names the user holds is `UserProfileBloc.state.rolePermissionList` (strings from `RolePermissionEnum.key`). Every other account type passes or fails by type alone.
- `PermissionGuard` (`mobile/lib/src/presentation/components/permission_guard.dart`) and inline checks show `AccessDeniedView` when a staff user lacks the permission.
- The backend repeats the checks with `checkUserPermissionMiddleware` (`backend/src/middlewares/userPermission.ts`): several names mean AND, unless the second argument is `true` (OR). A wrong account type gets HTTP 406 from `JwtAuth`.

### 0.3 Shared patterns the native apps need once

| Pattern | Where | Notes |
|---|---|---|
| Paged list | `mobile/lib/src/core/logic/pagination_list/pagination_list_bloc.dart` | Page size 10 (`AppConstants.pageSize`). Fetches page 1 on creation. Events `FetchPaginationList`, `RefreshPaginationList`, `LoadMorePaginationList`. End reached when a page has fewer than 10 rows. Pull to refresh and load on scroll end everywhere. |
| Search | each list bloc | 500 ms debounce, then reload page 1. |
| Filters | each list bloc | Filter values are mutable fields on the bloc, not part of the state. Filter UI is a bottom sheet built on `CommonFilterBottomSheet` with `CommonDateRangeRow`. Dates go to the API as `yyyy-MM-dd`. |
| Time zone | `CommonRepository.getCompanyTimeZone()` | API dates are UTC. All dates are shown in the company time zone, not the device time zone. |
| Export | `mobile/lib/src/data/services/export_service.dart`, `presentation/components/export_popup_menu_button.dart` | GET with the list filters plus `exportType` (1 = Excel `.xlsx`, 2 = PDF). Bytes are saved to `Download/Security-Saas` on Android or the app documents folder on iOS, a local notification is posted, and a snackbar offers "Open". The export button is hidden while the list is empty. |
| Upload | `AmazonRepository.uploadUserImagesToS3` in `mobile/lib/src/utils/aws_upload_file_helper.dart` | `POST /upload/get-upload-signed-url`, HTTP PUT of the bytes to the returned URL, then `POST /upload/generate-s3-thumbnail`. The feature API then receives `{path, name, size, type}` objects. |
| File URLs | `AppEnvironment.imageBaseUrl` | The API returns relative keys. The app prefixes the base URL. |
| Errors | `mobile/lib/src/app/bloc_observer.dart` | Repositories throw typed exceptions. The bloc observer shows one global error snackbar. Validation errors arrive as HTTP 422 `{error: {field: message}}`. |
| Navigation | `mobile/lib/src/app/routes/routes.dart` | go_router. The same child routes are registered up to three times: under `/home`, `/home/profile` and `/home/notification-screen`. Screens push `'${context.currentPath}/child'`. Several sub-screens in this area are pushed with `Navigator.push(MaterialPageRoute)` and have no route name. |
| Badge counts | `DashboardSummaryBloc` | Refreshed by `FetchDashboardSummary`, by `EventDispatcher` `RefreshDashboardSummaryEvent`, and when a notification arrives whose type is listed in `notificationRefreshesPendingCounts` (`enum.dart`). |
| Realtime | FCM push plus socket events `notification` and `notificationCount` | None of the six folders listens to a socket directly. They react to push notification taps (`mobile/lib/src/core/helper/notification_helper.dart`) and in-app notification list taps (`presentation/ui/notifications/notifications_screen.dart`). |

---

## 1. Task management (creator and reviewer side)

Folder: `mobile/lib/src/presentation/ui/profile/options/task`

### Purpose

Company users and site supervisors create a task (daily, weekly or one-time) for one guard or one site supervisor, tied to one of the assignee's schedules. The server creates one "task day" record per working day. This feature lists tasks, shows every day of a task with its status history and attempts, and offers the reviewer actions: approve a completed day, reschedule, cancel a skipped day, delete, add a follow-up task, apply an incomplete-day penalty, export.

### Who uses it

| Account | Access | Exact gate |
|---|---|---|
| Company owner (3) | Everything | none |
| Company staff role (4) | By permission | Menu item and list: `task_main_list`. Add button: `task_main_add` and `task_main_list`. Add form guard: `task_main_add`. Edit button and edit form guard: `task_main_update`. Delete task: `task_main_delete`. Info icon that opens the task days: `task_scheduled_list`. Delete one day: `task_scheduled_delete`. "Task Penalties" sub-item: `penalty_list`. |
| Site Supervisor (8) | Yes | By type. Sees two tabs (own task days, and tasks for guards at assigned sites). Can only assign to guards. |
| Guard (5) | No | Not in the guard profile menu. The backend also refuses `GET /task/get-task` for guards. |

Where the gates live: `profile_view.dart` (menu list per account type and `permissionToDrawerMap`), `home/security/home_view.dart` (dashboard cards), `task_list_view.dart`, `task_list_tab_body.dart`, `widgets/widgets.dart`, `add_task/add_task_view.dart` (`PermissionGuard`), `task_details/widgets/widgets.dart`.

### Entry points

- Profile menu, expandable item "Task", sub-item "Task List": `/home/profile/task-list`. Present in the company list and the site supervisor list.
- Home dashboard card "Task": `/home/task-list` (company, staff with `task_main_list`, site supervisor).
- Site detail screen, module "Task": `<base>/task-list` with `extra: SiteData`. Only the `/home/task-list` route reads the extra and passes `initialSite` (list pre-filtered to that site, site filter hidden).
- Notification tap, types 2, 3, 26, 45, 46, for non-guards: `/home/notification-screen/task-list/task-details` with `TaskDetailsArgs(id)`, or `/home/notification-screen/task-list` when no task id is present. In the in-app notification list a site supervisor is sent here only for a guard's status update (type 3 from a guard); otherwise to the assignee list (feature 2).
- Task Penalties list row tap (feature 3): `<parent>/task-list/task-details`.
- Routes (under `/home`, `/home/profile`, `/home/notification-screen`): `task-list`, `task-list/task-details`, `task-list/add-task`, `task-list/add-task/document-view`, `task-list/add-task/common-list`.

### Screens

| File (lines) | Kind | Shows and offers |
|---|---|---|
| `task_list_view.dart` (283) | Screen `TaskListScreen` | Title "Task List", export menu (Excel, PDF). Company and staff: segmented tabs "Employees" and "Site Supervisors" that switch the `userType` filter between 5 and 8. Site supervisor: tab bar "Site" (own task days, badge `pendingSiteTasks`) and "Employee" (tasks for guards, badge `pendingEmployeeTasks`). Add button (hidden on the site supervisor's "Site" tab). Export is hidden on the "Site" tab. |
| `task_list_tab_body.dart` (266) | Tab body `TaskListTabBody<T>` | Search field with filter button, paged list of task cards, Edit and Delete per card, empty state, shimmer. |
| `task_list_site_tab_body.dart` (351) | Tab body plus private sheet `_SiteFilterBottomSheet` | The site supervisor's own task days. Reuses `TasksBloc`, `TaskLogsItemView` and `/employee-task-details` from feature 2. Filter sheet: task type, status, approval status (All, Pending), date range. |
| `widgets/widgets.dart` (488) | `TaskListItemView`, shimmer, `SliverTaskList`, dialog `onDeleteTask` | Card: title, assignee, badges (type, priority, active or inactive), start and end date, schedule label, "deleted schedule" and "inactive employee" badges, document thumbnails (4 per row), info icon with a red pending-approval count (creator only, "99+" cap), Delete and Edit buttons. Delete confirmation dialog. |
| `widgets/filter_task_dialog.dart` (369) | Sheet `FilterTaskDialog` | Task type, site (company and staff only), employee (hidden on the Site Supervisors tab), status (All, Active, Inactive), approval status (All, Pending), date range. Picking a site narrows the employee list; picking an employee sets the site. A "user role" filter exists in code but its condition is never true on mobile. |
| `add_task/add_task_view.dart` (128), `add_task/widgets/widgets.dart` (732) | Screen `AddTaskView`, form `AddTaskForm` | Add, edit, or "extra task" form. Fields in order: task type, title, assignee type (always locked or hidden), assignee (opens the shared picker screen `common-list`), schedule (add mode only), start date, end date (daily and weekly), repeat-on weekdays with "select all" (weekly), priority, description, documents. Bottom button "Create" or "Update". |
| `task_details/task_details_view.dart` (380) | Screen `TaskDetailsView` | Title "Task Details". Paged list of the task's day records. Filter icon, export menu. Computes which actions each day offers. |
| `task_details/widgets/widgets.dart` (1,406) | `TaskDetailsItemView`, `AttemptHistorySelector`, `RescheduledReasonCard`, `StatusHistoryTimeline`, `TaskBadgeTile`, `ScheduleTimeColumn`, shimmer, dialogs `onDeleteScheduleTask` and `onCancelSkippedTaskDay` | Day card: header, dates, description, status tile and approval tile, penalty tile, attempt chips ("Attempt 1", "Attempt 2"), reschedule reason card, status timeline with note, time and photo thumbnails per step, action row (Reschedule, Cancel day, Apply penalty, Add task, Approve), Delete. Two confirmation dialogs. |
| `task_details/widgets/task_approve_reject_dialog.dart` (407) | Two dialogs | Approve confirmation (a reject variant exists in the same widget but nothing opens it). Reschedule dialog: reason and date. |
| `task_details/widgets/task_details_filter_dialog.dart` (119) | Sheet | Status (All, Pending, In-progress, Complete, Cancel, Rescheduled, Incomplete), approval (All, Pending, Approved), date range. |
| `task_skip_reason.dart` (285) | Logic only | Skip reasons, the "incomplete" overlay, who may reschedule or cancel, status and approval label resolvers. Also used by feature 2. |

Count: 3 screens, 3 sheets, 5 dialogs.

### State and logic

- `logic/task_list_bloc.dart`: `TaskListBloc` (base) and `EmployeeTaskListBloc`. Events (`logic/task_list_event.dart`): `GetGuardList`, `SearchTaskList`, `DebouncedSearchTaskList`, `OnApplyFilterEvent`, `ClearTaskFilters`, `DeleteTaskList`, `ExportTaskListEvent`. Method `applyWorkforceType(userType)`. `ActiveDeActiveTaskList` is declared but has no handler and no caller.
- `add_task/logic/add_task_cubit.dart`: `AddTaskCubit` with `AddTaskState` (Formz). Methods: `initializeEditMode`, `getGuardList`, `getSiteSupervisorList`, `getActiveSchedules`, `setData`, `onAssigneeTypeChanged`, `onAssigneeChanged`, `onScheduleSelected`, `onTaskTypeChanged`, `onPriorityChanged`, `onTitleChanged`, `onFromDateChanged`, `onToDateChanged`, `onDescriptionChanged`, `toggleDayOfWeek`, `toggleSelectAllDays`, `addToFiles`, `removeFile`, `uploadLeaveDocuments`, `addTask`, `updateTask`.
- `task_details/logic/task_details_bloc.dart`: `TaskDetailsBloc` (paged list plus `HydratedMixin`, storage id = task id, so the last loaded days are cached on disk and shown at once). Events (`task_details_event.dart`): `DeleteScheduleTaskDetails`, `ApproveRejectTaskEvent`, `RescheduleTaskEvent`, `CancelSkippedTaskEvent`, `ApplyTaskPenaltyEvent`, `ExportTaskDetailsEvent`, `SelectAttemptIndexEvent`, `ClearAttemptSelectionsEvent`, `OnApplyTaskDetailsFilterEvent`, `ClearTaskDetailsFilters`, `SearchTaskDetails` (never dispatched).
- Models: `data/services/network/response/task_response_data.dart` (`TaskResponseData`, `TaskScheduleObj`, `TaskCreatedBy`), `schedule_task_response.dart` (`ScheduleTaskResponse`: the task day), `task_attempt_model.dart` (`TaskAttemptModel`, `TaskStatusHistoryModel`), `task_note_model.dart`, `schedule_response.dart` (`ActiveScheduleResponse`). Requests: `request/task_request.dart`, `request/schedule_task_request.dart`.

### API

All through `TaskRepository` (`mobile/lib/src/data/repository/task_repository.dart`) unless noted.

| ApiClient method | HTTP | Path | Notes |
|---|---|---|---|
| `getTaskList` | GET | `/task/get-task` | Query: `page`, `limit`, `search`, `guardId`, `siteId`, `startDate`, `endDate`, `type`, `userType`, `isActive`, `pendingApproval`. |
| `getScheduledTaskList` | GET | `/task/get-scheduled-task` | Site supervisor "Site" tab. Query: `page`, `limit`, `search`, `type`, `status`, `isApproved`, `startDate`, `endDate`. |
| `getTaskDetailsList` | GET | `/task/get-task-details` | Query: `taskId`, `page`, `limit`, `status`, `isApproved`, `startDate`, `endDate`. |
| `addUpdateTask` | POST | `/task/task-add-update` | Create (no `taskId`) and update (`taskId`). Body keys: `taskId`, `title`, `guardId`, `siteSupervisorId`, `scheduleId`, `description`, `startDate`, `endDate`, `type`, `userType`, `priority`, `daysOfWeek`, `taskDocument`, `removeTaskDocument`. |
| `deleteTask` | DELETE | `/task/delete-task?_id=<taskId>` | |
| `deleteScheduleTask` | DELETE | `/task/delete-scheduled-task?_id=<taskDayId>` | |
| `approveScheduledTask` | PUT | `/task/approve-scheduled-task` | Approve: `{scheduledTaskId, isApproved: 1}`. |
| `rescheduleScheduledTask` | PUT | `/task/approve-scheduled-task` | `{scheduledTaskId, isApproved: 0, rescheduleReason, rescheduleDate}`. |
| `cancelSkippedScheduledTask` | PUT | `/task/approve-scheduled-task` | `{scheduledTaskId, cancelSkipped: true}`. |
| `getActiveSchedules` | GET | `/task/active-schedules?guardId=<id>` | The id may be a guard or a site supervisor. Returns `{scheduleId, label, fromDate, toDate, shift}`. |
| `createPenalty` | POST | `/penalties` | Via `TaskRepository.applyTaskPenalty`. Body carries `scheduledTaskId`; the server stores the amount on the task day, not in the penalties list. |
| (ExportService) | GET | `/task/export-task-summary` | List filters plus `exportType`. The site filter is sent as `siteManagementId`. |
| (ExportService) | GET | `/task/export-scheduled-task-detail` | `taskId`, `exportType` only. Screen filters are not sent. |
| `getGuardsList` | GET | `/gaurd/guard-list?isPermission=true` | `GuardRepository.getGuardList(page: 0)`: full list for pickers and filter. |
| `getSiteSupervisorList` | GET | `/site-supervisor/list` | `SiteSupervisorRepository.fetchList(page: 0, isActive: 1)`. |
| `getSitesList` | GET | `/site/site-list?isPermission=true` | `CompanyRepository.getSiteList(limit: 0, page: 0)` for the site filter. |
| `getUploadSignedUrl`, `generateS3Thumbnail` | POST | `/upload/get-upload-signed-url`, `/upload/generate-s3-thumbnail` | `AmazonRepository.uploadUserImagesToS3(folderType: 'document')`. |

Backend endpoint with no mobile caller: `PUT /task/update-task-status` (turn a task off).

### Realtime

- Push notification types: `taskSchedule` 2, `taskStatusUpdate` 3, `taskReminder` 26, `taskApproved` 45, `taskRescheduled` 46. Types 2, 3, 45 and 46 also refresh the badge counts.
- After an approve succeeds the bloc dispatches `RefreshDashboardSummaryEvent`.
- No socket listener.

### Device capabilities used

- Camera and file picker for task documents (`onPickDocuments`: choose camera or files; `pdf`, `jpeg`, `jpg`, `png`, `webp`; 30 MB per file).
- Viewers: image viewer, video player and PDF viewer through `onTapFile` (`ImageShow`, `ImageVideoCarouselView`, `PdfView`); `DocumentView` (PDF, SVG, zoomable image) for files picked in the form.
- Export download and open file.
- Date picker.
- GPS and reverse geocoding only through the add-penalty sheet when a non-owner applies a task penalty.

### Rules worth knowing

Enum raw values (all in `mobile/lib/src/utils/enum.dart` except the first):

| Enum | Values |
|---|---|
| `TaskSkipReason` (`task_skip_reason.dart`) | `leave` 1, `holiday` 2, `weekOff` 3 |
| `TaskType` | `all` null, `daily` 1, `weekly` 2, `oneTime` 3 |
| `TasksStatus` (status of a task day and of an attempt) | `all` null, `pending` 1, `inProgress` 2, `completed` 3, `cancel` 4, `rescheduled` 5 |
| `TaskApprovalStatus` | `pending` 0, `approved` 1, `rejected` 2 (the backend only knows 0 and 1) |
| `TaskPriority` | `low` 1, `medium` 2, `high` 3, `urgent` 4 |
| `TaskAssigneeType` | `employee` (sends `userType` 5), `site` (sends `userType` 8) |
| `ActiveStatus` (task on or off) | `all` null, `active` 1, `inactive` 2 |
| `IncompleteTaskPenaltyDecision` | `applied` 1, `waived` 2. Revoked is 3 on the backend; the app compares with the literal 3. |
| `daysOfWeek` | integers 0 (Sunday) to 6 (Saturday) |

Task list:

- Company and staff default to the Employees tab (`userType` 5). The site supervisor's "Employee" tab also sends `userType` 5.
- Search text is lower-cased before it is sent.
- Edit is shown when all are true: not (one-time task with a started day), the user is the creator or the task has no creator, staff holds `task_main_update`, end date is today or later in the company time zone, the assignee is active, and `isActive` is null or 1.
- Delete is shown when: no day has started (`hasStartedScheduledTasks` false), the user is the creator, staff holds `task_main_delete`.
- The "Status" filter sends `isActive`, but `getTask` on the backend reads `status`. The filter has no effect on the list or the export.
- The approval filter only offers "Pending" and sends `pendingApproval=0` (tasks with a completed day waiting for approval).
- The first selectable filter date is the signed-in user's account creation date.
- The card reads `isActive` to decide if a task is active; the backend returns the on/off state as `status`. An inactive task therefore still shows Edit, and the server answers `task.inactive_task_cannot_be_updated`.

Add form (client validation):

- Task type required. Title required, 5 to 500 characters, at least one letter. Description required, 10 to 500 characters, at least one letter. Assignee required. Schedule required (auto-selected when the assignee has exactly one). Start date required, not before today in the company time zone. End date required for daily and weekly, not before the start date. Weekly needs at least one weekday. Priority required. Documents optional, at most 5.
- The assignee type is taken from the tab the user came from and cannot be changed in the form. For a site supervisor the field is hidden and fixed to Employee.
- The form matches pickers by display label (localized strings such as the task type name, or "Name (email)" for a guard) and maps the label back to an id (`utils/guard_selection.dart`). Native apps should bind ids.

Server validation (`backend/src/utils/validations/task/taskValidator.ts`, `taskController.createAndUpdateTask`):

- Title 5 to 100. Description 10 to 1000. `userType` must be 5 or 8 and defaults to 5. Priority defaults to 2.
- Daily and weekly need an end date strictly after the start date (the mobile date picker allows the same day). Daily and weekly need `scheduleId`. Weekly needs `daysOfWeek`.
- One-time: end date is set to the start date; if no schedule is sent the server picks the schedule that covers the day.
- The assignee must be active and in the company. A site supervisor or site management user cannot assign to their own account type (`task.site_cannot_create_task_for_itself`).
- Dates must lie inside one active schedule (`task.No_active_schedule`, `task.Task_dates_must_be_within_schedule`, `task.Task_cannot_span_multiple_schedules`). Start and end cannot be in the past.
- If the range includes today and today's shift plus the auto-checkout grace has ended: `task.guard_shift_has_ended`.
- Leave, holiday or week-off on the dates: `task.guard_unavailable_on_task_date`.
- Staff permissions are checked inside the handler: `task_main_list` plus `task_main_add` or `task_main_update`.
- Edit: creator only; inactive task cannot be edited; type, assignee type and assignee are immutable (`task.cannot_modify_immutable_fields`); a one-time task with a day in progress, completed or rescheduled cannot be edited; the start date cannot change once a day exists; a shorter end date soft-deletes later days.

Edit mode, as coded on mobile (read from code, not run):

- Task type, assignee type and assignee are read-only. The schedule field is not shown.
- `updateTask` sends only `taskId`, `title`, `guardId`, `type`, `startDate`, `endDate`, `description`, `taskDocument`, `removeTaskDocument`. It does not send `userType`, `siteSupervisorId`, `scheduleId`, `daysOfWeek` or `priority`.
- Consequences against the current backend: a daily or weekly task fails validation (`scheduleId` required); a weekly task also fails `task.days_of_week_required`, and its weekday boxes start empty because `TaskResponseData` has no `daysOfWeek`; a site supervisor task fails because the missing `userType` defaults to guard; a priority change alone is not detected and produces a success message without an API call. Only one-time guard tasks look editable. The web form sends all of these fields (`portal/src/modals/TaskModal.tsx`).
- If nothing changed the form shows success without calling the API.
- A start date that is already in the past cannot be reopened (message `dateNotChangeText`).

"Add task" on a day (called extra task): opens the add form with the assignee type and assignee locked and all other fields empty, priority Medium, and creates a new task. For a site supervisor task no schedules are loaded in this mode, so the form can never become valid (read from code).

Task day status as displayed (`resolveScheduledTaskStatus`), first match wins:

1. "Incomplete" (red) when the viewer is company, staff, sub admin or site management, the selected attempt is the latest, there is no skip reason, the status is pending, in progress or rescheduled, and `deadlineAt` has passed. A site supervisor and a guard never see "Incomplete".
2. If the day status is rescheduled and the latest attempt is pending, show "Rescheduled".
3. Pending with a skip reason: "On leave", "Holiday" or "Week off".
4. Pending with `halfDayLeave`: half-day leave label.
5. Otherwise the plain status. A caption "Rescheduled from <date>" is added when `rescheduledFromDate` is set.

Approval tile (`resolveAttemptApprovalStatus`): an earlier attempt with a reschedule reason shows "Rescheduled"; the latest attempt shows the day's approval (pending or approved, with "Approved on <time>"); other attempts show pending.

Timeline: built from `attempts[n].statusHistory[]` (`status`, `note`, `documents[]`, `changedAt`). When a day has no attempts the widget falls back to the older `notes[]` and `scheduledTaskDocuments` fields.

Actions per task day (mobile conditions from `task_details_view.dart` and `task_details/widgets/widgets.dart`; server conditions from `taskController.approveScheduledTask`). All actions need the latest attempt to be selected.

| Action | Mobile shows it when | Server allows |
|---|---|---|
| Approve | Latest attempt is completed, approval is pending, and the viewer created the task (company, staff or site supervisor). | Creator only, completed, approval pending. There is no reject. |
| Reschedule | (a) Same as Approve, or (b) the day is "Incomplete" for the viewer (company and staff), or (c) the day is skipped (leave, holiday, week off) and still pending or rescheduled, for company, staff and site supervisor. | (a) creator; (b) overdue open guard day: company, staff, site management, site supervisor; overdue open supervisor day: company, staff, site management; (c) skipped day: company, staff, site management, site supervisor. |
| Cancel day | Skipped day, pending or rescheduled. Company and site supervisor always; staff only when creator. | Same. Sets status 4 with note "Skipped day canceled". |
| Apply penalty | Guard task, no skip reason, incomplete or rescheduled, no decision yet (1, 2 or 3), not locked (`isIncompletePenaltyLocked`, `isSalaryReleasedForTaskMonth`, `hasTaskLinkedPenalty`), viewer is company or staff. | `POST /penalties` with `scheduledTaskId`; staff need `penalty_add`; overdue or rescheduled; salary for the month not released. |
| Add task | No skip reason, and (creator on a completed day waiting for approval, or company or staff on an incomplete day). | Normal create rules. |
| Delete day | Status pending, no skip reason, staff holds `task_scheduled_delete`, and not (site supervisor viewing a guard task they did not create). | Status must not be in progress, completed or rescheduled; not skipped. |

- A site supervisor who did not create a guard task sees it read-only.
- Reschedule dialog: reason required, 10 to 250 characters; date required, from device today up to `schedule.toDate`, else `task.endDate`, else today plus 365 days; sent as `yyyy-MM-dd`. Server: not in the past (company time zone), inside the linked schedule; starts a new attempt; the day is hidden from the assignee again until they check in on the new date.
- Approve dialog is a plain confirmation.
- Day filter: choosing "Incomplete" produces the string `'incomplete'`, which the screen casts to `int?`; the cast throws and no filter is applied. The backend does accept `status=incomplete`. Choosing "All" after another value does not clear it (the state `copyWith` keeps the old value); only "Clear" resets.
- The applied penalty amount is shown with a hard-coded "KWD" prefix.
- After a company user edits a task the list also refreshes `TasksBloc`, which calls the guard and site supervisor only endpoint `/task/get-scheduled-task` and gets HTTP 406. Harmless, but should not be ported.

Differences from the product documentation (Task management):

- The doc lets the creator turn a task off (active or inactive). Mobile has no such action.
- The doc lists priority, end date and weekdays as editable. Mobile edit does not send priority or weekdays (see above).
- The doc gives title up to 100 and description up to 1000 characters. Mobile allows 500 and 500.
- The doc says the incomplete-day decision applies to guard and site supervisor days. Mobile offers "Apply penalty" on guard tasks only, and has no "Waive" in the task screens.
- The doc lets a site supervisor move an overdue open guard day. Mobile never marks a day incomplete for a site supervisor, so the button does not appear.
- The doc lists a "Creator name" filter. Mobile has none.

### Size

20 Dart files, 6,777 lines. Complexity: XL. Three screens but eleven UI surfaces, many account-type branches, attempts and status overlays, a status timeline with two data shapes, and hooks into penalties and the assignee feature.

### Depends on

- Feature 2 (`TasksBloc`, `TaskLogsItemView`, `EmployeeTaskDetailsView`) and feature 3 (`widgets/add_penalty_sheet.dart`).
- Shared picker screen `presentation/ui/common/list/list_screen.dart` (`CommonListArgs`).
- `profile/widgets/profile_widgets.dart` (`BuildFileGrid`), `profile/options/edit_profile/widgets/widgets.dart` (`onPickDocuments`), `profile/widgets/document_view.dart`, `settings/option/contact_support/ticket_conversation/widgets/widgets.dart` (`onTapFile`), `profile/options/leave/widgets/widgets.dart` (`CommonTileButton`).
- Components: `CommonFilterBottomSheet`, `CommonDateRangeRow`, `CustomDropDown`, `SearchTextField`, `ExportPopupMenuButton`, `FillTabBar`, `TabBadgeText`, `PermissionGuard`, `AccessDeniedView`, `EmptyDataView`, shimmer widgets.
- `UserProfileBloc`, `DashboardSummaryBloc`, `CommonRepository` (time zone), `GuardRepository`, `SiteSupervisorRepository`, `CompanyRepository`, `AmazonRepository`, `ExportService`, `utils/guard_selection.dart`.

---

## 2. My tasks (assignee side)

Folder: `mobile/lib/src/presentation/ui/tasks_logs`

### Purpose

A guard or site supervisor sees the task days assigned to them, opens one, and moves it to In-progress or Complete with a note and photos. A task day only appears after the assignee has checked in on that day (the server sets `visibleToAssignee`).

### Who uses it

| Account | Access | Gate |
|---|---|---|
| Guard (5) | Yes | Bottom bar tab shown for guard and site supervisor only (`presentation/components/bottom_bar.dart`). No permission names. |
| Site Supervisor (8) | Yes | Same. Also reaches the detail screen from the "Site" tab of Task List (feature 1). |
| Company owner, company staff | No | The tab is not shown. The backend allows `GET /task/get-scheduled-task`, `GET /task/schedule-task-details` and `PUT /task/guard/update-task` for guard and site supervisor only. |

### Entry points

- Bottom navigation tab "Tasks/Logs" (`MainNavDestination.tasks`): `MainView` renders `TasksView(isShowLeading: false)`.
- `/home/notification-screen/assign-task-list` (`TasksView(isShowLeading: true)`): task notification taps for a guard, and for a site supervisor's own tasks.
- Top-level route `/employee-task-details` with `extra: EmployeeTaskDetailsArgs(data, onTaskUpdated, onRefreshList)`: pushed from the list and from the site supervisor's "Site" tab.
- The update form is pushed with `Navigator.push(MaterialPageRoute(AttachNotesDocumentsView))`. The routes `/home/notes-documents` and `/home/notification-screen/assign-task-list/notes-documents` are registered but nothing navigates to them.

### Screens

| File (lines) | Kind | Shows and offers |
|---|---|---|
| `tasks_logs_view.dart` (142) | Screen `TasksView` | Title "Tasks and Logs". Paged list of my task days. No search or filter on this screen. Tap opens the detail. |
| `tasks/employee_task_details_view.dart` (152) | Screen `EmployeeTaskDetailsView` | One task day: main card, description, attempt selector, reschedule reason, status timeline. Bottom button "Update Task" when allowed. |
| `notes_documents/attach_notes_document_view.dart` (137), `notes_documents/widgets/widgets.dart` (288) | Screen `AttachNotesDocumentsView`, form `AttachNotesDocumentsForm` | Title "Update Task". Status dropdown, notes, documents grid, "Submit". |
| `widgets/widgets.dart` (649) | `TaskLogsItemView`, `TaskLogsItemShimmer`, `SliverTaskList` | Card used in the list and (expanded) in the detail: title, assignee, type and priority badges, overlay badge (incomplete, leave, holiday, week off, half day), dates, status tile, approval tile, penalty tile ("Penalty applied (amount)" or "Penalty waived"). The card accepts `onApplyPenalty`, `onWaivePenalty` and `onAddExtraTask`, but no caller passes them. |
| `widgets/task_logs_item_view.dart` (330) | Dead file | Entirely commented out. |
| `logs/logic/logs_bloc.dart` (15), `logs/logic/logs_state.dart` (34) | Dead code | `LogsBloc` is not referenced anywhere. There is no "Logs" tab any more. |

Count: 3 screens, no sheets, no dialogs.

### State and logic

- `tasks/logic/tasks_bloc.dart`: `TasksBloc` (paged list). Events (`tasks_event.dart`): `SearchSiteTaskList`, `DebouncedSearchSiteTaskList`, `OnApplySiteFilterEvent`, `ClearSiteTaskFilters`, `UpdateTaskInList`, `ChangeStatusValue` (never dispatched; the code comment says so).
- `notes_documents/logic/attach_notes_document_cubit.dart`: `AttachNotesDocumentsCubit` with `AttachNotesDocumentsState` (Formz). Methods: `setData`, `onTaskStatusChanged`, `onNotesChanged`, `addToFiles`, `removeFile`, `uploadDocuments`, `attachNotesDocuments(taskId)`, `isGuardDataEdited`.
- `EmployeeTaskDetailsView` keeps its own state (current task day, selected attempt index).
- Models: `ScheduleTaskResponse`, `TaskAttemptModel`, request `request/schedule_task_update_request.dart`.

### API

| ApiClient method | HTTP | Path | Repository call |
|---|---|---|---|
| `getScheduledTaskList` | GET | `/task/get-scheduled-task` | `TaskRepository.getScheduledTaskList` |
| `updateScheduleTask` | PUT | `/task/guard/update-task` | `TaskRepository.attachNotesDocuments`. Body: `taskId` (the task day id), `type`, `status`, `note`, `scheduleDocument[]`, `scheduleremoveDocument[]`. |
| `getScheduleTaskDetails` | GET | `/task/schedule-task-details?scheduledTaskId=<id>` | `TaskRepository.getScheduledTaskById`, called after a successful update to refresh the day. |
| `getUploadSignedUrl`, `generateS3Thumbnail` | POST | `/upload/get-upload-signed-url`, `/upload/generate-s3-thumbnail` | `AmazonRepository.uploadUserImagesToS3(folderType: 'document')` |

### Realtime

Push types `taskSchedule` 2, `taskReminder` 26, `taskApproved` 45, `taskRescheduled` 46 open `/home/notification-screen/assign-task-list` for a guard. No socket listener.

### Device capabilities used

- File picker with a storage permission check. No camera option on this form.
- `DocumentView` to preview a picked file; image viewer, video player and PDF viewer for timeline thumbnails.

### Rules worth knowing

- "Update Task" is hidden when the day is completed or canceled, has a skip reason, its `deadlineAt` has passed, or the viewer is a site supervisor looking at a guard's task.
- Before the form opens, a guard or site supervisor must be checked in according to the local flag `LocalStorageService.isGuardCheckIn`; otherwise the message `toChangeTaskStatusPleaseEnsureYouHaveCheckedIn` is shown. The server enforces an open, non-auto-checked-out attendance for guards only (`task.guard_must_check_in`).
- Status choices: In-progress and Complete. Once complete the dropdown is locked. There is no way back to Pending.
- Update `type` sent to the API (`ScheduleTaskUpdateType`): `status` 1, `notesDocuments` 2, `both` 3. Status changed to Complete: 3. Status changed to In-progress: 1 when there is no note and no file, else 3. Status unchanged: 2, and `status` is not sent.
- Completing needs a note of 2 to 255 characters and at least one file picked in this session. The server also requires both (`task.note_and_document_required`) and refuses completion after the deadline (`task.cannot_complete_past_deadline`).
- A guard cannot add a note or file while the day is still pending without changing status (`task.cannot_update_while_pending`).
- Files: at most 6, 30 MB each. The first pick allows `jpeg`, `jpg`, `png`, `webp`; "add more" also allows `pdf`.
- The form always starts with an empty file grid, so photos uploaded earlier cannot be removed here and `scheduleremoveDocument` is never sent.
- After saving, the form returns the refreshed day and the list replaces the row in place (`UpdateTaskInList`).
- Only the task creator is notified, and only on completion.
- The search text typed on the site supervisor's "Site" tab is sent as `search`, but `getScheduledTask` on the backend does not read it.
- Deadline (server): guard, shift end plus auto-checkout grace; site supervisor, end of the company day.

Differences from the product documentation: the doc says existing photos can be removed while a day is in progress (not possible on mobile), and that a guard can open their own incomplete-task penalty records (mobile only shows the penalty tile on the day card; there is no list for guards).

### Size

13 Dart files, 2,251 lines, of which 379 lines are dead (`widgets/task_logs_item_view.dart`, `logs/logic/*`). Complexity: M. Three screens; the update-type and validation logic is the only real logic.

### Depends on

- Feature 1: `task_skip_reason.dart` and `task_details/widgets/widgets.dart` (`ScheduleTimeColumn`, `AttemptHistorySelector`, `RescheduledReasonCard`, `StatusHistoryTimeline`).
- `profile/widgets/profile_widgets.dart` (`BuildFileGrid`, `pickFiles`), `profile/options/edit_profile/widgets/widgets.dart` (`storagePermission`), `profile/widgets/document_view.dart`.
- `LocalStorageService` (check-in flag), `UserRepository`, `AmazonRepository`, `TaskRepository`.

---

## 3. Penalties, penalty options, task penalties

Folder: `mobile/lib/src/presentation/ui/profile/options/penalties`

### Purpose

A penalty is a money deduction raised against a guard or a site supervisor. The folder holds three related things:

1. Penalties: list, detail, add, and the company review actions approve, reject and revoke.
2. Penalty options: the company's catalog of penalty reasons, each with a title in four languages and an optional preset amount.
3. Task penalties: a list of incomplete-task decisions that are stored on task days (not in the penalties list), with revoke.

### Who uses it

| Part | Company owner (3) | Company staff role (4) | Site Supervisor (8) | Guard (5) |
|---|---|---|---|---|
| Penalties | Everything | Menu item and list: `penalty_list`. Open detail: `penalty_view`. Add: `penalty_add`. Approve, reject, revoke: `penalty_review`. Site filters: `site_list` or `site_supervisor_list`. | List for assigned sites, tabs Employees and Site Supervisors. Add on the Employees tab only. Open detail. Export. No review. | Own penalties only. Open detail. No add, no review, no export button. |
| Penalty options | Everything | List: `penalty_option_list`. Add: `penalty_option_add`. Edit and activate or deactivate: `penalty_option_update`. | No menu item; backend refuses. Can only pick an active option when adding a penalty. | No |
| Task penalties | List and revoke | List: `penalty_list`. Revoke: `penalty_review`. | List (own decisions and guards at assigned sites). No revoke. | No menu entry (the backend would allow the list). |

Gates are in `profile_view.dart`, `home/security/home_view.dart`, `company_attendance_hub_view.dart`, `penalty_list_view.dart`, `penalty_detail_view.dart`, `task_penalty_list_view.dart`, `penalty_options/*.dart` and `widgets/penalty_helpers.dart` (`canReviewPenalties`: company, or staff with `penalty_review`).

### Entry points

- Profile menu "Penalties" (guard, site supervisor, company lists): `/home/profile/attendance-hub`. This opens `CompanyAttendanceHubScreen`, which lives outside this folder at `profile/options/attendance/company/company_attendance_hub_view.dart` (265 lines) and embeds `PenaltyListScreen(embedded: true)`.
- Home dashboard card "Penalties" (company; staff with `penalty_list`): `/home/attendance-hub`.
- Route alias `company-penalties` (same screen) under `/home/profile` and `/home/notification-screen`; nothing navigates to it.
- Notification types 36, 43, 44, 60 for company, staff and site supervisor: `/home/notification-screen/attendance-hub`. For a guard the code goes to `/home/notification-screen/attendance-info`, which is not a registered route (only `/home/attendance-info` exists).
- Profile menu "Penalty Options" (company; staff with `penalty_option_list`): `/home/profile/penalty-options`, child `add`.
- Profile menu "Task", sub-item "Task Penalties" (company; staff with `penalty_list`; site supervisor): `/home/profile/task-penalties`. Site supervisor home card "Task Penalties": `/home/task-penalties`. Also `/home/notification-screen/task-penalties`.
- Payroll review (`profile/options/company_payroll/manage_payslips/options/payroll_penalty_list/payroll_penalty_list_view.dart`) embeds `PenaltyListScreen` twice and `TaskPenaltyListScreen` once, with `filtersLocked`, `source` and `statusesFilter` set on the blocs.
- The add-penalty sheet is also opened from Task Details (feature 1) to apply a task penalty.
- `showRevokePenaltyDialog` is reused by feature 4 and by attendance approval and manual entry screens.
- Penalty detail and the three picker screens are pushed with `Navigator.push`; they have no route names.

### Screens

| File (lines) | Kind | Shows and offers |
|---|---|---|
| `company_attendance_hub_view.dart` (265, outside the folder) | Host screen `CompanyAttendanceHubScreen` | Title "Penalties". Export menu (hidden for guards). Add button. Segmented tabs "Employees" and "Site Supervisors" with pending-count badges for company, staff and site supervisor. Body is the embedded list. |
| `penalty_list_view.dart` (397) | `PenaltyListScreen` | Search and filter, paged penalty cards. Reviewers get Approve and Reject on pending rows and Revoke on approved rows. Tap opens the detail. Every caller passes `embedded: true`; the standalone branch of this widget (own app bar, tabs, add button, export, "Clear filters") is unused. |
| `widgets/penalty_list_item.dart` (290) | Card, shimmer | Avatar, person, site, status badge, "Created by", penalty option, penalty amount, company approved amount (dash unless approved or revoked), penalty date, created date, action buttons. |
| `penalty_detail_view.dart` (496) | Screen `PenaltyDetailScreen` | Status badge. Person card (name, mobile, email). Penalty card: option, site, created by, created date, comments, place (address looked up from the stored coordinates), attachments, penalty amount, company approved amount, reject reason, revoke details (by, at, reason). Bottom bar: Reject and Approve for a pending case, Revoke for an approved case, reviewers only. |
| `widgets/add_penalty_sheet.dart` (605) | Bottom sheet `showAddPenaltySheet` | Add form. Normal mode: location line, assignee type (company and staff), site, person, date, penalty option, amount, comments, images. Task mode (`isTaskDetails`): person fixed, no site, no date, no images; returns `TaskPenaltyResult` to the caller instead of calling the API. |
| `widgets/penalty_site_picker_screen.dart` (161) | Picker screen | Search, single-select list of active sites, "Continue". |
| `widgets/penalty_employee_picker_screen.dart` (184) | Picker screen | Search, single-select list of active guards at the site, or of active site supervisors, "Continue". |
| `widgets/penalty_option_picker_screen.dart` (170) | Picker screen | Active options with preset amount, local search, single-select, "Continue". |
| `widgets/penalty_filter_dialog.dart` (188) | Sheet | Site (opens the site picker), site supervisor (Employees tab only, opens the person picker), status (All, Pending, Approved, Rejected, Revoked), date range (two years back up to today). |
| `widgets/approve_penalty_dialog.dart` (83) | Dialog | "Company approved amount", prefilled with the original amount. |
| `widgets/reject_penalty_dialog.dart` (76) | Dialog | Reject reason. |
| `widgets/revoke_penalty_dialog.dart` (233) | Dialog | Revoke reason, and when required a choice between "approve this attendance" and "keep previous action". |
| `widgets/penalty_helpers.dart` (128) | Helpers, image dialog | `PenaltyStatusHelper`, `canReviewPenalties`, `showPenaltyImagePreview` (full-size image with close button). |
| `task_penalty_list_view.dart` (294) | Screen `TaskPenaltyListScreen` | Title "Task Penalties". Tabs "Employees" and "Site Supervisors" (company, staff, site supervisor). Search, filter, "Clear filters". Revoke on applied rows for reviewers. Tap opens the task's day list. |
| `widgets/task_penalty_list_item.dart` (336) | Card, shimmer | Person, task title, decision badge, amount, decided by, comments, task date, decision time, Revoke. |
| `widgets/task_penalty_filter_dialog.dart` (92) | Sheet | Status (All, Penalty Applied, Penalty Skipped, Revoked), date range. |
| `penalty_options/penalty_option_list_view.dart` (229) | Screen `PenaltyOptionListView` | Title "Penalty Options". Search, status filter (shared `commonFilterStatusDialog`), cards, add button. |
| `penalty_options/widgets/penalty_option_item.dart` (214) | Card, shimmer, dialog `confirmTogglePenaltyOptionStatus` | Name in the current app language, amount, active dot. Buttons: activate or deactivate, or "View details" when locked; Edit. |
| `penalty_options/add_penalty_option_view.dart` (268) | Screen `AddPenaltyOptionView` | Add, edit or read-only view. Title with language tabs EN, AR, HI, UR (right-to-left input for AR and UR), optional amount. |
| `penalty_tab_counts.dart` (190) | Logic only | `PenaltyTabCountLoader`: pending counts for tab badges. |

Count inside the folder: 8 screens, 3 sheets, 5 dialogs. Plus the host screen.

### State and logic

- `logic/penalty_list_bloc.dart`: `PenaltyListBloc`. Events (`penalty_list_event.dart`): `SearchPenaltyList`, `DebouncedSearchPenaltyList`, `ApplyPenaltyFilter`, `ClearPenaltyFilters`, `UpdatePenaltyItem`, `ExportPenaltyListEvent`. Methods: `applyAssigneeUserType`, `createPenalty`, `approvePenalty`, `rejectPenalty`, `revokePenalty`. Fields set by hosts: `assigneeUserType`, `source`, `statusesFilter`, `filtersLocked`.
- `logic/penalty_detail_cubit.dart`: `PenaltyDetailCubit` (`fetchDetail`, `approve`, `reject`, `revoke`). Shows the list row at once and refreshes it from the API.
- `logic/task_penalty_list_bloc.dart`: `TaskPenaltyListBloc`. Events: `SearchTaskPenaltyList`, `DebouncedSearchTaskPenaltyList`, `ApplyTaskPenaltyFilter`, `ClearTaskPenaltyFilters`, `UpdateTaskPenaltyItem`. Methods: `applyAssigneeUserType`, `revokeItem`.
- `penalty_options/logic/penalty_option_list_bloc.dart`: `PenaltyOptionListBloc`. Events: `SearchPenaltyOptionList`, `DebouncedSearchPenaltyOptionList`, `ChangePenaltyOptionStatusFilter`, `ClearPenaltyOptionFilters`, `TogglePenaltyOptionStatus`.
- `penalty_options/logic/add_penalty_option_cubit.dart`: `AddPenaltyOptionCubit` (`onTitleChanged(lang, value)`, `onAmountChanged`, `onSave`).
- The add-penalty sheet and the three pickers are plain stateful widgets that call repositories directly.
- Models: `data/model/penalty_model.dart` (`PenaltyModel`), `penalty_option_model.dart` (`PenaltyOptionModel`, `CreatePenaltyOptionRequest`), `task_penalty_model.dart` (`TaskPenaltyModel`), requests in `data/services/network/request/penalty_request.dart`.

### API

Through `PenaltyRepository` (`mobile/lib/src/data/repository/penalty_repository.dart`) unless noted.

| ApiClient method | HTTP | Path | Notes |
|---|---|---|---|
| `getPenaltyList` | GET | `/penalties` | Query: `page`, `limit`, `status` (number, or comma list such as `PENDING,APPROVED`), `search`, `fromDate`, `toDate`, `siteId`, `siteSupervisorId`, `source`, `assigneeUserType`. |
| `getPenaltyCount` | GET | `/penalties` | `page=1&limit=1` and reads `meta.total`. Used for tab badges with `status=PENDING`, `source=standard`. |
| `getPenaltyDetail` | GET | `/penalties/<id>` | |
| `createPenalty` | POST | `/penalties` | Body: `guardId`, `comments`, `penaltyAmount`, `penaltyOptionId`, `latitude`, `longitude`, `date`, `siteId`, `assigneeUserType`, `scheduledTaskId`, `attachments[]`. |
| `reviewPenalty` | PATCH | `/penalties/<id>/review` | Approve `{status: 2, companyPenaltyAmount}`. Reject `{status: 3, rejectReason}`. |
| `revokePenalty` | PATCH | `/penalties/<id>/revoke` | `{revokeReason, attendanceAction}`; `attendanceAction` is `approve` or `keep_previous`. |
| (ExportService) | GET | `/penalties/export` | List filters plus `exportType`. |
| `getTaskPenalties` | GET | `/task/incomplete-task-penalties` | Query: `page`, `limit`, `decision`, `startDate`, `endDate`, `search`, `assigneeUserType`. |
| `revokeTaskPenalty` | POST | `/task/incomplete-task-penalties/revoke` | `{scheduledTaskId, revokeReason}`. |
| `getPenaltyOptionList` | GET | `/penalty-options` | Query: `page`, `limit`, `search`, `isActive`. |
| `getActivePenaltyOptions` | GET | `/penalty-options/active` | Optional `isPermission=true`. |
| `createPenaltyOption` | POST | `/penalty-options` | `{title: {en, ar, hi, ur}, amount}`. |
| `updatePenaltyOption` | PUT | `/penalty-options` | Same plus `_id`. |
| `togglePenaltyOptionStatus` | PATCH | `/penalty-options/status?optionId=<id>` | |
| `getGuardsList` | GET | `/gaurd/guard-list?isPermission=true` | Person picker: `isActive=1`, `siteId`, `search`. |
| `getSiteSupervisorList` | GET | `/site-supervisor/list` | Person picker and filter: `isActive=1`, `siteId`, `search`, `isPermission=true`. |
| `getSitesList` | GET | `/site/site-list?isPermission=true` | Site picker: `isActive=1`, `search`. |
| `getUploadSignedUrl`, `generateS3Thumbnail` | POST | `/upload/get-upload-signed-url`, `/upload/generate-s3-thumbnail` | Penalty images, `folderType: 'image'`. |

Not used or not available: `deletePenaltyOption` (`DELETE /penalty-options/<id>`) exists in the API client but has no caller and no backend route. `GET /penalties/salary-limit/<guardId>` exists on the backend but the app never calls it. When used from payroll, `PenaltyTabCountLoader` also calls the selfie, attendance approval and manual entry count endpoints (outside this area).

External service: Google Geocoding (reverse geocoding of the device position, and of stored coordinates on the detail screen), through `presentation/logic/location_provider/location_provider_cubit.dart`. The key is in app constants and must not be copied into documents.

### Realtime

- Push type `penaltyIssued` 36: sent by the backend only when a site supervisor raises a penalty, to the company and to staff with `penalty_list`.
- Types `penaltyApproved` 43, `penaltyRejected` 44 and `penaltyRevoked` 60 are handled by the app but the backend never sends them.
- After add, approve, reject or revoke the screen dispatches `FetchDashboardSummary` to refresh badges.

### Device capabilities used

- GPS position and reverse geocoding when a non-owner adds a penalty.
- File picker for images (storage permission check).
- Image preview dialog.
- Export download and open file.
- Date picker.

### Rules worth knowing

Status values (`PenaltyStatusHelper` in `widgets/penalty_helpers.dart`, same as backend `PenaltyStatus`): pending 1, approved 2, rejected 3, revoked 4. A missing status is treated as pending.

| From | Action | To | Who |
|---|---|---|---|
| (new, raised by a site supervisor) | create | pending 1 | site supervisor |
| (new, raised by company or staff) | create | approved 2 at once, company amount = entered amount, deduction added to that month's salary | company, staff with `penalty_add` |
| pending 1 | approve | approved 2 | company, staff with `penalty_review` |
| pending 1 | reject | rejected 3 | same |
| approved 2 | revoke | revoked 4 | same |

Add penalty form:

- Order: assignee type, site, person, date, option, amount, comments, images. The person cannot be chosen before the site.
- Assignee type (Employee or Site Supervisor) is offered to company and staff only, and starts on the tab the user was on. A site supervisor can only penalize employees (the backend returns 403 otherwise).
- Date: defaults to today in the company time zone; allowed range is the first day of the previous month up to today. Same rule on the server (`penalty.future_date_not_allowed`, `penalty.date_out_of_allowed_range`).
- Option required. A preset amount fills the amount field and stays editable.
- Amount required, greater than 0, at most 99999.99, two decimals.
- Comments required, at least 5 characters (the server only requires this for the option "Others").
- Images optional: at most 5, 5 MB each, `jpeg`, `jpg`, `png`, `webp`.
- Location: required for every account type except the company owner. The sheet asks for location permission when it opens, shows the resolved address, and blocks submit with `locationRequired` when there are no coordinates.
- Server-only checks: the amount cannot exceed the person's salary limit for the date; no approved penalty can be added for a month whose salary is released (`penalty.cannot_review_released_salary`); the person must be assigned to a site.

Review:

- Approve dialog: amount required, greater than 0, at most 99999.99. Reject dialog: reason required.
- Revoke dialog: reason required and it must contain at least one Latin letter (`[A-Za-z]`, same regex on the server), so a reason written only in Arabic, Hindi or Urdu script is refused. When `isDayFinalAttendanceAction` is true the user must also choose `approve` or `keep_previous`; `keep_previous` is hidden when `hasPreviousDayFinalAction` is false.
- After each action the screen re-reads `GET /penalties/<id>` and replaces the row; the row is removed when it no longer matches the active status filter.

Lists:

- Company and staff tab badges come from two count calls (pending, standard source, one per workforce type). The site supervisor's badges come from the dashboard summary fields `pendingPenalties` and `pendingPenaltiesSiteSupervisors`.
- The standard list excludes penalties that came from a missed selfie (`source` filter on the server) and anything stored on a task day.
- A guard's list is scoped by the server to their own penalties.

Penalty options:

- Titles are required in all four languages, 2 to 150 characters each; the form jumps to the first language tab with an error. The server also requires a unique English title and restricts characters to letters, digits, space and `. ' , - _`.
- Amount optional; when given it must be greater than 0 (server maximum 99999.99).
- An option is "locked" when `isDefault` is true or its name is "Others" (also matched in Hindi, Arabic and Urdu). A locked option opens read-only and shows no Edit and no activate or deactivate button. The backend does not enforce this lock.

Task penalties:

- Decision values on a task day: 1 applied, 2 waived (label "Penalty Skipped"), 3 revoked; no value shows a "Pending" badge.
- The list relies on the server default: without `assigneeUserType` the backend returns guard rows, which matches the preselected "Employees" tab.
- Revoke uses the same dialog without the attendance choice, then marks the row as 3 locally.
- A row tap builds the path `<current path without task-penalties>/task-list/task-details`. Inside payroll review that path is not registered.

Differences from the product documentation (Penalties):

- The doc says a guard can export their penalties. The mobile host hides export for guards.
- The doc says the add and approve forms must show the maximum allowed amount. Mobile shows no maximum and never calls `/penalties/salary-limit/<guardId>`.
- The doc says a decided case shows who decided and when. Mobile shows this only for a revoked case.
- The doc says the option "Others" cannot be edited but can be deactivated. Mobile blocks both.
- The doc says no notification is sent after a company decision. The app still carries handlers for types 43, 44 and 60.

### Size

31 Dart files, 5,699 lines (the host screen adds 265 lines outside the folder). Complexity: L. Sixteen UI surfaces in three sub-features, workforce tabs, a review state machine, a revoke dialog shared with attendance, and embedding in payroll.

### Depends on

- `profile/options/attendance/company/company_attendance_hub_view.dart` (host), `profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart` (`AttendanceApprovalInlineActionButtons`, `AttendanceApprovalActionButton`), `profile/options/attendance_approval/helpers/attendance_approval_action_ui_helper.dart`.
- Feature 1 (`TaskDetailsArgs`, route `task-list/task-details`).
- `presentation/logic/location_provider/location_provider_cubit.dart` (`getCurrentLocationData`, `getAddressFromCoordinates`), `utils/permission_delegate.dart` (`LocationPermissionDelegate`).
- `profile/widgets/profile_widgets.dart` (`BuildFileGrid`, `pickFiles`), `profile/options/edit_profile/widgets/widgets.dart` (`storagePermission`), `profile/options/create_guard_type/widget/widget.dart` (`commonFilterStatusDialog`), `presentation/components/multi_language_content_field.dart` (`kFormLanguageCodes`, `textDirectionForLang`).
- `LocalizationBloc` (current language for option names), `UserProfileBloc`, `DashboardSummaryBloc`, `PenaltyRepository`, `GuardRepository`, `SiteSupervisorRepository`, `CompanyRepository`, `AttendanceApprovalRepository`, `AmazonRepository`, `ExportService`.

---

## 4. Selfie requests (reviewer side of selfie reminders)

Folder: `mobile/lib/src/presentation/ui/profile/options/missed_selfie_actions`

### Purpose

During a shift a guard can be asked to take a selfie within a deadline. This folder is the reviewer side: a list of selfie requests in four tabs, a manual "send reminder" action, the two-step review of missed requests (the site supervisor recommends, the company decides: approve, or reject with Absent, Half day or Penalty), revoke of an applied action, and export.

The guard side (take and upload the selfie, give a reason for a miss) is not in this folder. It lives in `presentation/ui/qr_attendance/selfie_verification_view.dart` and uses `POST /selfie-reminders/upload`.

### Who uses it

| Account | Access | Gate |
|---|---|---|
| Company owner (3) | Everything: list, send, review, revoke, export | none |
| Company staff role (4) | Menu item, list, review: `missed_selfie_list`. Send: `missed_selfie_send`. Revoke: `penalty_review`. | `profile_view.dart` (`permissionToDrawerMap`), `selfie_reminder_flow.dart` |
| Site Supervisor (8) | List for assigned sites, send, first-step review (recommendation), export. No revoke. | same |
| Guard (5) | No access | not in the guard menu |

Gate functions in `selfie_reminder_flow.dart`: `canSendSelfieReminder`, `canReviewSelfieReminder`, `canRevokeSelfieDayFinal`.

### Entry points

- Profile menu "Selfie Request" (localization key `missedSelfieActions`, badge from dashboard summary field `pendingMissedSelfieActions`) in the company and site supervisor menus: `/home/profile/missed-selfie-actions`.
- Detail: child route `details` with `extra` = `MissedSelfieActionDetailArgs(item)` (the list row; the detail screen does not load the row by id).
- Notification types `selfieReminderNeedsReview` 72 and `selfieReminderEscalated` 73 for company, staff and site supervisor: `/home/notification-screen/missed-selfie-actions`.

### Screens

| File (lines) | Kind | Shows and offers |
|---|---|---|
| `missed_selfie_actions_view.dart` (924) | Screen `MissedSelfieActionsScreen`, card, filter sheet, selfie preview dialog | Tabs "Sent reminder", "On time", "Missed", "Resolved" (opens on Missed). App bar: send icon, export menu. Search and filter. Card: guard, status badge, site, shift name and times, sent by (a name, or "System" for a scheduled reminder), guard's reason, site review reason, selfie thumbnail (On time tab), sent time, deadline, site supervisor step and company step, notes "escalated to company" and "site recommendation". On Resolved: decision, action, ownership badge (current, replaced, revoked), penalty amount, company reason, reviewed time, Revoke button. Approve and Reject buttons when review is allowed. Rows on the Sent tab do not open a detail. Filter sheet: site (company and staff only) and date range. |
| `missed_selfie_action_detail_view.dart` (798) | Screen `MissedSelfieActionDetailScreen` | Loads the action history. Collapsible "existing actions" panel: a horizontally scrolling table (minimum width 980) with 7 columns: ID, request type (1 late check-in, 2 early check-out, 3 missed selfie), scheduled time, actual time, action, by, date and time. Main card with the same fields as the list card. Step chips. Site recommendation. Reasons. Full-width selfie image. Decision block. History timeline. Bottom bar: Revoke only. Approve and Reject exist only on the list card, not here. |
| `widgets/send_selfie_reminder_sheet.dart` (280) | Bottom sheet | Target choice: "One employee", "Employee group", "One site", "Multiple sites". Employee choices are the guards who are checked in right now. Send button. |
| `widgets/accept_selfie_reminder_dialog.dart` (242) | Dialog | Approve. Reason required, at least 5 characters. Shows the guard's reason and the site review notes. |
| `widgets/reject_selfie_reminder_dialog.dart` (404) | Dialog | Reject. Action cards Absent, Half day, Penalty. Penalty asks for a penalty option (loaded from the active options) and an amount. Notes required, at least 5 characters. Shows `CascadeActionNote` (what the action does to other requests of the same day). |
| `widgets/submitted_reason_block.dart` (39) | Widget `SelfieReminderSubmittedReasons` | Box with the guard's reason and the site review notes; used in the approve and reject dialogs. |
| `selfie_reminder_flow.dart` (180) | Constants and rules | Raw values and the gate functions. |
| `logic/missed_selfie_actions_bloc.dart` (162), `logic/missed_selfie_actions_event.dart` (51) | Logic | See below. |

Count: 2 screens, 2 sheets (send, filter), 3 dialogs (approve, reject, selfie preview). Revoke uses the shared dialog from feature 3 with `requireAttendanceAction: true`.

### State and logic

- `MissedSelfieActionsBloc` (a `PaginationListBloc`). Events: `SearchMissedSelfieActions`, `DebouncedSearchMissedSelfieActions`, `FilterMissedSelfieActions`, `ClearMissedSelfieActionsFilters`, `ChangeMissedSelfieListType`, `ExportMissedSelfieActionsListEvent`. Method `getFilterData` loads the site list for the filter.
- Review, revoke, send, checked-in guard list and history are called on `GuardRepository` straight from the widgets. There is no bloc for them.
- Model: `data/model/missed_selfie_action_model.dart` (`MissedSelfieActionModel`, `SelfieReminderDetailPayload {history, existingActions, warningMessageKey}`, `SelfieReminderHistoryEntry`, `SelfieExistingAction`, `CheckedInGuardOption`).

### API

All through `GuardRepository` unless noted.

| ApiClient method | HTTP | Path | Notes |
|---|---|---|---|
| `getMissedSelfieReminders` | GET | `/selfie-reminders/missed` | Query: `page`, `limit`, `search` (lower-cased by the app), `siteId`, `startDate`, `endDate`, `fromDate`, `toDate`, `listType` (`sent`, `responded`, `missed`, `resolved`). The app sends the date range under both name pairs. |
| (ExportService) | GET | `/selfie-reminders/missed/export` | Same filters plus `exportType`. File prefix `missed-selfie-actions`. |
| `getSelfieReminderActionHistory` | GET | `/selfie-reminders/<id>/action-history` | Returns `history`, `existingActions`, `warningMessageKey`. |
| `reviewSelfieReminder` | POST | `/selfie-reminders/<id>/review` | Body: `decision` (1 or 2), `reviewAction` (1, 2 or 3 when rejecting), `reviewNotes`, `penaltyOptionId`, `penaltyAmount`. |
| `revokeSelfieReminder` | POST | `/selfie-reminders/<id>/revoke` | Body: `revokeReason`, `attendanceAction` (`approve` or `keep_previous`). |
| `sendSelfieReminder` | POST | `/selfie-reminders/send` | Body: `targetType`, and `targetId`, `guardIds` or `siteIds`. |
| `getCheckedInGuardsForSelfieReminder` | GET | `/selfie-reminders/checked-in-guards` | Choices for the send sheet. |
| `getSitesList` (`CompanyRepository`) | GET | `/site/site-list?isPermission=true` | Sites for the filter and the send sheet. |
| `getActivePenaltyOptions` (`PenaltyRepository`) | GET | `/penalty-options/active` | Penalty options in the reject dialog. |

### Realtime

- Push type 72 `selfieReminderNeedsReview` and 73 `selfieReminderEscalated` open this list.
- Push type `selfieReminder` 15 (the enum also has `attendanceAlert` with the same raw value 15) and `selfieReminderWarning` 58 open the guard's selfie screen, which belongs to another area. The backend never sends 58.
- The backend runs a job every minute that sends scheduled reminders and marks missed ones. The list has no live update; it reloads on pull to refresh and after an action.

### Device capabilities used

- Image viewer for the selfie (network image).
- Export download and open file.
- Date range picker.
- No camera in this folder.

### Rules worth knowing

Raw values (`selfie_reminder_flow.dart`; the backend uses the same numbers):

| Group | Values |
|---|---|
| List type (query string) | `sent`, `responded`, `missed`, `resolved`. The backend also accepts `review`, `dayfinal`, `all`. |
| Target type | guard 1, guardGroup 2, site 3, sites 4 |
| Review decision | accepted 1, rejected 2 |
| Review action | absent 1, halfDay 2, penalty 3 |
| Request status | sent 2, responded 3, missed 4, warning 5, reasonSubmitted 6, resolved 7 (backend also has pending 1) |
| Source | scheduled 1 (backend also has manual 2) |
| History event | approved 1, rejected 2, actionUpdated 3, superseded 4, escalated 5, revoked 6 |
| Action status | pending 1, resolved 2 |
| Site step and company step status | pending 1, approved 2, rejected 3, escalated 4 (`AttendanceApprovalStatus`) |

Review flow:

- Review buttons appear only on the Missed tab.
- Site supervisor: may review when both the site step and the company step are pending. The result is a recommendation.
- Company owner and staff: may review when the company step is pending and either the request status is reasonSubmitted 6, or the site step is approved 2, rejected 3 or escalated 4. In other words the company waits for the site step unless the guard has submitted a reason or the case was escalated.
- Approve: reason of at least 5 characters. Reject: one action, notes of at least 5 characters; for Penalty a penalty option and an amount greater than 0.
- Server errors the app must show: `selfie_reminder.not_ready_for_review`, `selfie_reminder.Approval_escalated_to_company`, `selfie_reminder.site_already_acted`, `selfie_reminder.Site_approval_required`, `selfie_reminder.already_resolved`, `selfie_reminder.newer_day_final_action_exists`, `penalty.cannot_review_released_salary`.

Revoke:

- Offered to the company owner and to staff with `penalty_review` when the row is the current day-final action (`isDayFinalAttendanceAction` true), was rejected with Absent, Half day or Penalty, and is not already revoked.
- Uses the shared revoke dialog with the attendance choice (`approve` or `keep_previous`) and the Latin-letter rule for the reason (see feature 3).

Send reminder:

- Allowed for the company owner, staff with `missed_selfie_send`, and site supervisors.
- "One employee" sends `targetType` 1 with one id. "Employee group" is a multi-select of checked-in guards and is also sent as `targetType` 1 with `guardIds`. "One site" sends `targetType` 3 with `targetId`. "Multiple sites" sends `targetType` 4 with `siteIds`.
- The backend's `targetType` 2 expects `groupIds` of real guard groups. The app never sends it.
- Server answers 429 with `selfie_reminder.already_sent_within_cooldown` when a reminder was sent to the same guard too recently, and `selfie_reminder.no_checked_in_guards` when nobody is checked in.

Display:

- Deadline shown is `graceDeadlineAt` when present, otherwise `deadlineAt`.
- "Sent by" shows "System" when `source` is 1.
- Site supervisors and site management see only their sites (server scope).

Differences from the product documentation (Selfie reminder):

- The doc lists send targets as one or many employees, one or many employee groups, one or many sites. Mobile has no real employee-group target; its "Employee group" option is an ad-hoc multi-select of checked-in guards.
- Other rules match the doc: reasons of at least 5 characters, the three reject actions, the two-step review, the revoke choices.

### Size

9 Dart files, 3,080 lines. Complexity: L. Two large screens with many conditional fields, a two-step review state machine with day-final ownership and revoke, a history table, and four send targets.

### Depends on

- Feature 3: `widgets/revoke_penalty_dialog.dart`, `widgets/penalty_helpers.dart`, `PenaltyRepository` (`getActivePenaltyOptions`).
- Attendance approval: `profile/options/attendance_approval/widgets/attendance_approval_helpers.dart` (`DayFinalOwnership`, `DayFinalOwnershipBadge`), `attendance_approval_inline_action_buttons.dart`, `cascade_action_note.dart`, `helpers/attendance_approval_action_ui_helper.dart`, and `ExistingRequestAction` in `data/model/attendance_approval_model.dart`.
- `GuardRepository`, `CompanyRepository`, `ExportService`, `UserProfileBloc`, `DashboardSummaryBloc`.
- The guard's selfie capture screen in `qr_attendance` (other area) produces the data shown here.

---

## 5. Peer verification

Folder: `mobile/lib/src/presentation/ui/profile/options/peer_verification`

### Purpose

A company user or a site supervisor asks one or more checked-in colleagues at the same site to confirm that a guard is really present. A colleague confirms by taking a live photo (or writing a note) while standing inside the site radius, before a deadline. Reviewers see the list of checks, can close a check, and can assign a failed check again.

### Who uses it

| Account | Access | Gate |
|---|---|---|
| Company owner (3) | List, assign, assign again, close, see the photo | none |
| Company staff role (4) | List and menu item: `peer_verification_list`. Assign: `peer_verification_add`. Assign again: `peer_verification_update`. Close: `peer_verification_close`. See the photo: `peer_verification_view`. | functions in `widgets/peer_verification_helpers.dart` |
| Site Supervisor (8) | Same as the company owner, for assigned sites | same |
| Guard (5) | Sees only checks assigned to them that are still pending, and submits the proof | list screen switches to the "assigned to me" variant |

Gate functions: `peerVerificationCanList`, `peerVerificationCanAssign`, `peerVerificationCanReassign`, `peerVerificationCanClose`, `peerVerificationCanViewPhoto`, `peerVerificationCanCloseRow`, `sameSideCanClosePeerVerification`.

### Entry points

- Profile menu "Peer Verification" (guard, site supervisor and company menus; staff need `peer_verification_list`): `/home/profile/peer-verifications`.
- Notification types `peerVerificationAssigned` 55, `peerVerificationVerified` 56, `peerVerificationFailed` 57: `/home/notification-screen/peer-verifications`. All three also refresh the badge counts.
- Employee list row button (company owner; staff with `peer_verification_add`; not offered to site supervisors) in `profile/options/add_guard/guard_list_view.dart`: opens `AssignPeerVerificationScreen` with `AssignPeerVerificationArgs(guardId, guardName, lockGuard: true)`.
- Only the list has a route. Assign, capture, detail and the photo viewer are pushed with `Navigator.push`.

### Screens

| File (lines) | Kind | Shows and offers |
|---|---|---|
| `peer_verification_list_view.dart` (313) | Screen `PeerVerificationListScreen`, two variants | Reviewer variant: search, filter icon, "Clear filters", add button, paged cards. Guard variant (`_AssignedPeerVerificationView`): cards of pending checks assigned to me; tap opens the capture screen. A staff user's permissions are re-fetched when the screen opens (`GetRolePermission`). |
| `widgets/peer_verification_list_item.dart` (86) | Card | Employee, status chip with failure reason, site, colleagues, assigned by, deadline. |
| `assign_peer_verification_view.dart` (247) | Screen `AssignPeerVerificationScreen` | Site dropdown, employee dropdown (guards checked in at that site), colleague checkboxes, deadline in minutes. Button "Assign", or "Assign again" in reassign mode. In reassign mode and in locked-guard mode the employee is shown as fixed text. |
| `peer_verification_capture_view.dart` (174) | Screen `PeerVerificationCaptureScreen` (guard) | Hint text, employee, site, deadline, "Take photo" (camera), photo preview, note field, Submit. |
| `peer_verification_detail_view.dart` (179) | Screen `PeerVerificationDetailScreen`, plus an inline full-screen photo route | Photo (when the viewer may see it; tap to zoom), employee, colleague names, assigned by, site, deadline, photo time, status chip and failure reason, submit note, review note. Buttons: Close, "Assign again". |
| `widgets/peer_verification_filter_dialog.dart` (105) | Sheet | Status (All, Pending, Peer Verified, Failed, Closed), site (company owner and staff), date range (two years back up to today). |
| `widgets/close_peer_verification_sheet.dart` (90) | Sheet | Optional review note (maximum 500 characters), confirm. |
| `widgets/peer_verification_helpers.dart` (165) | Constants and rules | Raw values, gate functions, labels, colors, date format, image URL helper. |

Count: 7 UI surfaces (list with two variants, assign, capture, detail, photo viewer, filter sheet, close sheet).

### State and logic

- `logic/peer_verification_list_bloc.dart`: `PeerVerificationListBloc` (a `PaginationListBloc`). Events: `SearchPeerVerificationList`, `DebouncedSearchPeerVerificationList` (500 ms), `ApplyPeerVerificationFilter`, `ClearPeerVerificationFilters`. Method `closeRequest`.
- `logic/assign_peer_verification_cubit.dart`: `AssignPeerVerificationCubit` (`load`, `selectSite`, `selectGuard`, `loadColleagues`, `submit`).
- `logic/assigned_peer_verification_cubit.dart`: `AssignedPeerVerificationCubit` (`load`) for the guard variant.
- `logic/peer_verification_capture_cubit.dart`: `PeerVerificationCaptureCubit` (`takePhoto`, `currentPosition`, `submit`). `submit` returns `PeerCaptureResult`: `success`, `missingInput`, `locationRequired`, `photoFailed`, `failed`.
- Model: `data/model/peer_verification_model.dart` (`PeerVerificationModel {id, status, failureReason, photoUrl, submitNote, capturedAt, deadlineAt, createdAt, reviewNote, guard, colleague, assignedColleagues, site, assignedBy}`, `PeerPerson {id, name, userType}`, `PeerColleagueLookup {siteId, colleagues}`).

### API

All through `PeerVerificationRepository` (`mobile/lib/src/data/repository/peer_verification_repository.dart`) unless noted.

| ApiClient method | HTTP | Path | Notes |
|---|---|---|---|
| `getPeerVerifications` | GET | `/peer-verifications` | Query: `page`, `limit`, `search`, `siteId`, `status`, `fromDate`, `toDate`. |
| `getPeerVerificationSites` | GET | `/peer-verifications/sites` | Sites the user may assign for. |
| `getPeerVerificationCheckedInGuards` | GET | `/peer-verifications/checked-in-guards?siteId=<id>` | Employee dropdown. |
| `getPeerVerificationColleagues` | GET | `/peer-verifications/colleagues` | Query: `guardId`, `peerVerificationId`, `siteId`. |
| `assignPeerVerification` | POST | `/peer-verifications` | Body: `siteId`, `guardId`, `colleagueIds[]`, `deadlineMinutes`. |
| `reassignPeerVerification` | POST | `/peer-verifications/<id>/reassign` | Body: `colleagueIds[]`, `deadlineMinutes`. |
| `closePeerVerification` | POST | `/peer-verifications/<id>/close` | Body: `reviewNote`. |
| `getAssignedPeerVerifications` | GET | `/peer-verifications/assigned` | Guard variant. |
| `submitPeerVerification` | POST | `/peer-verifications/submit` | Body: `peerVerificationId`, `photo` (storage key), `note`, `coordinates: [longitude, latitude]`. |
| `getActiveSitesList` | GET | `/site/site-list` | `isPermission=true`, `isActive=1`; site filter. |
| `getUploadSignedUrl`, `generateS3Thumbnail` (`AmazonRepository`) | POST | `/upload/get-upload-signed-url`, `/upload/generate-s3-thumbnail` | Photo upload with `folderType: 'peer-verification/<id>'`. |

Not used: backend `GET /peer-verifications/<id>` (detail by id). The detail screen shows the list row it was given.

### Realtime

- Push types 55, 56 and 57 as listed under entry points.
- The backend runs a job every 10 minutes that fails checks whose deadline has passed.
- No socket events. Lists reload on pull to refresh and after an action.

### Device capabilities used

- Camera only (`ImageSource.camera`, quality 85). No gallery pick.
- GPS, high accuracy, with a permission request, at submit time.
- Zoomable image viewer.
- Date range picker.

### Rules worth knowing

Raw values (`PeerVerificationStatusValue`; same numbers on the backend):

| Group | Values |
|---|---|
| Status | pending 0, verified 1, failed 2, closed 3 |
| Failure reason | deadline 1, outside the site radius 2, guard checked out 3 |

State machine:

| From | Event | To |
|---|---|---|
| (new) | assign | pending 0 |
| pending 0 | colleague submits inside the radius, before the deadline | verified 1 |
| pending 0 | colleague submits outside the radius | failed 2, reason 2 (the proof is kept) |
| pending 0 | deadline passes (10-minute job, or a late submit) | failed 2, reason 1 |
| pending 0 | guard checks out | failed 2, reason 3 |
| failed 2 | assign again | pending 0 with new colleagues and a new deadline |
| pending 0 or failed 2 | close | closed 3 |

Assign:

- Deadline in minutes: default 30, allowed 5 to 240 (same on the server).
- Colleagues: at least 1, at most 20. They must be checked in at the site, not on leave or week off, and not the guard being verified (server).
- Only one pending check per guard: the server answers 409 with `peer_verification.already_pending`.
- "Assign again" is offered only when the status is failed. The server would also accept it for a pending check.

Close:

- Needs the close permission, status pending or failed, and the "same side" rule: a check assigned by the company owner or staff can be closed only by the company owner or staff; a check assigned by a site supervisor only by a site supervisor (server error `peer_verification.close_not_allowed`).
- Review note optional, maximum 500 characters.

Submit (guard):

- A photo or a note is required (`missingInput` otherwise). Note maximum 500 characters.
- Location is required (`locationRequired` when permission is denied or no position is available).
- The photo is uploaded first; the server accepts only a key that starts with `peer-verification/<id>/` and ends in `jpg`, `jpeg`, `png` or `webp`.
- Coordinates are sent as `[longitude, latitude]`.
- The site must have a location and an allowed radius, otherwise the server answers `attendance.Site_location_or_allowed_radius_not_configured`.

Photo visibility: the detail screen shows the photo only when `peerVerificationCanViewPhoto` is true (staff need `peer_verification_view`).

Differences from the product documentation (Peer verification):

- The doc says a note is allowed only when a photo cannot be taken. Mobile accepts a photo and a note together, or either one alone.
- The rest matches: no export, camera only, deadline range, 20 colleagues, same-side close, assign again only when failed.

### Size

14 Dart files, 1,876 lines. Complexity: M. Four small screens and two sheets; the work is in the camera plus location submit and the per-row permission rules.

### Depends on

- `AmazonRepository` (upload), `PeerVerificationRepository`, `CommonRepository` (company time zone).
- `UserProfileBloc` (`GetRolePermission`, time zone, account type).
- `image_picker`, `geolocator`.
- Used by: the employee list (`profile/options/add_guard/guard_list_view.dart`).

---

## 6. SOS (emergency alert, history, details, reply)

Folder: `mobile/lib/src/presentation/ui/sos`

### Purpose

A guard or a site supervisor sends an emergency alert with the current location and an optional note. Everyone with access can browse the SOS history, open an alert (message, address, map, sender, replies) and export the history. The company owner can reply to an alert.

### Who uses it

| Account | Send alert | History and details | Reply |
|---|---|---|---|
| Guard (5) | Yes, only while checked in (checked on the device at the entry buttons) | Yes | No |
| Site Supervisor (8) | Yes, no check-in needed | Yes | No |
| Company owner (3) | Not offered | Yes | Yes |
| Company staff role (4) | Not offered | Needs `sos_list` (menu item and both screens) | No |

Gates: `home/security/home_view.dart` (app bar SOS icon), `profile_view.dart` (menu items "SOS" and "SOS Alerts", `permissionToDrawerMap`), `alert_history/alert_history_view.dart` and `alert_history/alert_details/alert_details_view.dart` (`sos_list` for staff; `canReply = userType == UserType.company`). Backend: send is allowed for guard, site management and site supervisor.

### Entry points

- Home app bar SOS icon (guard and site supervisor): needs location permission; a guard also needs `HomeBloc.state.isCheckIn`. Opens `/home/sos-screen`.
- Profile menu "SOS" (guard and site supervisor menus): needs location permission; a guard also needs `LocalStorageService.isGuardCheckIn`, otherwise the message `sosAlertMessage` is shown. Opens `/home/profile/sos-screen`.
- Profile menu "SOS Alerts" (guard, site supervisor, company; staff with `sos_list`): `/home/profile/alert-history`.
- History icon on the SOS screen: `<current path>/alert-history`.
- Home "active SOS" cards (home area, fed by socket events `getActiveSosAlerts` and `sosAlert`): `/home/alert-details`.
- Notification types `sosNotification` 1 and `sosRespond` 18: `/home/notification-screen/alert-details` with the alert id; without an id, `/home`.
- Shake gesture: see rules.

Registered routes: `/home/sos-screen`, `/home/sos-screen/alert-history`, `/home/sos-screen/alert-history/alert-details`, `/home/alert-history`, `/home/alert-history/alert-details`, `/home/alert-details`; the same under `/home/profile` except the bare `alert-details`; and `/home/notification-screen/alert-details`. `alert-details` takes the alert id as `extra` (a String).

### Screens

| File (lines) | Kind | Shows and offers |
|---|---|---|
| `sos_screen.dart` (183) | Screen `SosScreen` | Title "Emergency". History icon. Info tooltip. Large red SOS circle. While the countdown runs: a looping animation; tapping it cancels. Emergency note field (required from the third alert inside the 5-minute window; checked when the circle is tapped). |
| `alert_history/alert_history_view.dart` (270) | Screen `AlertHistoryView` | Title "SOS history". Filter icon with a badge, export menu. Paged list grouped by day ("Today", "Yesterday", or the date). Tap opens details; the list refreshes silently on return. |
| `alert_history/widgets/alert_history_row.dart` (159) | Row | Sender name with "(account type / guard type)" unless the sender is me, the quoted message with "read more" (or "Emergency" when there is no message), location, time. |
| `alert_history/widgets/alert_history_filter_dialog.dart` (54) | Sheet | Date range (two years back up to today), apply, clear. |
| `alert_history/widgets/alert_history_shimmer.dart` (49), `widgets.dart` (3) | Loading placeholder, part file | |
| `alert_history/alert_details/alert_details_view.dart` (362) | Screen `AlertDetailsView`, reply dialog | Message, time, address, embedded map, "Open in Maps", "alert initiator" card, "responses (n)" list, "Reply" button for the company owner. Reply dialog: multi-line text, title hard-coded in English ("Response SOS Alert"). |
| `alert_history/alert_details/alert_details_sections.dart` (184) | Widgets `AlertDetailsSenderHeader`, `AlertDetailsResponseTile` | Sender header (name, account type) and one reply row. |
| `alert_history/alert_details/alert_details_map_preview.dart` (32) | Widget `AlertDetailsMapPreview` | Google map, height 196, zoom 14, one marker; zoom controls on; my-location button, map toolbar and compass off. |

Count: 3 screens, 1 sheet, 1 dialog.

### State and logic

- `logic/sos_bloc.dart` (252): `SosBloc`, a `HydratedBloc` that persists only `sosCountInWindow` and `windowStartMs`. It is provided for the whole app in `mobile/lib/bootstrap.dart`, created lazily the first time the SOS screen opens, and then stays alive until the app process ends. Events (`sos_event.dart`): `IsSos`, `StartSos`, `SendSos`, `StopSos`, `OnMessageChange`, `FetchCurrentLocation`, `WindowExpired`, `SosValidationError`. State (`sos_state.dart`): `status`, `fetchCurrentLocationStatus`, `isSos`, `message`, address parts, `coordinates`, `sosCountInWindow`, `windowStartMs`.
- `alert_history/logic/alert_history_bloc.dart` (124): `AlertHistoryBloc` (a `PaginationListBloc`). Events: `SilentRefreshAlertHistory`, `ExportAlertListEvent`, `ApplyAlertHistoryFilter`, `ClearAlertHistoryFilters`.
- `alert_history/alert_details/logic/alert_details_cubit.dart` (110): `AlertDetailsCubit`; loads on creation; `submitReply`.
- Models: `data/services/network/response/sos_history_response.dart` (`SosHistoryResponse`, `AlertResponse`), `Sender` in `data/model/notification_model.dart`, request `data/services/network/request/sos_alert.dart` (`SosAlertRequest {address, street, city, state, country, zipcode, coordinates, message}`).

### API

All through `GuardRepository`.

| ApiClient method | HTTP | Path | Notes |
|---|---|---|---|
| `sendSOSAlert` | POST | `/sos/send-alert` | Body: `SosAlertRequest`. `coordinates` is `[latitude, longitude]`. |
| `getSosHistory` | GET | `/sos/history` | Query: `page`, `limit`, `startDate`, `endDate`. |
| `getSosDetails` | GET | `/sos/details/<id>` | Alert with sender and replies. |
| `postSosResponse` | POST | `/sos/response` | Body: `sosId`, `message`. |
| (ExportService) | GET | `/sos/export` | Query: `startDate`, `endDate`, `exportType`. File prefix `sos-history`. |

External: Google Geocoding (reverse geocoding of the device position) through `location_provider_cubit.dart`; Google Maps SDK for the embedded map.

### Realtime

- Push type 1 `sosNotification` (new alert) and 18 `sosRespond` (reply). SOS pushes use a dedicated emergency notification channel with a custom sound (`emergency_alert`), set up in `presentation/logic/notification/notification_bloc.dart` (other area).
- The backend emits the socket event `sosAlert` (`{type: 'new', data}`). It is consumed by the home screen's `ActiveSosAlertsCubit`, not by this folder.
- The details screen has no live update of replies.

### Device capabilities used

- Accelerometer (`sensors_plus`) for the shake trigger.
- GPS position (location permission is checked at the entry buttons).
- Reverse geocoding.
- Embedded Google map.
- Launch of the external maps app: `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>`.
- Export download and open file.
- Date range picker.

### Rules worth knowing

Send flow:

1. Tap the SOS circle (or shake). `StartSos` sets the status to processing and starts a 5-second timer. Tapping again within the 5 seconds cancels (`StopSos`).
2. After 5 seconds the app reads the GPS position and reverse-geocodes it (`FetchCurrentLocation`). If that fails the alert is cancelled.
3. `SendSos` posts to `/sos/send-alert`. On success a success message is shown and `sosCountInWindow` goes up by one.

Repeat limit:

- The first tap starts a 5-minute window (`windowStartMs`). `WindowExpired` resets the count to 0.
- A note is mandatory when `sosCountInWindow > 1`, that is from the third alert inside the window. The server has the matching rule: a message is required when 2 or more alerts already exist in the last 5 minutes.
- The count and the window start are persisted, and the window timer is restored after an app restart.

Shake trigger:

- Acceleration magnitude above 15.0 counts as a shake; shakes closer than 500 ms are ignored; the count resets after 2000 ms without a shake; 2 shakes start the alert.
- It runs from any screen once the bloc exists (after the first visit to the SOS screen in that app session). It does not check the account type, check-in, or whether the user is still logged in.
- The on-screen info text says to shake "three times" and mentions an SMS. The code needs two shakes and sends no SMS.

Request and server rules:

- Server validation: `address` required, 2 to 255 characters; `country` required, 2 to 50; `message` at least 2 characters when present. If reverse geocoding returns no address or country the request fails with 422.
- Coordinates are sent and read back as `[latitude, longitude]`. Peer verification and the selfie upload use `[longitude, latitude]`.
- The shared request handler retries a request up to 3 times on a network connection error, which also applies to the send call.
- An API failure shows only the global error message; the bloc status stays at processing, because the handler swallows the error and returns null.
- When the server finds no recipients it stores nothing and still answers success.
- No server check that a guard is checked in was found in `sosAlertNotification` (UNVERIFIED for middleware outside that controller).

History and details:

- Server scope of the history: company owner and staff see all alerts of the company; a site supervisor sees their own alerts and alerts of assigned sites; a guard sees their own alerts and alerts of their site.
- The filter is a date range only. Export uses the same range.

Reply:

- The app shows "Reply" only to the company owner and only checks that the text is not empty.
- The server accepts replies from all account types in scope, requires 2 to 255 characters, and refuses a reply to one's own alert (`sos.creator_cannot_reply`).
- The app adds the reply to the list only when the response body parses as a reply object.

Differences from the product documentation (SOS):

- The doc lets company staff, site supervisors and guards reply (except to their own alert). Mobile offers Reply only to the company owner.
- The doc does not mention the shake trigger or the 5-second cancel window.
- The doc says a guard must be checked in to send. Mobile enforces it only at the two entry buttons, not for the shake trigger.

### Size

16 Dart files, 1,955 lines. Complexity: M. Few screens, but a timed send flow with a persisted rate window, a motion trigger, location and a map.

### Depends on

- `presentation/logic/location_provider/location_provider_cubit.dart` (`getCurrentLocationData`), `utils/permission_delegate.dart` (`LocationPermissionDelegate`); entry checks `sosLocationPermission` in `profile/widgets/profile_widgets.dart` and `locationPermission` in `home/security/widgets/widgets.dart`.
- `LocalStorageService` (`isGuardCheckIn`), `HomeBloc` (`isCheckIn`).
- `GuardRepository`, `ExportService`, `UserProfileBloc`.
- Components `FloatingTooltip`, `CustomAlertDialog`, `ReadMoreText`.
- Packages `sensors_plus`, `google_maps_flutter`, `url_launcher`, `hydrated_bloc`.
- Home area: `ActiveSosAlertsCubit` and the notification channel setup consume SOS events but live elsewhere.

---

## Summary of features in this area

Endpoints are distinct HTTP method and path pairs called by the feature, shared pickers and upload calls included. UI surfaces are screens, sheets and dialogs defined in the folder.

| # | Feature | Folder (under `mobile/lib/src/presentation/ui/`) | Accounts that can open it | UI surfaces | Endpoints | Dart files / lines | Device capabilities | Complexity |
|---|---|---|---|---|---|---|---|---|
| 1 | Task management (creator and reviewer side) | `profile/options/task` | Company owner; staff (`task_main_*`, `task_schedule_*` permissions, see section 1); site supervisor | 11 (3 screens, 3 sheets, 5 dialogs) | 16 | 20 / 6,777 | File picker, image, video and PDF viewers, export download | XL |
| 2 | My tasks (assignee side) | `tasks_logs` | Guard; site supervisor | 3 screens | 5 | 13 / 2,251 (379 dead) | Camera, file picker, viewers | M |
| 3 | Penalties, penalty options, task penalties | `profile/options/penalties` | Company owner; staff (`penalty_list`, `penalty_view`, `penalty_add`, `penalty_review`, `penalty_option_list`, `penalty_option_add`, `penalty_option_update`); site supervisor; guard (own penalties, read only) | 16 (8 screens, 3 sheets, 5 dialogs) plus the host screen | 18 | 31 / 5,699 | GPS, reverse geocoding, file picker, image preview, export download | L |
| 4 | Selfie requests | `profile/options/missed_selfie_actions` | Company owner; staff (`missed_selfie_list`, `missed_selfie_send`, `penalty_review`); site supervisor | 7 (2 screens, 2 sheets, 3 dialogs) | 9 | 9 / 3,080 | Image viewer, export download | L |
| 5 | Peer verification | `profile/options/peer_verification` | Company owner; staff (`peer_verification_list`, `peer_verification_add`, `peer_verification_update`, `peer_verification_close`, `peer_verification_view`); site supervisor; guard (assigned checks only) | 7 | 12 | 14 / 1,876 | Camera, GPS, image viewer | M |
| 6 | SOS | `sos` | Send: guard, site supervisor. History and details: all four (staff need `sos_list`). Reply: company owner. | 5 (3 screens, 1 sheet, 1 dialog) | 5 | 16 / 1,955 | Accelerometer, GPS, reverse geocoding, map, external maps app, export download | M |
| | Total | | | 49 | | 103 / 21,638 | | |

Shared building blocks to write once for the native apps (details in section 0.3): paged list with search and filter sheet, company time zone formatting, export download (Excel or PDF), presigned upload with thumbnail, permission lookup for staff, the revoke dialog (used by penalties, selfie requests, attendance approval and manual entry), and the three pickers (site, employee or site supervisor, penalty option).

---

## Open questions

Decisions are needed from the owner unless marked "technical".

Tasks

1. Task edit on mobile does not send `userType`, `siteSupervisorId`, `scheduleId`, `daysOfWeek` or `priority`, so the server refuses edits of daily and weekly tasks and of site supervisor tasks (read from the code; the web portal sends the full payload). Should the native apps send the full payload like the web? (technical, assumed yes)
2. The server has "turn a task off" (`PUT /task/update-task-status`). Mobile has no such action. Add it to the native apps?
3. The task list filter Active / Inactive sends `isActive`; the server reads `status`. Which is right? (technical)
4. The task-day filter "Incomplete" fails with a type cast error on mobile and "All" cannot clear a filter. Confirm the intended filter values for the native apps.
5. The site supervisor "Site" tab search box sends `search`, which the server ignores for that endpoint. Add server support or remove the box?
6. Title and description limits differ: mobile allows 500 and 500 characters; the server allows 100 and 1000. Which limits apply?
7. For daily and weekly tasks the date picker accepts the same start and end day; the server refuses it. Which is right?
8. Should a site supervisor see "Incomplete" task days of guards and act on them? Mobile never shows that status to site supervisors.
9. Should a penalty be applicable to a site supervisor's incomplete task day, and should "Waive" exist in the task screens? Today only "apply" is offered there.
10. "Extra task" for a site supervisor's task can never pass validation on mobile. Should extra tasks exist for site supervisor tasks?
11. After a company user edits a task, the list calls the guard-only endpoint `/task/get-scheduled-task` and gets HTTP 406. Confirm this call can be dropped. (technical)
12. Dead code (`tasks_logs/widgets/task_logs_item_view.dart`, `tasks_logs/logs/logic/*`, the standalone branch of `PenaltyListScreen`): confirm it is not ported.
13. The assignee update form cannot remove photos uploaded in an earlier attempt. Intended?

Penalties

14. Should a guard be able to export their penalties (the product documentation says yes, mobile hides it)?
15. Should the add and approve forms show the maximum allowed amount (the server has `GET /penalties/salary-limit/<guardId>`, mobile never calls it and hard-codes 99999.99)?
16. Should approved and rejected cases show who decided and when (mobile shows this only for revoked cases)?
17. Should the option "Others" be deactivatable (documentation says yes; mobile blocks edit and deactivate; the server does not lock it)?
18. A guard who taps a penalty notification is sent to `/home/notification-screen/attendance-info`, which is not a registered route. Where should a guard land? Also, notification types 43, 44 and 60 are never sent by the server: keep the handlers or drop them?
19. A revoke reason must contain at least one Latin letter, on mobile and on the server. A reason written only in Arabic, Hindi or Urdu is refused. Is that intended?
20. Guards have no "Task Penalties" list although the server allows it. Add it?
21. Tapping a task penalty row inside payroll review builds a route that does not exist. What should the tap do there? (technical)
22. `CompanyAttendanceHubScreen` lives in `profile/options/attendance/company` but only hosts the penalties list. Which inventory and which native module owns it? This file treats it as part of penalties.

Selfie requests

23. Send targets: should "Employee group" mean real employee groups (server `targetType` 2 with `groupIds`, as the documentation describes) or stay a multi-select of checked-in guards?
24. Approve and Reject exist only on the list card, not on the detail screen. Keep that, or add them to the detail screen?
25. Notification type 58 (`selfieReminderWarning`) is handled but never sent, and type 15 is shared by `attendanceAlert` and `selfieReminder`. Confirm how the native apps should tell them apart. (technical)

Peer verification

26. Is a note allowed together with a photo (mobile) or only when a photo cannot be taken (documentation)?
27. The employee list shortcut "start peer verification" is offered to company accounts but not to site supervisors. Intended?
28. The server allows "assign again" for a pending check; mobile offers it only for a failed one. Keep the mobile rule?

SOS

29. Who may reply to an alert? Mobile: company owner only. Documentation and server: company staff, site supervisors and guards as well, except the sender.
30. Shake to send: keep it? If yes, how many shakes (code 2, info text 3), only on the SOS screen or app-wide, and should it respect check-in and account type? The current trigger keeps running app-wide after the first visit to the SOS screen.
31. The info text mentions an SMS. No SMS is sent. Fix the text or add SMS?
32. Coordinates are sent as `[latitude, longitude]` for SOS and `[longitude, latitude]` elsewhere. Keep the SOS order for compatibility with stored data? (technical, assumed yes)
33. A failed send leaves the screen without a failure state, and a network error can retry the send up to 3 times. What should the native apps show, and should a send be retried automatically?
34. Should the server check that a guard is checked in before accepting an alert? No such check was found (UNVERIFIED outside `sosAlertNotification`).

General

35. Several strings are hard-coded in English and never translated (examples: "End date must be on or after start date", "Please select a schedule", "Select at least one day", "Amount must be between 0 and 99999.99", "No Status Available", "Response SOS Alert", "KWD", "One Time", the priority labels Low, Medium, High, Urgent). Confirm they get keys in all four languages in the native apps.
