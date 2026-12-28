# Inventory: Company operations, communications and public pages (Company and Site Management panels)

Area: what the Company owner (userType 3), its staff accounts (Company Role, userType 4) and Site Management (userType 6) see and do in the old web portal for incident reports, visitors (and the public visitor pass), tasks, notes, deliveries, assets, policies, complaints, feedback, support tickets, inbox chat, news, announcements, notifications, send notification, send email, CMS, SOS, and the public pages (legal pages, not-found, site root).

Source: Next.js portal `portal/` and API `backend/` at commit `ea341bfb`. Read on 2026-12-28.

This file says what exists, what it calls, who may use it and what is unusual. It does not transcribe JSX. Read the listed files for layout detail.

## How to read this file

- Portal paths are relative to `portal/src/`. Pages live under `app/[lng]/[webUser]/(mainLayout)/`, written below as `pages/...`. Routes are written without the prefix: `/visitor` means `/{lng}/company/visitor` (or `/{lng}/site/visitor`).
- `webUser` is `company` for Company (3) and Company Role (4), and `site` for Site Management (6). The Admin panel is in `docs/admin-web/`.
- Server calls live in `actions/*.ts` ("use server" functions that return `{status: 2, error, errorCode}` on failure). API paths come from `security/axios.ts` (`ADMIN_API_URL`) and are relative to the API base URL. Backend paths are relative to `backend/src/`.
- Account types (`UserType`): Admin 1, Sub Admin 2, Company 3, Company Role 4, Guard (employee) 5, Site Management 6, Site Supervisor 8.
- "Client gate" is what the portal checks (menu flag, route guard, button). "Server gate" is `JwtAuth([...types])` plus `checkUserPermissionMiddleware` on the route. "all-of" means every listed key is needed, "any-of" means one is enough. Keys in the server column apply to Company Role only.
- "Doc" is the owner's product documentation, `docs/product/maham-product-documentation.md`. Where it disagrees with code, code wins and the difference is listed under "Doc differences".
- UNVERIFIED marks something that could not be confirmed from code.
- Networking, encryption, tokens, uploads, sockets, push and i18n plumbing are in `docs/admin-web/01-portal-networking.md`. Admin versions of the shared screens are in `docs/admin-web/inventory-admin-comms.md` ("admin doc" below). This file lists only what differs for Company and Site Management where the admin doc already describes a screen.
- "Simplify" notes suggest ways to cut steps for an older, non-technical user without removing a feature.

## Facts that apply to every feature here

1. Client route guard. `helpers/routeConfiguration.ts` (`routeArray`) plus `context/MiddlewareProvider.tsx`. The path must match a `routeName` exactly. COMPANY (3), SITE_MANAGEMENT (6), SITE_SUPERVISOR (8) and ADMIN pass on user type alone. COMPANY_ROLE needs every `company` key of the entry unless it sets `differentMatch` (then any one). `/dashboard`, `/permission_denied` and `/google_authenticator` are always allowed. A failed check goes to `/permission_denied`. A path not in `routeArray` is denied for everyone.
2. Menu. `components/data/menuData.tsx`. The company menu shows every item to COMPANY and shows an item to COMPANY_ROLE when its flag's key is held. The Site Management menu is a fixed block (from about line 1941) with no per-item conditions. Flags in this area:

   | Flag / item | Company Role needs | Sub-items |
   |---|---|---|
   | `cmpIncidentReportList` | `incident_report_list` | Guard, Site Management, Site Supervisor, each with a pending badge |
   | `cmpVisitorList` | `visitor_list` | — |
   | `cmpTaskList` | `task_main_list` | `/task`, `/task/penalties` |
   | Notes (no flag) | always shown | "Company" always; Site, Site Supervisor, Guard need `employee_list_notes` |
   | `cmpDeliveryList` / `cmpDeliveryTypeList` | `delivery_list` / `delivery_type_list` | — |
   | `cmpAssetList` / `cmpAssetCategoryList` | `asset_list` / `asset_category_list` | — |
   | Policy (no flag) | always shown | "Create" needs `policy_create_list`, `policy_list` or `policy_List`; "Assigned" always |
   | News (no flag) | always shown | "Create" needs `news_create_list`; "Assigned" always |
   | Announcement (no flag) | always shown | "Create" needs `announcement_create_list`; "Assigned" always |
   | `cmpComplainList` | `complaint_list` | Guard, Site Management, Site Supervisor |
   | `cmpSosList` | `sos_list` | — |
   | Inbox | always (badge `chatUnreadCount`) | — |
   | `cmpSupportTicketAdmin` | always (`/support-ticket/admin`) | — |
   | `cmpSupportTicketManaged` | `supervisor_support_ticket_list` | Guard, Site Management, Site Supervisor |
   | `cmpSendNotificationList` | `company_send_notification_list` | — |
   | `cmpSendEmailList` | `company_send_email_list` or `company_send_email_add` | — |
   | `cmpCMSList` | `company_cms_page_view` | — |

   The company menu has no Feedbacks entry. Feedback is given from the user menu (section 5.2).
3. Server permission check. `checkUserPermissionMiddleware(map, useOrLogic)` (`middlewares/userPermission.ts`) checks only COMPANY_ROLE and SUB_ADMIN. COMPANY and SITE_MANAGEMENT pass any permission list once `JwtAuth` lets them in. Default all-of; `true` as second argument makes it any-of. Denied: HTTP 406 `permission.module_access_denied`; missing role: 401 `role.role_not_found`. A `JwtAuth` type denial is HTTP 406 with a hardcoded English message that lists the allowed role names ("Access denied. Required roles: [...] but your role is: ...").
4. The bypass flag. The middleware skips the check when `req.method === "GET"` and `req.query.isPermission === "true"`. Writes are not affected. In this area the portal sends the flag on drop-down lists: sites (`sitesList`), guards (`getGuardList`) in incident, task, asset, send-notification and send-email forms. Any Company Role can therefore read the full site and guard lists through those calls.
5. Permission catalogue. Of the keys in this area only `delivery_list`, `delivery_view`, `delivery_type_list`, `delivery_type_add` and `delivery_type_update` are in the code seeder (`utils/helper/permissionSeeder.ts`). All others live only in the database (`models/permissionModel.ts`). Key spellings to keep exactly: `incident_report_add_edit_responce` (typo), `policy_List` (capital L variant), `complaint_*` (not `complain_*`).
6. Time zone. Dates are meant to be in the company zone `attendanceTimezone`. Login returns it for COMPANY, COMPANY_ROLE, SITE_MANAGEMENT and SITE_SUPERVISOR at this commit (`controllers/user/authController.ts` about lines 168-192). `formatDateInTimezone(value, tz, fmt)` falls back to the browser zone when the zone is empty or invalid. The delivery screens fall back to `"UTC"` instead. Several server filters ignore the zone (named per feature).
7. Lists use `components/common/tables/DataTable.tsx` with server paging, page size 10 and a size selector unless noted. The "ID" column is a row number (Arabic digits in `ar`). Paged responses are `{data: [...], meta: {total, page, limit}}`. Several lists call `setTotal(response.meta.total)` without a guard, so a failed call throws in the browser (named per feature).
8. Forms use Formik with zod (`validation/validations.ts`, `createZodValidator`) or hand-written checks. Server validators are zod files under `utils/validations/**` wired with `validation("<name>")`; a failure returns 422 with `error: {"<field>": "<message>"}`. Confirmations use sweetalert2; messages use react-toastify; API errors go through `handleApiError`.
9. Uploads use `uploadS3File(files, folder)` (plumbing in `01-portal-networking.md` §7). Each feature lists its own count, type and size limits.
10. Exports. `exportType` 1 = Excel, 2 = PDF; the action returns an arraybuffer; the browser names the file. Plumbing in `01-portal-networking.md` §11.1.
11. Realtime. One socket client in `context/SocketProvider.tsx`. Every socket `notification` event invalidates `SIDEBAR_PENDING_COUNTS_QUERY_KEY` (menu badges). Named list keys are invalidated only for incident (`incident-reports-list`, types CREATED, SITE_RESPONSE, COMPANY_RESPONSE), complaint (`complain-list`), task (`task-list`, `taskdetail-list`, `taskdetails-list`) and support ticket notifications. Visitors, deliveries, assets, notes, news, policies and SOS lists do not refresh live.
12. Menu badges come from `todayAttendanceSummary` (`services/dashboardAttendanceSummaryService.ts`, the sidebar pending counts).
13. Site Management scope. Site Management is one account per site (the Doc also calls it "Client Company"). It sees its own site only, and in most modules only reads. The server scopes it by the account id (`siteManagementId` = the user id).
14. Hardcoded English is listed per feature. The new app needs en, ar, hi, ur.

---

## 1. Incident reports

Purpose: a written record of something that happened on a site. A guard, a site supervisor or Site Management files it. The company assigns the investigation and records a company response; the site records a site response.

### 1.1 Screens and files

| Route | Who | What it shows |
|---|---|---|
| `/incident-reports` | SM | SM's own reports (creator type 6). Company and Company Role are redirected to `/incident-reports/site-management`. |
| `/incident-reports/site` | SM | Same as above (SM's own list). Company is redirected to `/site-management`. |
| `/incident-reports/site-management` | 3, 4 | Reports filed by Site Management (creator 6). |
| `/incident-reports/site-supervisor` | 3, 4, 6 | Reports filed by site supervisors (creator 8). |
| `/incident-reports/guard` | 3, 4, 6 | Reports filed by guards (reportType GUARD). |

- Pages: `pages/incident-reports/page.tsx`, `site`, `site-management`, `site-supervisor`, `guard`.
- Components (`components/common/incident-report/`): `IncidentReportList.tsx` (about 1680 lines), `IncidentReportForm.tsx`, `IncidentReportResponse.tsx`, `incidentReportStatus.ts`, `incidentReportDocuments.tsx`; `lib/incidentReportResponseModel.ts`; `modals/AssignIncidentReportModal.tsx`, `modals/IncidentReportAssignHistoryModal.tsx`.
- Calls: `actions/incidentReportAction.ts`, `incidentReportPermissions.ts`, `incidentReportTypes.ts`.
- Backend: `routes/incidentReport/incidentReportRoutes.ts`, its controller, validators `addIncidentReportValidator`, `updateIncidentReportValidator`, `addCompanyIncidentResponseValidator` (site validator is the same shape), `assignIncidentReportValidator`.
- Route gate: each route is listed twice in `routeArray`: once for SM with no key, once for 3/4 with `incident_report_list`.

### 1.2 Who uses it

| Action | Company (3) | Company Role (4), client gate | Server gate (JwtAuth types; keys for 4) | Site Management (6) |
|---|---|---|---|---|
| List / details | all company reports | menu, route and page `incident_report_list` | list and `get-incident-report-details`: 3, 4, 6, 8, 5; `incident_report_list` | site-scoped lists |
| Export | yes | shown with list | `export-incident-reports`: 3, 4, 6, 8, 5; **no key** | yes |
| Assign / reassign | yes | `incident_report_assign` | `assign-incident-report`: 3, 4; `incident_report_assign` | no |
| Assignment history | yes | `incident_report_history` | `incident-assignment-history`: 3, 4, 6, 8; `incident_report_history` | no button |
| Company response add/edit | yes, unless assigned to SM | `incident_report_add_edit_responce` | 3, 4, 6; `incident_report_add_edit_responce` | when assigned to SM (as the company response) |
| Site response add/edit | no | no | 8, 6; none | only on reports assigned to it |
| Create / edit / delete | no (client shows edit/delete with `incident_report_edit` / `incident_report_delete`, server refuses) | same | add, update, delete: 6, 8, 5 | own reports while both statuses are pending |

List visibility on the server: COMPANY sees every company report. COMPANY_ROLE sees only reports assigned to them (`assignedTo`). SM and SS see by site scope. The export has no such scope for COMPANY_ROLE: it returns the whole company.

### 1.3 List

- Columns: ID; Site or Site Supervisor name (company side lists, SS list); Employee name (guard list); Title (cut at 30 characters); Incident type (localized); Assigned to ("Role - names" or "Site Management - names"); Date & time (`incidentDate`, "DD MMM YYYY, hh:mm A" in the company zone); Created at; Site status (guard and SS lists only); Company status; Actions.
- Statuses: pending, underInvestigation, close (`incidentReportStatus.ts`). `status` is the company side, `siteStatus` the site side.
- Filters: search (subject and description, server regex, not escaped); employee (`GuardSearchSelect`; hidden for COMPANY_ROLE without `employee_list` and on site-side creator lists); status (all, pending, underInvestigation, close; can come from `?status=`); date range (fromDate, toDate as YYYY-MM-DD in the company zone, but the server filters `createdAt` with server-local `setHours`, not the company zone, and not `incidentDate`); site (company side, not for SM; COMPANY_ROLE needs `site_list` or `site_supervisor_list`; `sitesList({isActive:"1", isPermission:true})`); site supervisor (SS list only; `siteSupervisorList` without the bypass flag).
- Request: GET `/incident-report/list-incident-reports` with `page, limit, search, guardId, siteId, siteSupervisorId, reportType` (creator type number), `status`, plus `companyId` or `siteId` as context. Sort `createdAt` desc on the server.
- Empty state: `incident_report.no_reports_found`; on error `load_failed`.
- "Add report" button only on SM's own list.
- Row actions:
  - View (eye): details with documents, both response threads.
  - Assign (UserPlus): not a site user, not yet assigned, not closed; COMPANY or COMPANY_ROLE with `incident_report_assign`.
  - History: not a site user; COMPANY or COMPANY_ROLE with `incident_report_history`.
  - Response add/edit: `canManageResponse` (company blocked while assigned to SM; COMPANY_ROLE needs `incident_report_add_edit_responce`; SM only on reports assigned to it).
  - Edit / Delete: SM on own reports while pending.
- Badges (`countPendingIncidentReports`): the company badge leaves out reports assigned to SM. SM's own badge counts its pending reports. SM's guard and SS badges count only reports assigned to that SM with `siteStatus` pending.

### 1.4 Export

- Excel and PDF. Sends `search, guardId, siteId, siteSupervisorId, reportType, fromDate, toDate` and a `lang` header. It does not send `status`.
- File name `incident-report-YYYYMMDDHHmmss.xlsx|pdf` (client and server agree).
- Columns: #, subject, incident type, description, guard name or site name, assigned to, created at, site status, company status. `incidentDate` is not exported.

### 1.5 Create and edit form (Site Management only)

| Field | Client | Server (`addIncidentReportValidator`) |
|---|---|---|
| Incident type | required; from GET `/incident-types/active` | valid ObjectId of an active type (`incident.type_required`, `type_invalid`, `type_not_found`) |
| Date | required, YYYY-MM-DD, not after today in the company zone | — |
| Time | required, HH:mm, not in the future | — |
| Subject | 2–200 | 2–200 (`validation.subject_min_length`, `subject_max_length`) |
| Description | 5–2000 | min 5, no max |
| Address | optional text | optional `{fullAddress, country}` |
| Latitude / longitude | both or neither, valid ranges | — |
| Attachments | max 5; png, jpg, jpeg, webp, pdf; 5 MB each; `uploadS3File(files, "document")` | document array |

- `incidentDate` (new, optional on the server) is sent as `moment.tz(date + time, companyZone).toISOString()`. The client always sends it. On edit it defaults to the stored `incidentDate`, else `createdAt`, else now. Server: optional string that must pass `Date.parse` (message "Invalid date and time", English only); stored as Date or null.
- The guard picker is commented out; the server ignores `guardId` for SM.
- Create holds a lock `lock:incident-report:create:{userId}`; a second save at once gets 409 `incident.Incident_create_in_progress`.
- Update (`updateIncidentReportValidator`): only the creator, and only while both latest actions are pending (`incident.Incident_cannot_be_updated_after_action_taken`). Sending a documents array replaces all documents; an empty array removes them.
- Delete: soft delete by the creator only. DELETE `/incident-report/delete-incident-report` with `incidentReportId` in body or query.
- `ADMIN_API_URL` also has `create-incident-report`, which has no backend route (dead).

### 1.6 Responses

- Fields: Action (underInvestigation or close; the client does not offer pending), Response text (client 5–1000; server min 2 `incident.Response_min_length`, no max), documents (max 5, 5 MB).
- Company: POST `add-company-incident-response` / `update-company-incident-response`. Site: POST `add-site-incident-response` / `update-site-incident-response`.
- Each response pushes a new entry and sets `status` (company) or `siteStatus` (site).
- Server rules: closed by the company returns `incident.Incident_closed_by_company`; a role assignment allows only the assigned role users (`incident.Assigned_role_response_only`); site response needs the report assigned to that SM (else 403 `error.unauthorized`) and is blocked once the company closed it. The server lets the company respond while the report is assigned to SM; the client hides the button.
- Notifications: a company response notifies SM, SS and the guard; a site response notifies the company and the guard.
- The server actions pre-check rules by fetching up to 500 reports. A report outside those 500 skips the pre-check (the server still checks).

### 1.7 Assignment

- Modal `AssignIncidentReportModal`: Type Role (4) or Site Management (6; hidden when SM filed the report). Role list GET `/common/roles-list?module=incident-reports` (roles holding `incident_report_list` and `incident_report_add_edit_responce`). Users GET `/common/role-users?module=incident-reports&roleId=` (multi-select). Site picker `sitesList` with the bypass flag. Notes optional.
- POST `/incident-report/assign-incident-report` body `incidentReportId, assignType (4|6), assignToRoleId, roleCode, assignToUserIds[], assignToSiteManagementId, assignmentNotes` (`assignIncidentReportValidator`).
- Reassign replaces the assignee. History is upserted in `IncidentAssignmentHistory` (ASSIGNED / REASSIGNED). Each assignee gets `INCIDENT_REPORT_ASSIGNED`.
- On success the client invalidates `incident-reports-list`, the sidebar counts and `todayAttendanceSummary`.
- History modal: GET `incident-assignment-history?incidentReportId=`.

### 1.8 Realtime

Socket types CREATED, SITE_RESPONSE and COMPANY_RESPONSE refresh `incident-reports-list`. ASSIGNED is not in the set, so a newly assigned Company Role does not see the report appear until reload (the badge does refresh).

### 1.9 Bugs and oddities

- Company Role export ignores both the permission and the assignment scope: any Company Role can download every company report.
- Edit and Delete buttons for 3/4 (keys `incident_report_edit`, `incident_report_delete`) can never succeed: the server allows only 6, 8, 5.
- Export leaves out the status filter the screen shows.
- Date filter is on `createdAt` in the server's zone, while the list shows `incidentDate` in the company zone.
- Response length rules differ (client 5–1000, server min 2, no max).
- Search is an unescaped regex.

### 1.10 Doc differences

- Doc lists seeded types Theft, Injury, Fire, Other; the admin doc found Injury, Fire, Other (seed UNVERIFIED).
- Doc says the site web form does not ask for an address; the form has an optional address and coordinates.
- Doc says export uses the same filters; status is not sent.
- Doc does not mention `incidentDate`.
- Doc: reminder and escalation job every 30 minutes, defaults 1440 and 2880 minutes (job not re-read here).
- Doc: staff see only reports assigned to them; true for the list, not for export.

### 1.11 Simplify

- One "Incidents" list with a "Filed by" choice (Employee, Site, Supervisor) instead of three menu items.
- One status column in words ("Waiting for site", "Being checked", "Closed").
- Put Assign, Reply and History behind one "Open" button on the details page.
- Show and filter by the incident date and time, not the save time.

---

## 2. Visitors and the public visitor pass

Purpose: a log of people who came to a site. Only a guard registers, checks in and checks out a visitor (mobile app). The web panels read, export and (company) delete.

### 2.1 Screens and files

- `pages/visitor/page.tsx` → `components/common/visitor/visitorList.tsx`; details `modals/visitorModel.tsx`; calls `actions/visitorAction.ts`.
- Public page `app/[lng]/visitor-pass/[id]/page.tsx`.
- Backend `routes/visitor/visitorRoutes.ts`, `controllers/visitor/visitorController.ts`.
- Route `/visitor`: 3, 4, 6; company key `visitor_list`.

### 2.2 Who uses it

| Endpoint | JwtAuth | Company Role key | Notes |
|---|---|---|---|
| GET `/visitor/get-visitors` | 4, 3, 5, 6, 8 | `visitor_list` | SM: own site |
| GET `/visitor/visitor-details/:id` | 4, 3, 5, 6, 8 | none | scoped by company or site |
| DELETE `/visitor/delete-visitor/:id` | 5, 4, 3, 8 (not SM) | `visitor_list` + `visitor_delete` | |
| GET `/visitor/scan-history/:id` | 5, 4, 3, 6, 8 | **none, and no company scope** | see bugs |
| GET `/visitor/export` | as list | `visitor_list` | |
| GET `/visitor/public/pass/:id` | none (public) | — | |
| add, update, scan | GUARD only | — | |

Site Management: read and export only; no delete; no site filter.

### 2.3 List

- Columns: ID; "Pass ID" (header hardcoded English); Guard name (link to guard); Site Management (link); Visitor name; Purpose (1 Visitor, 2 Meeting, 3 Delivery, 4 Interview, 5 Maintenance, 6 Other); Check-in; Check-out; Actions.
- Actions: View; Delete (not SM; COMPANY or COMPANY_ROLE with `visitor_delete`; Swal confirm).
- Filters: site (hidden for SM; COMPANY_ROLE needs `site_list`; `sitesList({})` without the bypass flag); employee (needs `employee_list`); date range on `checkIn` (server-local `setHours`); search on name, mobile, `vehicles.vehicleNo`, civilId, passportNumber, notes (unescaped regex).
- Export Excel/PDF, file `visitor-report-YYYYMMDDHHmmss.xlsx|pdf`. Server columns: pass ID, name, mobile, email, purpose, employee, site, check-in, check-out, civil ID, passport, vehicle numbers. Company zone. Empty result is refused with `visitor.visitor_data_not_found`.

### 2.4 Details modal

- Profile, identity (civil ID and passport numbers and their photos), vehicles (with photos), QR code (`DensePlainQRCode`, value = `visitorPassId` or `_id`; "Download" saves PNG `visitor-pass-{id}.png`), visit schedule (check-in, check-out, state completed / in progress / not started), scan history (checkpoint, scanned by) from `scan-history/:id`.
- Hardcoded English toasts: "QR Code element not found", "Failed to download QR code".

### 2.5 Public page `/{lng}/visitor-pass/{id}`

- No sign-in (middleware treats `/{lng}/visitor-pass` as a public prefix).
- GET `/visitor/public/pass/:id` accepts an ObjectId or a `visitorPassId` (`VS-YYMMDD-XXXXXX`). Returns name, email, mobile, checkIn, checkOut, visitorPassId, purpose, reason, hasVehicle, vehicles (with images), site, notes.
- Shows an Active/Expired badge (expired after check-out), the QR, purpose, site, visit window and vehicle photos. Times use browser-local `moment`, not the company zone.
- How visitors reach it: no email or SMS is sent. The link is inside the QR the mobile apps show to the guard/visitor:
  - Flutter app hardcodes `https://maham.elaunchinfotech.in/en/visitor-pass/{passId or id}` (development host).
  - Native apps build `https://<server site>/en/visitor-pass/{code}` from the API base URL (`android/core/.../visitor/VisitorRules.kt`), always `en`.
  - The web QR encodes only the bare pass id, not a URL.

### 2.6 Bugs and oddities

- SECURITY: `scan-history/:id` has no permission and no company check, and returns the full visitor record with civil ID and passport images. Any signed-in user of any company can read them by id or pass id.
- The public endpoint returns mobile and email to anyone holding the pass id.
- Flutter QR links point at the development host.
- List query key has `endDate` but not `startDate` (changing only the start date may show stale data).
- `setTotal(response.meta.total)` throws when the call fails.

### 2.7 Doc differences

- Doc field rules (guard form): name 2–255; civil ID 12 digits; passport 7–10; 1–2 photos per document; purpose 1–6, "Other" needs a reason; notes 2–255. Not re-checked here (guard-only).
- Doc: company owner always; staff need `visitor_list`, and `visitor_delete` to delete; Site Management sees its own site, read and export only. Matches code.

### 2.8 Simplify

- One list with a big "Today" view by default; search box that finds name, phone or car number.
- Show identity photos only after a "Show ID" tap.
- Make the QR on the web the same full link the apps use.

---

## 3. Tasks

Purpose: work given to one guard or one site supervisor, once, daily or weekly. The system creates one record per working day ("scheduled task" or "day"); the assignee updates each day in the app; the creator approves, moves or cancels days.

### 3.1 Screens and files

| Route | Gate | Component |
|---|---|---|
| `/task` | 3, 4, 6; `task_main_list` | `components/common/task/TaskList.tsx` |
| `/task-details?id=` | `task_main_list` + `task_scheduled_list` | `components/common/task/guardTaskDetails.tsx` (exports `TaskDetailsList`) |
| `/task/penalties` | `penalty_list` | covered by the time and money inventory |
| `/site-task` | not in `routeArray` (blocked for all) | `TaskDetail.tsx` |
| `/guard-task` | SM only | `TaskDetail.tsx` |

- Modals: `modals/TaskModal.tsx` (add/edit, about 1565 lines), `modals/TaskDetailsModal.tsx` (one day, about 1510 lines), `modals/TaskPerformModal.tsx` (assignee update, used only by `TaskDetail.tsx`), `modals/IncompleteTaskPenaltyDecisionModal.tsx`.
- Calls `actions/taskAction.ts`. Backend `routes/task/taskRouter.ts`, `controllers/task/taskController.ts`, `utils/validations/task/taskValidator.ts`.
- `/site-task` and `/guard-task` are dead: nothing links to them, and `/site-task` is blocked.

### 3.2 Who uses it

Server: `companyTaskActors` = 3, 4, 6, 8 for the company endpoints.

| Endpoint | Company Role key (server) | Client gate |
|---|---|---|
| GET `/task/get-task` | `task_main_list` | route |
| POST `/task/task-add-update` (add and edit) | in controller `checkUserPermission`: `task_main_list` + `task_main_add` (add) or + `task_main_update` (edit) | Add button `task_main_add`; Edit `task_main_update` |
| DELETE `/task/delete-task?_id=` | `task_main_list` + `task_main_delete` | `task_main_delete` |
| GET `/task/get-task-details` | `task_main_list` + `task_scheduled_list` | "Task details" button `task_scheduled_list` |
| DELETE `/task/delete-scheduled-task?_id=` | `task_main_list` + `task_scheduled_list` + `task_scheduled_delete` | COMPANY, or role with `task_scheduled_delete` (SM hidden) |
| GET `/task/active-schedules?guardId=` | none | form |
| POST `/task/approve-scheduled-task` | none (controller notifies supervisors with `task_scheduled_list`) | creator rules, see 3.5 |
| PUT `/task/update-task-status` | none | creator only |
| GET `/task/export-task-summary`, `/task/export-scheduled-task-detail` | none | shown with the list |
| GET `/task/incomplete-task-penalties`, POST `.../revoke` | `penalty_list`; revoke 3, 4 `penalty_review` | penalties inventory |
| `get-scheduled-task`, `schedule-task-details`, `guard/update-task` | GUARD and SITE_SUPERVISOR only | — |

Ownership (server): only the creator can edit (`auth.unauthorized_access`, HTTP 422), delete (same) or switch a task off (`task.only_creator_can_update_status`, 403). The client hides Edit and Delete when `createdBy` is someone else.

Site Management: creates tasks for guards and site supervisors on its site (`task.site_cannot_create_task_for_itself` if it picks itself); list scoped to its site (`siteManagementId` = SM, plus tasks of supervisors assigned to the site). SM's task menu badge is always 0.

### 3.3 Task list (`/task`)

- Workforce tabs: Employee / Site Supervisor (shown for 3, 4, 6, 2), sent as `userType` 5 or 8.
- Filters: site (not SM; bypass flag), status (`isActive` 1 active / 2 inactive), type (1 Daily, 2 Weekly, 3 One-time), "pending approval" (sends `pendingApproval=0`), date range (overlap with the task's start–end, computed in the company zone on the server). Search on title and assignee name; `createdBy` filter on creator name exists on the server.
- Sort: `createdAt` desc (or latest pending approval first with the pending filter).
- Columns: ID; Assignee (guard or SS); Assignee type; Type; Title; Priority (1 Low, 2 Medium, 3 High, 4 Urgent); Start; End; Status (a toggle only for the creator while active; Swal confirm; PUT `update-task-status {taskId}`; turning off is permanent and cancels pending, in-progress and rescheduled days); Created at (tooltip "created by"); Sub tasks (`scheduledTaskCount`); Actions.
- Actions: View; Edit (task active, assignee active, end date today or later in the company zone, not a one-time task that has started, creator only, COMPANY/SM or role with `task_main_update`); Delete (creator only, no day started, COMPANY/SM or role with `task_main_delete`); Task details (with a pending-approval badge; `task_scheduled_list`).
- Export: Excel/PDF `task-summary-report-YYYYMMDDHHmmss.xlsx|pdf`.

### 3.4 Task form (`TaskModal`)

| Field | Client (`taskAddValidationSchema`) | Server (`taskCreteAndUpdateValidator` + controller) |
|---|---|---|
| Assignee type | Employee (5) or Site Supervisor (8); locked on edit | `userType` 5 or 8, default 5 |
| Guard / Site Supervisor | required; guards `getGuardList({isActive:"1", isPermission:true, activeScheduleOnly:"1"})`; SS `siteSupervisorList({isActive:"1", page:1, limit:500})` | `guardId` or `siteSupervisorId` required; must be active, same company, with an active schedule covering the dates |
| Schedule | from GET `active-schedules?guardId=`; locked on edit | `scheduleId` required unless one-time (server picks the covering schedule) |
| Type | Daily, Weekly, One-time; locked on edit | required |
| Title | 5–100 | 5–100 |
| Start date | required | not in the past (company zone); inside one schedule; not on leave, holiday or week-off; today allowed during the shift and the auto-checkout grace |
| End date | required for daily/weekly; one-time sends none | after start; same day rules |
| Days of week | weekly only; unique 0–6, at least 1 | — |
| Priority | default Medium (2) | default Medium |
| Description | 10–1000 | 10–1000 |
| Attachments | max 5; png, jpg, jpeg, webp, pdf; 5 MB each and 5 MB in total | document array |

- On edit, type, assignee type, assignee and schedule are kept by the server whatever is sent; one-time dates are also fixed.
- Messages seen: `task.guard_unavailable_on_task_date`, `task.inactive_task_cannot_be_updated`, `task.delete_scheduled_task_first`.

### 3.5 Task details (`/task-details?id=`)

- Columns: ID; Employee or Site Supervisor; Type; Start; End; Status (pending, in progress, complete, canceled, rescheduled); Approval status (pending, approved); Task penalty; Actions.
- Filters: status (the five plus "incomplete"), approval status, search. Export Excel/PDF `task-detail-report-YYYYMMDDHHmmss.xlsx|pdf` with the same filters.
- Row actions: View (opens `TaskDetailsModal`); on an incomplete day "Add penalty" and "Add task" (penalty part in the penalties inventory); Delete day (COMPANY or role with `task_scheduled_delete`; Swal confirm).
- `TaskDetailsModal` (one day): attempt history, documents, who created it, skip reason, "rescheduled from".
  - Approve: only the creator, latest attempt completed and approval pending. POST `approve-scheduled-task {scheduledTaskId, isApproved}`.
  - Move a completed day (reschedule): creator only; reason 10–250 and new date (YYYY-MM-DD, not in the past, inside the schedule).
  - Move a skipped day: 3, 4, 2, 6, 8.
  - Cancel a skipped day (`cancelSkipped: true`): COMPANY, SS, Sub Admin, or SM / Company Role when they created the task.
  - Server agrees (`task.only_creator_can_approve`, `task.cannot_cancel_skipped_task`, `task.cannot_reschedule_task`, `task.reschedule_date_required`, `task.task_already_approved_rejected`, `task.not_completed_cannot_approve`).
- Back button goes to `/task?userType=5` for SM, `/task` for others.

### 3.6 Realtime

Task notifications refresh `task-list`, `taskdetail-list` and `taskdetails-list`. Status changes by the assignee notify the company and every Company Role holding `task_scheduled_list`.

### 3.7 Bugs and oddities

- The list sends the date filter as `Date.toString()` text; the export sends YYYY-MM-DD. The server parses both, but the text form depends on the browser zone.
- Approve, export, active-schedules and status endpoints have no permission middleware: any Company Role can call them.
- SM can delete a single day on the server but the button is hidden for SM.
- Attachment total limit 5 MB (all files together) is client-only.
- `TaskDetail.tsx`, `TaskPerformModal.tsx`, `/site-task`, `/guard-task`: dead code in the web panels.

### 3.8 Doc differences

- Doc 2.4: only the creator edits, changes status or deletes. Matches the server.
- Doc says a Site Supervisor creates tasks (mobile); not in these panels.
- Doc's reminder job and payroll rules for incomplete days were not re-read (penalties inventory).

### 3.9 Simplify

- A three-step "New task" (Who → What → When) with the schedule picked automatically when there is one.
- On the task list, one "Needs your approval" box at the top instead of a filter and badge.
- One "Done / Redo on another day" pair of big buttons on a completed day.

---

## 4. Notes, deliveries, assets and policies

### 4.1 Notes

Purpose: short records with a title, text and files, written by one account. Each account type writes its own notes; the company also reads notes written at its sites.

Screens and files: `pages/notes/page.tsx` (redirects SM to `/notes/site`, Company and Company Role to `/notes/company`, others to `/notes/guard`), `pages/notes/{company,site,site-supervisor,guard}/page.tsx` → `components/common/notes/NotesList.tsx` with `noteApiUserType` 3, 6, 8, 5; `NoteFormModal.tsx`. Calls in `actions/authAction.ts` (`getNotesApi`, `addNoteApi`, `deleteNoteApi`). Backend `routes/note/noteRoutes.ts`, `controllers/note/noteController.ts`, `utils/validations/note/noteValidator.ts`.

| Route | Company / Company Role | Site Management |
|---|---|---|
| `/notes/company` | Company notes (written by the owner or any Company Role); add, edit/delete own | blocked (route 1, 2, 3, 4) |
| `/notes/site` | read notes written by Site Management accounts | SM's own notes; add, edit/delete own |
| `/notes/site-supervisor` | read | notes by supervisors of this site; read |
| `/notes/guard` | read | notes by guards of this site; read |

Gates:
- Client: routes need `employee_list_notes` for COMPANY_ROLE (all four lists); the list query is disabled for a role without it. The menu always shows "Company" notes to every Company Role.
- Server: all three endpoints accept 5, 6, 8, 3, 1, 2, 4 with **no permission middleware**.
- Scope: Company and Company Role see notes with `createdByType` 3 or 4 of their company; SM sees its own (`siteManagementId`); a type filter switches the writer type inside the company or site.

List: columns ID, Writer name (hidden on SM's own list), Title, Description, Created at, Action (View; Edit and Delete only for the writer). Search on title and description (escaped). Sort `createdAt` desc. No date or writer filter.

Form:

| Field | Client (`NoteFormModalValidationSchema`) | Server (`noteCreteAndUpdateValidator`) |
|---|---|---|
| Title | required, 2–200 | 1–255 |
| Description | required, 5–2000 | optional |
| Attachments | max 5; 5 MB each; `uploadS3File(files, "document")` | document array |

API: GET `/note/get-notes?page&limit&search&userType`; POST `/note/note-add-update` body `title, description, noteType, createdByType, createdById, document[], isDeleted, siteId?, companyId?, noteId?` (edit); DELETE `/note/delete-note?noteId=`. On a failed save the client deletes newly uploaded files from S3.

Bugs and oddities:
- A Company Role without `employee_list_notes` sees the "Company" menu item and gets "permission denied".
- The server lets any Company Role read every note list of the company through the API.
- The client sends `createdById` and `createdByType`; the server uses the token instead (UNVERIFIED that it ignores them in every branch).

Simplify: one Notes screen with a "Written by" dropdown (Me, Company, Site, Supervisors, Employees); "Add note" always on top.

### 4.2 Deliveries

Purpose: a record of a parcel at a site. A guard reports a walk-in parcel, or Site Management asks guards to watch for an expected parcel. Only Site Management approves and closes. Company and Company Role only read.

Screens and files: `pages/delivery/page.tsx` → `components/common/delivery/DeliveryList.tsx`, `DeliveryDetailModal.tsx`, `DeliveryHistoryTimeline.tsx`, `DeliveryFormModal.tsx`, `deliveryLabels.ts`; `pages/delivery/types/page.tsx` → `DeliveryTypeList.tsx`, `modals/DeliveryTypeModal.tsx`; calls `actions/deliveryAction.ts`, types `actions/deliveryTypes.ts`. Backend `routes/delivery/deliveryRoutes.ts`, `controllers/delivery/deliveryController.ts`, `deliveryTypeController.ts`, `utils/validations/delivery/deliveryValidator.ts` (and its type-title schema).

Statuses: Waiting for guard 1, Expected 2 (a guard accepted), Received 3, Approved 4, Completed (shown "Closed") 5. Origin: Walk-in 1, Expected 2. Activity actions: created, accepted, reminded, received, approved, completed, assigned.

Flow: SM creates → Waiting for guard → guard accepts → Expected (30-minute reminder clock starts) → guard marks Received (comment and at least 1 file) → SM approves (comment required) → SM closes (from Received or Approved; comment optional). A guard walk-in starts at Received. A guard can hand an expected delivery to another guard (`/delivery/assign`). No reject.

| Endpoint | JwtAuth | Company Role key |
|---|---|---|
| GET `/delivery/list` | 3, 4, 6, 8, 5 | `delivery_list` |
| GET `/delivery/details` | 3, 4, 6, 8, 5 | `delivery_view` |
| POST `/delivery/create` | 5, 6 | — |
| POST `/delivery/review` (approve), `/delivery/close` | 6 | — |
| POST `/delivery/accept`, `/received`, `/assign` | 5 | — |
| GET `/delivery/types` | 3, 4, 6, 8, 5 | any-of `delivery_type_list`, `delivery_list`, `delivery_type_add` |
| POST `/delivery/types` | 3, 4 | `delivery_type_add` |
| PUT `/delivery/types`, PATCH `/delivery/types/status` | 3, 4 | `delivery_type_update` |

Client gates: route `/delivery` 3, 4, 6 with `delivery_list`; `/delivery/types` 3, 4 with `delivery_type_list`. View button needs `delivery_view` for a role. Create button SM only.

List:
- Columns (company): Origin, Site, Kind (type), Status (badge), Comment (2 lines), Guard, Actions (View). SM: same without the leading Site column and with Site at the end.
- Filters: site (Company, Company Role, SS; `sitesList({page:1, limit:500, isActive:"1"})` without the bypass flag, so a role without `site_list` gets an empty list), kind (active types, limit 200), status (5 values), date range (`createdAt`, YYYY-MM-DD in the company zone; server also company zone), search (comment only, escaped).
- Server: sort `createdAt` desc; `limit` capped at 100. No export.

Create form (SM; `DeliveryFormModal`):

| Field | Client | Server |
|---|---|---|
| Kind | required, active type | `deliveryType` must be a valid type (`delivery.type_invalid`) |
| Expected date and time | required for SM; must be in the future in the company zone; picker starts at today | ISO datetime; must be in the future in the company zone (`delivery.expected_past`) |
| Comment | required; `maxLength` 2000 | optional in the validator, required in the controller (`delivery.comment_required`); max 2000 |
| Files | required, 1–5; png, jpg, jpeg, webp, pdf, doc, docx; 5 MB each; `uploadS3File(files, "document")` | max 5; required in the controller (`delivery.attachment_required`); file must sit under the company's upload folder (`delivery.file_not_allowed`); size required; server size limit larger (Doc: 25 MB) |

POST `/delivery/create {deliveryType, comment, expectedAt, documents[]}`. Success toast is the server message; the list refetches.

Details modal (`DeliveryDetailModal`): origin, type, status, comment, files, history timeline. SM: "Approve" when Received (handling comment required, 1–2000; POST `/delivery/review {deliveryId, action:"approve", comment}`), "Close" when Received or Approved (comment optional; POST `/delivery/close`).

Delivery types (`/delivery/types`, Company and Company Role): columns ID, Type name (current language), Status (toggle with confirm; needs `delivery_type_update`), Action (Edit). Add needs `delivery_type_add`. Form: name in en, hi, ar, ur, all required, each 2–50, letters and digits with space `.` `_` `-`, must contain a letter (client and server).

Realtime and notices: the server notifies Site Management on accept and received, and the guard on approve and close. The list does not refresh live.

Bugs and oddities:
- If the company zone is missing the delivery screens fall back to `"UTC"`, not the browser zone (other screens use the browser zone).
- The site filter calls without the bypass flag (inconsistent with other screens).

Doc differences: Doc says comment and files are required on create; the zod validator marks them optional but the controller enforces them (same result). Doc lists web size limit 5 MB and server 25 MB: matches.

Simplify: show deliveries as cards with one big next-step button for SM ("Approve", "Close"); company sees a read-only list with a "Waiting" count.

### 4.3 Assets

Purpose: company equipment (radios, uniforms...) with its holder. The company gives assets to a site (to its site supervisor), a supervisor hands them to a guard, and they come back.

Screens and files: `pages/assets/list/page.tsx` → `components/common/assets/AssetsList.tsx`, `AssetActionButtons.tsx`, `assetPresentation.ts`; `pages/assets/details/page.tsx?id=` → `AssetsDetails.tsx`, `AssetHistoryTimeline.tsx`; `pages/assets/categories/page.tsx` → `AssetCategoryList.tsx`; modals `AssetFormModal.tsx`, `AssignAssetsModal.tsx`, `ReturnAssetModal.tsx`, `AssetHistoryModal.tsx`, `AssetCategoryModal.tsx`; calls `actions/assetAction.ts`. Backend `routes/asset/assetRoutes.ts`, `utils/validations/asset/assetValidator.ts`, `assetCategoryValidator.ts`.

Values: status Available 1, With site 3, With guard 4. Condition Good 1, Fair 2, Damaged 3, Lost 4. Active 1 / inactive.

| Endpoint | JwtAuth | Company Role key |
|---|---|---|
| GET `/assets` | 3, 4, 8, 6, 5 | `asset_list` |
| GET `/assets/:id` | 3, 4, 8, 6, 5 | `asset_view` |
| POST `/assets` | 3, 4 | `asset_add` |
| PUT `/assets/:id` | 3, 4 | `asset_update` |
| PATCH `/assets/:id/status` | 3, 4, 8 | `asset_update` |
| DELETE `/assets/:id` | 3, 4 | `asset_delete` |
| POST `/assets/assignments` | 3, 4, 8 | `asset_assign` |
| POST `/assets/:id/return`, `/assets/:id/reassign-guard` | 3, 4, 8, 5 | `asset_assign` |
| GET `/assets/categories` | 3, 4, 8, 6, 5 | any-of `asset_category_list`, `asset_list`, `asset_add` |
| POST `/assets/categories` | 3, 4 | `asset_category_add` |
| PUT `/assets/categories`, PATCH `/assets/categories/status` | 3, 4 | `asset_category_update` |

Client routes: `/assets/list` 3, 4, 6 `asset_list`; `/assets/details` `asset_list` + `asset_view`; `/assets/categories` 3, 4 `asset_category_list`. Site Management reads only (view details and history).

List:
- Columns: ID, Serial number, Name, Category, Status, Condition, Current holder, Site (hidden for SM), Active (toggle only when Available; needs `asset_update`), Action.
- Actions: View details (`asset_view`), History, Edit (`asset_update`), Assign (Available; `asset_assign`), Return (with site or guard; `asset_assign`), Reassign (`asset_assign`), Active toggle, Delete (Available only; `asset_delete`; confirm).
- Filters: status, category, condition, site (company; role needs `site_list`), search on name.

Form (`AssetFormModal`, `createAssetValidationSchema`): name 2–50 (letters, digits, space `.` `_` `-`); serial number 2–50 (letters, digits `.` `_` `-` `/`); category required; condition required, default Good; description up to 255; photos up to 5, png/jpg/jpeg/webp, 5 MB each, upload folder `asset`. Client and server limits agree.

Assign (`AssignAssetsModal`): the company picks a target "Supervisor" or "Employee" (`assignTarget`), then a site (`sitesList` with bypass flag), then the person: a site supervisor of that site (level 1 "company to site") or a guard of that site (level 2 "site to guard", sent without `toSiteId`). One or more available assets (or assets already at that site), notes up to 255. A site supervisor (type 8) assigns only to guards. POST `/assets/assignments {level, toSiteId, toUserId, assetIds[], notes}`. Return: `{notes, returnTo: company|site}`. Reassign guard: `{fromGuardId, toGuardId}`.

Categories: title 2–50 (letters, digits, space `.` `-` `_`), unique case-insensitive; active toggle. Category search is an unescaped regex.

Simplify: one "Give to…" button that asks "Which site?" then "Which person?"; show history on the details page by default; hide serial-number format rules behind a friendly message.

### 4.4 Policies (company side)

Purpose: company rules sent to staff, Site Management, supervisors or employees. Same model and form as the admin version (admin doc §5).

- `/policy`: shows the management table (`PolicyCreateList`) for COMPANY, or a role with `policy_create_list`, `policy_list` or `policy_List`; otherwise the "assigned to me" cards (`PolicyAssignList`). SM always sees the assigned cards (read-only). `/policy/create`, `/policy/assign` as in the menu.
- Company targets: Company (= company staff roles; there is no owner checkbox for a company sender), Site Management, Site Supervisor, Employee. These mean every such account in this company; there is no site or person picker.
- Client keys: add `add_policy`, edit `edit_policy`, delete `delete_policy`, status `policy_status` or `status_policy`.
- Server (`routes/policy/policyRouter.ts`): add-update 1–4, any-of `add_policy`, `edit_policy`; delete `delete_policy`; status any-of `policy_status`, `status_policy`; list 1–4, 6, 8, 5. Policy templates GET allows 1, 2, 3, 4, 5, 8 (not SM).
- Push `POLICY_CREATED` uses the same recipient resolver the admin doc flags (no branch for Site Management, English text); UNVERIFIED for company senders.

Simplify: as admin doc; for SM show policies as a plain reading list with "New" marks.

---

## 5. Complaints and feedback

### 5.1 Complaints

Purpose: an employee, a site supervisor or Site Management raises a problem with the company. The company owner approves and assigns it; the assignee replies and sets the work status.

Screens and files:

| Route | Company / Company Role | Site Management |
|---|---|---|
| `/complain` | redirects to `/complain/site-management` | redirects to `/complain/site` |
| `/complain/site` | redirected away | SM's own complaints (`listScope="own"`); add, edit, delete while pending review |
| `/complain/site-management` | complaints filed by SM accounts | blocked (route 3, 4) |
| `/complain/site-supervisor` | complaints filed by supervisors | SS complaints assigned to this site (`listScope="assigned"`) |
| `/complain/guard` | complaints filed by guards | guard complaints assigned to this site |
| `/complain/details?id=` | details, history | details, history |

Components `components/common/complain/ComplainList.tsx` (about 1070 lines), `ComplainDetails.tsx`, `ComplainHistoryTimeline*.tsx`; `helpers/complainHelper.ts`; modals `ComplainModal.tsx` (add/edit), `ComplainReplayModal.tsx` (reply), `ApproveComplainModal.tsx` (approve and reassign), `ComplainHistoryModal.tsx`; calls `actions/complainAction.ts`. Backend `routes/complain/complainRoutes.ts`, `controllers/complain/complainController.ts`, `utils/validations/complain/complainValidator.ts`, `routes/common/*` for role lists.

Values: work status Pending 0, In progress 1, Resolved 2, Closed 3. Review status Pending review, Approved, Escalated. Priority Low, Medium, High, Urgent (default Medium). Number `COM_n`.

| Endpoint | JwtAuth | Company Role key |
|---|---|---|
| GET `/complain/get-complain` | 3, 4, 6, 8, 5 | `complaint_list` |
| GET `/complain/get-complain-one-details` | 3, 4, 6, 8, 5 | `complaint_list` + `complaint_view_details` |
| POST `/complain/add-complain`, PUT `/update-complain` | 6, 8, 5 | — |
| DELETE `/complain/delete-complain` | 3, 4, 6, 8, 5 | `complaint_list` + `complaint_delete` |
| PUT `/complain/update-complain-status` (reply) | 3, 4, 6, 8 | `complaint_list` + `complaint_reply` |
| PUT `/complain/approve-complain` | 3 only | — |
| PUT `/complain/reassign-complain` | 3, 4 | `complaint_list` + `complaint_reply` |
| GET `/complain/export-complain` | 3, 4, 8 (not SM) | `complaint_list` |
| GET `/common/roles-list?module=complain&listType=target|assign`, `/common/role-users` | see admin doc | — |

Client gates: routes `/complain` 3, 4, 6 `complaint_list`; `/complain/details` `complaint_list` + `complaint_view_details`. Row actions: Approve / Reassign (green) when the server sets `canApprove`; Reply (`canShowComplainReplyButton`: not resolved or closed, not pending review; COMPANY only when escalated with no assignee (`isCompanyComplainViewOnly`); role per assignment); View (`complaint_view_details`); History (`complaint_view_details` or `complaint_reply`). SM: own list View, History, Edit (pending review); assigned lists Reply and View.

Server scope (Doc, matches code paths read): the owner sees every company complaint; a Company Role sees complaints assigned to their role or to them by name.

List:
- Columns: ID; Filer name (company side; link); Subject; Priority; Description; Assigned to (company side); Review status (company side); Status; Created at; Actions.
- Filters: work status (all, pending, in progress, resolved, closed), priority, review status (all, pending, approved, escalated; Company owner only), site (company; role needs `site_list`; `sitesList({})` without the bypass flag), date range, search.
- Export Excel/PDF, file `complain-site-report-*` or `complain-employee-report-*` + `YYYYMMDDHHmmss.xlsx|pdf`. Hidden for SM on site-side lists, but shown on SM's guard list.
- "Add complaint" for SM (and SS) on own lists only.

Forms:

| Field | Client | Server |
|---|---|---|
| Subject | 5–100, only `a-zA-Z0-9` and spaces (`ComplainValidationSchema`) | 2–50, any letters, digits and spaces (`complainValidator`) |
| Description | 5–500 | 5–255 |
| Priority | default Medium | valid priority |
| Requested role | required only for guard and SS (not for SM) | optional string |
| Files | images (jpg, jpeg, png, webp) and video (mp4, mov, avi); image 5 MB, video 30 MB; up to 5 | documents |
| Reply status | In progress or Resolved | valid status |
| Reply text | max 500 (`ComplainReplyValidationSchema`) | 2–255 when given |
| Approve / reassign | assign type (role, site supervisor, Site Management), role and users, notes | `assignType`, `assignTo`, `assignToUserIds[]`, `assignmentNotes` (no length limit) |

Realtime: complaint notifications refresh `complain-list`.

Bugs and oddities:
- Client and server subject and description rules disagree: an Arabic subject is blocked by the client; a 60-character subject or a 300-character description passes the client and fails on the server.
- Reply text: client allows 500, server 255.
- SM sees Export on the guard list, but the server refuses SM (JwtAuth 3, 4, 8).
- Hardcoded English fallbacks "Error downloading Excel", "Error downloading PDF", "Report downloaded successfully".

Doc differences:
- Doc: reassign by the owner or a Company Role whose role is CEO. The route allows any Company Role with `complaint_list` + `complaint_reply` (CEO check inside the controller is UNVERIFIED).
- Doc lists a review-status filter for the panel; the web shows it to the owner only, not to staff.
- Doc: reminder job every 30 minutes, defaults 1440 / 2880 minutes, escalation to the CEO role.

Simplify: one complaint list with "Filed by" choice; one plain status ("Waiting for owner", "With Ali", "Resolved"); "Approve and give to…" in one step.

### 5.2 Feedback

- The feedback list (`/feedbacks*`) is admin-only (1, 2; `feedback_list`). Company, Company Role and Site Management never see feedback lists.
- Every non-admin user (Company, Company Role, SM, Sub Admin) has "Give feedback" in the user menu (`components/layout/userMenu.tsx` → `modals/GiveFeedbackModal.tsx`).
- Form: Topic (Feature, Suggestion, Bug, Other), Rating (five faces: Very bad to Excellent), Description (required, no length limit found). `createdByType` is fixed from the user type.
- POST `/feedback/add-feedback {createdByType, topic, rating, description}`. JwtAuth 5, 6, 8, 3, 2, 4. No server validator.
- Hardcoded English fallbacks for every label (`tl(t, key, "…")`).

Simplify: keep it in the user menu; one tap on a face then an optional text box.

---

## 6. Support tickets, inbox and chat (differences from admin)

### 6.1 Support tickets

The admin version is admin doc §6. Below is everything that differs for Company, Company Role and Site Management.

Ticket paths in these panels:

| Route | Who | Component | What |
|---|---|---|---|
| `/support-ticket/admin` | 3, 4 (no key) | `support-ticket/Company/AdminSupportTicketList.tsx` | tickets the company (owner and staff) raised to Admin (`userType: "3,4"`) |
| `/support-ticket/site-management` | 3, 4; `supervisor_support_ticket_list` | `Company/SiteSupportTicketList.tsx` (`ticketUserType` 6) | tickets from Site Management accounts |
| `/support-ticket/site-supervisor` | 3, 4: same as above with type 8; 6: `Site/CompanySupportTicketList.tsx` with `listScope="assigned"` | | SS tickets |
| `/support-ticket/guard` | 3, 4; `supervisor_support_ticket_list` | `Company/GuardSupportTicketList.tsx` (`userType: "5"`) | guard tickets |
| `/support-ticket/site` | 3, 4 | redirect to `/support-ticket/site-management` | legacy |
| `/support-ticket/company` | 6 only | `Site/CompanySupportTicketList.tsx` (`listScope="own"`, creator 6; title "Site Management ticket list") | SM's own tickets to its company |
| `/support-ticket/guards` | 6 only | same, `listScope="assigned"`, creator 5 | guard tickets assigned to this site |
| `/support-ticket/chat?id=` | 1, 2, 3, 4, 6, 5 (no company key) | `support-ticket/Chat/ChatPage.tsx` | chat screen (shared with admin) |
| `/support-ticket` | admin only | — | — |

Differences by screen:

- Company → Admin tickets (`/support-ticket/admin`):
  - Columns: ID, Subject, Ticket no, Assigned to, Status, Created at, Actions. No user name, no review status, no export.
  - Filters: status, date range (company zone YYYY-MM-DD), search.
  - "Create ticket" for 3 and 4 (`modals/CreateTicketModal.tsx`): Subject 5–100 and must contain a Latin letter `a-zA-Z` (so an all-Arabic subject is refused); Message 5–500; up to 5 files png, jpg, jpeg, webp, pdf (folder `support`); `msgType` taken from the first file. POST `/support/create-ticket {subject, msgType, message, mediaMessage[]}`. Server (`createTicketValidator`): subject min 5 and must contain letters, no max; message 5–500.
  - Actions: History (shown only for Company Role; the owner gets none), Message.
- Company → site and guard tickets (`/site-management`, `/site-supervisor`, `/guard`):
  - Columns add User name and Review status (Pending review 0, Approved 1, Escalated 2).
  - Filters add Review status. Export Excel/PDF (`SupportTicketExportButtons`) with the same filters.
  - Actions: Approve (pending review) or Assign (escalated) when the server sets `canApprove`, for COMPANY or a role with `supervisor_support_ticket_view_chat`; History (owner only); Message (only after review leaves Pending review; `canShowSupportTicketChat`).
  - Approve modal (`modals/ApproveTicketModal.tsx`): assign to a Company Role (role + optional named users from `/common/role-users`), a Site Supervisor, or Site Management, depending on the ticket's creator type; default site from GET `/common/guard-default-site`; notes up to 500. Pending review → POST `/support/approve-ticket`; escalated → POST `/support/assign-ticket {ticketId, assignType, assignTo, assignToUserIds[], assignmentNotes}`.
- Site Management (`/company`, `/guards`, `/site-supervisor`):
  - Columns: ID, (User name on assigned lists), Subject, Ticket no, Assigned to, Status (closed, pending, responded), Created at, Actions (History, Message). No review status column, no export (server export excludes SM).
  - "Add ticket" only on SM's own list; no role choice (guards and SS must pick a role, SM does not).
  - SM can always open the chat of its own tickets.
- Chat (`ChatPage`) is the same component as admin; the list passes a chat type (`company`, `guard`, `site-supervisor`).

Server gates for these panels:

| Endpoint | JwtAuth | Company Role key |
|---|---|---|
| POST `create-ticket` | 3, 4, 5, 6, 8 | — |
| GET `list-ticket`, `escalation-history` | 1, 2, 3, 4, 5, 6, 8 | `supervisor_support_ticket_list`, only for managed tickets |
| GET `chat-list` | same | + `supervisor_support_ticket_view_chat` (managed) |
| POST `send-message` | same | + `supervisor_support_ticket_send_message` (managed) |
| DELETE `close-ticket` | 1, 2, 3, 4, 6, 8 (not guard) | + `supervisor_support_ticket_close` (managed) |
| GET `ticket-details` | all | none |
| GET `export-ticket` | 1, 2, 3, 4, 8 (not SM) | `supervisor_support_ticket_list` (managed) |
| POST `approve-ticket` | **3 only** | — |
| POST `assign-ticket` | 1, 3, 4 | — |

"Managed" (`checkSupervisorManagedSupportTicketPermission`): the request's `userType` query names a guard, site or SS type, or the ticket id belongs to such a ticket. Company → Admin tickets need no key at all.

Bugs and oddities:
- A Company Role with `supervisor_support_ticket_view_chat` sees "Approve" on pending tickets, but `/approve-ticket` accepts the owner only (406 role denial). Only escalated tickets ("Assign") work for staff.
- A list call without `userType` is not "managed", so the key check is skipped (what the controller then returns to the role is UNVERIFIED).
- History button logic is inverted between lists (staff only on the admin list, owner only on site lists).
- `setTotal(response.meta.total)` without a guard on the admin-ticket list.

Doc differences: Doc §6 "Ticket between the Company and the Admin" and the CEO move (§5) were not re-read in full (UNVERIFIED match).

Simplify: one "Help requests" screen with two tabs ("We asked Admin", "Asked to us"); one plain status sentence; open the chat when the row is clicked; one "Give to…" list.

### 6.2 Inbox (direct and group chat)

The admin version is admin doc §7. Differences:

- Who a Company or Company Role can chat with (`utils/helper/chatContactHelper.ts`): every guard, Site Management, Site Supervisor and Company Role of the company, the owner (for a role), and every active Admin and Sub Admin in the system.
- Who Site Management can chat with: the company owner, the company's roles, guards of its site, and supervisors assigned to its site.
- Guard ↔ SM/SS and SS ↔ SS chats need a shared site; when a guard or supervisor leaves the site the conversation stops (`chatConversationStopped`) with "This supervisor is no longer part of this site." / "You are no longer part of this site." (English fallbacks).
- Group creators: 1, 2, 3, 4, 6, 8 (client and server agree).
- Same message types and limits as admin.
- Bug carried over: a Company Role can start a chat with Admin, but the admin's reply is refused by `canUsersChat` (admin doc).
- `(chatLayout)/(withLayout)/chat/page.tsx` ("Chat Module", hardcoded) and `pages/support/page.tsx` are not in `routeArray`: blocked, template leftovers. Safe to drop.

Simplify: as admin doc; group contacts by "Office", "Sites", "Employees".

---

## 7. News, announcements, notifications, send notification, send email, CMS

Admin-only in this group: none of these screens is admin-only for the company, but the company cannot see admin's management lists. Site Management can only read (news, announcements, policies, notifications) and has no send or CMS screens.

| Screen | Company (3) | Company Role (4) | Site Management (6) |
|---|---|---|---|
| `/news` | management table (`NewsCreateList`) | table with `news_create_list`, else assigned cards | assigned cards (`NewsAssignList`) |
| `/news/create` | yes | `news_create_list` | blocked (route 1–4) |
| `/news/assign` | yes | yes | yes |
| `/announcement`, `/announcement/create`, `/announcement/assign` | as news | key `announcement_create_list` | assigned cards; top-bar banner |
| `/notification` | yes | yes (no key) | yes |
| `/send-notification` | yes | `company_send_notification_list` | blocked |
| `/send-email` | yes | `company_send_email_list` or `company_send_email_add` | blocked |
| `/cms` | yes | `company_cms_page_view` | blocked (route 1–4) |

### 7.1 News and announcements (company differences)

- Same form and limits as admin (admin doc §1 and §2).
- Source for a company sender: Company (= this company's staff roles; owner checkbox is admin-only), Site Management, Site Supervisor, Employee, always within this company. No site or person picker.
- Client and server keys for Company Role: news `add_news`, `edit_news`, `delete_news`, `status_news` (server add-update any-of add/edit); announcements `add_announcement`, `edit_announcement`, `delete_announcement`, `status_announcement`. The news list controller also checks `news_create_list` for a role.
- Server routes: add-update, delete, status 1–4; list 1–4, 6, 8, 5.
- Admin-doc gaps apply (status confirm titled like delete, unsanitized HTML, English-only search, `newsUpdate` broadcast to all sockets, announcement push English only and no Site Management branch).

### 7.2 Notifications (bell and page)

Same component and API as admin (admin doc §12). Company and SM receive many more types (tasks, leave, complaints, incidents, deliveries, assets, attendance, visitors, profile requests, support). A click opens `notificationViewModal`; it never navigates. Socket `notification` keeps the badge and menu counts in sync.

### 7.3 Send notification (company differences)

- Route `/send-notification`: `company_send_notification_list`. "Send" and "Resend": client and server `company_send_notification_add`. List: `company_send_notification_list`. Roles list any-of the four `company_send_*` keys.
- Audience pickers for company senders (`modals/SendNotificationModal.tsx`): Site Management / Site Supervisor → choose sites (`sitesList({isActive:"1", isPermission:true})`); Employee → choose guards (`getGuardList({isActive:"1", isPermission:true})`); Company → choose company roles. Body `targetType, roleIds[], siteIds[], guardIds[], title{4}, description{4}`.
- Content rules as admin (title 5–100, description 10–500, four languages).

### 7.4 Send email (company differences)

- Route any-of `company_send_email_list`, `company_send_email_add`. Server: list `company_send_email_list`, send `company_send_email_add`.
- Pickers: sites, and site supervisors (`send-email-site-supervisors` query), plus roles.
- Same form, limits, single EJS template and long synchronous send as admin doc §3b.
- Bug: a role holding only `company_send_email_add` passes the route but the list call is refused (406), so the page shows an error.

### 7.5 CMS (company)

- `/cms` (1, 2, 3, 4; `company_cms_page_view`) → `components/common/cms/PrivacyPolicy/index.tsx` (three page tabs, four language tabs). Save: COMPANY always; role `company_cms_update`. Server `/cms/add-cms`: 1, 2, 3, 4; role needs `company_cms_page_view` + `company_cms_update`.
- The company writes its own record (one per company and type). The mobile apps of that company's users read it through GET `/cms/get-cms` (JwtAuth 1, 2, 3, 4, 8, 5: Site Management is not allowed).
- The public web pages always show the Admin record (section 9). Company text never appears there.
- Limits as admin: every language required, up to 5000 characters of plain text.

Simplify: as admin doc; tell the company plainly "Your employees see this text in the app".

---

## 8. SOS

The admin version is admin doc §11. Differences:

- Route `/sos`: 1, 2, 3, 4, 6; company key `sos_list`. Menu `cmpSosList`. SM menu always has SOS.
- Server: history, details, export 1, 2, 3, 4, 5, 6, 8; Company Role `sos_list`. POST `/sos/response` has no permission middleware (any Company Role can reply). POST `/sos/send-alert`: 5, 6, 8.
- Scope: company and staff see the company's SOS (sender chain). SM's scope (own site only) is UNVERIFIED.
- Site Management can raise an SOS ("Send SOS" button, `canSendSos`, `modals/SosSendModal.tsx`):
  - Message optional, up to 255 (client); server 2 characters minimum when given.
  - Location: browser geolocation (high accuracy, 12 s timeout), then reverse geocoding by calling the public OpenStreetMap Nominatim service straight from the browser. If the browser gives no location, the site's saved address is used (toast). If neither exists the send stops with an error.
  - Address sliced to 255; country falls back to hardcoded "Unknown". Server: address 2–255, country 2–50.
  - Toasts: `sos.sos_send_success`, `sos.sos_send_failed`, plus English fallbacks.
- Reply, list, export, details: as admin (cards by day, 50 per page, date filter, Excel/PDF). The list does not update live; only the dashboard widget listens to `sosAlert`.

Bugs and oddities:
- The browser sends the site's coordinates to a third-party service on every SOS.
- Reply endpoint has no permission check.

Simplify: one very large red "SOS" button on the SM home screen with a confirm, location taken automatically; "Help is coming" replies as preset buttons.

---

## 9. Public pages and the site root

### 9.1 Exact public paths

`portal/src/middleware.ts` matches `/^\/([a-z]{2})\/([^/]+)/` and takes the first segment as the language. Public without sign-in:

| Path | Page | CMS type | Notes |
|---|---|---|---|
| `/{lng}/privacy-policy` | `app/[lng]/privacy-policy/page.tsx` (component misnamed `TermsCondition`) | 1 | exact match |
| `/{lng}/terms-conditions` | `app/[lng]/terms-conditions/page.tsx` (component named `PrivacyPolicy`) | 2 | exact match |
| `/{lng}/end-user-license` | `app/[lng]/end-user-license/page.tsx` | 3 | exact match |
| `/{lng}/visitor-pass/{id}` | `app/[lng]/visitor-pass/[id]/page.tsx` | — | prefix match |
| `/{lng}/not-found` | `app/[lng]/not-found/page.tsx` | — | Lottie animation only; no text, no button |
| `/{lng}/{company|site|admin}/auth/login`, `forgot-password`, `otp-verification`, `reset-password` | sign-in pages | — | `auth/register` exists but is not public |

- Supported content languages: en, ar, hi, ur. Any two-letter code passes the middleware (for example `/fr/privacy-policy`); the page then asks the API for that language (result UNVERIFIED, probably empty).
- Legal pages call `listPublicCms(type, lng)`: sets cookie `i18next=lng`, GET `/cms/public-cms?type=` with the `lang` header. Server (`getPublicCms`) uses `req.headers.lang || "ar"` and returns the record owned by a userType 1 account. Pages render with `dangerouslySetInnerHTML` without sanitizing, set `dir="rtl"` for ar and ur, and `console.log({response})`.
- Public paths return `NextResponse.next()` early, so `x-slug` / `x-lng` headers are not set on them.

### 9.2 What the root does today

| Request | No sign-in cookie | With cookie |
|---|---|---|
| `/` | `/en/company` → `/en/company/auth/login` | `/en/company` (company cookie wins), else `/en/site`, else `/en/admin`, then dashboard |
| `/en` | `/en/company/auth/login` | `/en/<panel>/dashboard` |
| `/ar` (or `/hi`, `/ur`) | `/en/company` → English login (language root only works for the default language) | redirected to `/en/<panel>` |
| `/privacy-policy` (no language) | not public: `/en/company` → company login | company dashboard |
| `/{lng}/<unknown>` | `/{lng}/not-found` | same |

Language for `/` comes from cookie `null-i18next` (the cookie name is built from a missing panel slug), so it is always `en` in practice. There is no `app/page.tsx`; the root is only redirects.

### 9.3 App store links

- No store listing metadata (fastlane, store text) is in the repository. Which URLs the App Store and Play listings use is not knowable from code (open question).
- The mobile apps do not open these web pages; they show legal text in-app from `/cms/get-cms` (the company's record, not Admin's).
- The Doc gives sign-in URLs `https://maham.solutions/en/admin/auth/login`, `/en/company/auth/login`, `/en/site/auth/login`.
- The twelve legal URLs to keep working (whatever the new domain plan): `/{en,ar,hi,ur}/privacy-policy`, `/{en,ar,hi,ur}/terms-conditions`, `/{en,ar,hi,ur}/end-user-license`, plus `/{lng}/visitor-pass/{id}` (all printed QR codes use `/en/`).

### 9.4 Bugs and oddities

- A bare `/privacy-policy` sends a reviewer to the company sign-in.
- `/ar` lands on the English sign-in.
- The public CMS falls back to Arabic when no `lang` header is sent; a store reviewer without the header sees Arabic.
- Unsanitized HTML on public pages.
- The not-found page has no words and no way back.

### 9.5 Simplify

A real welcome page at `/` with one sign-in form that finds the account type and sends the user to the right panel (the owner's stated wish), keeping every path in 9.3 working; a not-found page with a "Go to sign-in" button.

---

## Open questions (only the owner can answer)

1. Which exact URLs do the App Store and Play Store listings use for privacy policy, terms and EULA, and in which language? Must they stay on `maham.solutions` after the domain change?
2. Should a company's own CMS text (shown in its staff's apps) also appear on public pages, or must public pages always show the Admin text?
3. Should Company Role staff be able to approve support tickets and complaints (today: owner only on the server, but the web shows staff an Approve button for tickets)?
4. Should Company Role incident export be limited to the reports they can see?
5. Visitor identity documents: who may see civil ID and passport photos, and should the public pass show phone and email?
6. Should the Flutter visitor QR point at production, and should printed passes use the visitor's language instead of always `/en/`?
7. Should SOS location lookups go through the server instead of a third-party service from the browser?
8. Merge News and Announcements into one "Messages" feature, and keep Policies separate?
9. Is the Site Management notes/complaints/tickets "own vs assigned" split something site managers understand, or should each be one list?
10. Are `/site-task`, `/guard-task` and the web assignee task screens needed at all (assignees work in the app)?
11. Complaint subject and description: which limits are right (client 5–100 / 5–500 or server 2–50 / 5–255), and must Arabic subjects be allowed?
12. Should a delivery or SOS ever be closed or handled by the company, or only by Site Management?

## Not covered

- Networking, tokens, uploads, sockets, push and i18n plumbing: `docs/admin-web/01-portal-networking.md`.
- `/task/penalties`, task penalty decisions and the incomplete-day payroll link: time and money inventory (`inventory-company-time.md`).
- Guard and Site Supervisor mobile flows (visitor create, check-in/out, delivery accept/receive, task updates): `docs/native-apps/`.
- Dashboard widgets (`DashboardSosAlerts`, pending counts on the dashboard): people inventory (`inventory-company-people.md`, App shell and Dashboards).
- Site Supervisor (userType 8) web behaviour where it shares these screens.
- Background jobs (incident, complaint, ticket, delivery reminders and escalations) were not re-read; Doc values are quoted where given.
- Doc sections for assets, notes, news, SOS and support tickets were not cross-checked line by line.
- Admin-only items in this area: feedback list, `/support-ticket` root list, `/notes/admin`, incident types master, policy template management (admin docs).
