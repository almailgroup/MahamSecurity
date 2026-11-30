# Inventory: People and Organisation

Area: employees (guards), employee types, site supervisors, sites (site management accounts), scheduling (assign guard), roles and company staff accounts, edit profile, account delete requests, notes, and the unused "mark or note" screens.

Source: Flutter app at commit `901871f0` (branch `main`). Read on 2026-11-30.

This file says what exists, how big it is, what it depends on and what is unusual. It does not transcribe UI. Read the Flutter files for layout detail.

## How to read this file

- Flutter paths are relative to `mobile/lib/src/`. All ten feature folders are under `presentation/ui/profile/options/`.
- "ApiClient" is the class `ApiClientService` in `data/services/api_client_service.dart`. Paths are relative to the API base URL. The server really spells the guard prefix `/gaurd`.
- Backend paths are relative to `backend/src/`.
- Account types and their numeric `userType` (`UserType` in `utils/enum.dart`): Admin = 1, Sub Admin = 2, Company owner = 3 (`company`), Company staff role = 4 (`companyRole`), Guard = 5 (`guard`), Site Management = 6 (`siteManagement`), Site Supervisor = 8 (`siteSupervisor`). Only 3, 4, 5 and 8 can sign in to the mobile app (`UserType.allowsMobileAppLogin`). Several screens still carry branches for 1, 2 and 6.
- Naming trap. In code and on screen, a Company staff role account is called "Supervisor" (`SupervisorListView`, `/role/get-sub-admin`, permissions `supervisor_*`). A Site Supervisor is a different account type (`/site-supervisor/*`, permissions `site_supervisor_*`). A Site in the UI is a Site Management user account (userType 6) on the server.
- "Doc" is the owner's product documentation. Where it disagrees with code, code wins and the difference is listed.
- UNVERIFIED marks something that could not be confirmed from code.

## Facts that apply to every feature here

1. Permissions on the client. Only a Company staff role (userType 4) is checked. The check is `rolePermissionList.contains(RolePermissionEnum.<x>.key)`, read from `UserProfileBloc` (`presentation/logic/user_profile/`). A Company owner passes every check. Guard and Site Supervisor are controlled by user type only. A screen with no access shows `AccessDeniedView` (`presentation/components/empty_view.dart`) or is wrapped in `PermissionGuard` (`presentation/components/permission_guard.dart`).
2. Permission refresh. The list is loaded with ApiClient `getRolePermissionList` (GET `/role/permission-list`). The profile menu and most list screens here dispatch `GetRolePermission` when they open. There is no socket event for role changes in these folders.
3. Permissions on the server. `checkUserPermissionMiddleware` (`middlewares/userPermission.ts`) checks only COMPANY_ROLE and SUB_ADMIN. It requires all listed permissions unless the route passes `true` as second argument (then any one is enough). The whole check is skipped when the request has the query `isPermission=true`. The mobile client hardcodes `isPermission=true` on GET `/gaurd/guard-list`, GET `/site/site-list`, GET `/role/list`, GET `/scheduling/scheduling-list`, GET `/shifting/shift-list`, GET `/instruction/get-instruction`, GET `/user/get-profile` and GET `/leave-setting/get-leave-setting`, and passes it as an option on several others. See open question 1.
4. Lists. All lists use `PaginationListBloc` (`core/logic/pagination_list/`): page size 10 (`AppConstants.pageSize`), pull to refresh, load more at scroll end, search box with 500 ms debounce (the query is trimmed and lowercased), shimmer rows while loading, Lottie empty state. Passing `page: 0` or `limit: 0` to the guard and site list calls removes paging and returns the full filtered set; that is how dropdowns are filled.
5. Active status. `ActiveStatus`: `all` = null, `active` = 1, `inactive` = 2. Every list here has a status filter with these three values. A status toggle is a confirm dialog, then a PATCH or PUT with only the id; the server flips the value and the client flips the row locally.
6. Add or edit mode is passed as a string: `FormActionType.add` = `'Add'`, `FormActionType.edit` = `'Edit'` (sites use their own `AddSiteType` with the same raw values; roles use `RoleActionType`).
7. Changing another account's password is one shared flow, `presentGuardPasswordChangeFlow` in `add_guard/guard_change_password_flow.dart`. It is used for guards, sites, site supervisors and staff accounts. Steps: (a) if the signed-in user does not have Google 2FA on (`google2faStatus != 1`), a dialog explains it and offers to open the 2FA setup screen (route `2fa-status`, `GoogleAuthView` in `presentation/ui/settings/option/google_auth/`); the flow then stops. (b) otherwise a dialog asks for the TOTP code, ApiClient `verifyGoogleTwoFactorOtp` (POST `/user/auth/google-2fa-verify`, body `otp`). (c) screen `GuardChangePasswordView` (route `change-password`, extra map `userId`, `userName`) with new and confirm password, ApiClient `resetUserPassword` (POST `/user/auth/reset-user-password`, body `userId`, `newPassword`, `confirmPassword`). The server also refuses when the caller has no 2FA (`auth.2fa_required_for_password_reset`).
8. Uploads. Files go straight to S3 through `AmazonRepository` (`utils/aws_upload_file_helper.dart`): ApiClient `getUploadSignedUrl` (POST `/upload/get-upload-signed-url`, body `files: [{fileName, fileType, folderName}]`), then an HTTP PUT of the bytes to each presigned URL with a second plain Dio, then ApiClient `generateS3Thumbnail` (POST `/upload/generate-s3-thumbnail`). `folderName` is `profile` or `document`. The API then receives only the stored file key.
9. Document picker. `onPickDocuments` in `edit_profile/widgets/widgets.dart` is the shared picker: bottom sheet with Camera (image_picker, quality 85) or Files (file_picker). Defaults: extensions `pdf, jpeg, jpg, png, webp`, 30 MB per file, 6 files. Camera and storage permission are checked through `utils/permission_delegate.dart`.
10. Country, state, city. ApiClient `getCountryList` (GET `/countries/list-countries`), `getStateList` (GET `/countries/list-states`, query `countryId`), `getCityList` (GET `/countries/list-cities`, query `stateId`) through `CommonRepository`. Selection uses the shared full-screen picker `CommonListScreen` (`presentation/ui/common/list/list_screen.dart`, route `common-list`, args `CommonListArgs`). Nationality is picked from the same country list (`CountryModel.nationality`).
11. Dates. "Today", date limits and schedule comparisons use the company attendance timezone (`CommonRepository.getCompanyTimeZone()`), not the device timezone. Dates are sent as `yyyy-MM-dd`.
12. Phone numbers are sent as `+<dial code> <number>` in one string. Length is validated per country (`PhoneDetail.minLength` and `maxLength`, a leading 0 is ignored).
13. Email validation is not uniform. The shared `EmailAddressInput` (`utils/form_inputs/email.dart`) uses `AppConstants.emailPatternRegExp`, which only accepts addresses ending in `.com`, `.co` or `.in`. It is used by Add employee, Add site and Add staff. The Site supervisor form and Edit profile use their own looser patterns. See open question 4.
14. Password rule on create forms (`AppConstants.passwordPatternRegExp`): at least 8 characters with one lowercase, one uppercase, one digit and one special character. The Site supervisor form has its own pattern with an upper limit of 20.
15. Routes are declared twice in `app/routes/routes.dart`: once under `/home/...` (reached from home cards and notifications) and once under `/home/profile/...` (reached from the profile menu). Both must behave the same.
16. Realtime. None of the ten folders uses the socket client. Updates arrive by refresh, by returning from a pushed screen, or by a push notification tap (listed per feature).
17. Networking, encryption and error handling are described in `docs/native-apps/01-networking.md` and are not repeated here.
18. Hardcoded English. Several strings are not localized (listed per feature). The native apps need them in English, Arabic, Hindi and Urdu.

---

## 1. Employees (guards)

Folder: `presentation/ui/profile/options/add_guard`

### Purpose

The company keeps its employee (guard) accounts here: list, search, filter, open a detail page, create, edit, activate or deactivate, delete, change the password, and a few per-employee actions (send a selfie reminder, assign a peer verification, notify about expired documents). The edit form also holds the leave policy change flow.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | Everything | none |
| Company staff role | Per permission | Menu item "Employee": `employee_list`. List screen: `employee_list`, else `AccessDeniedView`. Open details: `employee_view`. Add button: `employee_add` and `employee_list`. Edit and status toggle: `employee_update`. Delete: `employee_delete`. Change password: `supervisor_employee_changes_password`. Selfie reminder: `missed_selfie_send`. Peer verification: `peer_verification_add`. Expired-document notification: `expire_document_notification` |
| Site Supervisor | Read only: list (server scopes it to assigned sites) and details. No add, edit, delete, status, password, selfie reminder, peer verification or notification | user type |
| Guard | No access | not in menu |

Server gates (`routes/guard/guardRoutes.ts`): add needs `employee_list` + `employee_add` and passes `checkPackageLimitMiddleware(UserType.GUARD)`; list `employee_list`; get one `employee_view`; update and status `employee_list` + `employee_update`; delete `employee_list` + `employee_delete`; leave balances `employee_list` + `leave_list`; leave policy change endpoints `employee_list` + `employee_update`; manual notification `expire_document_notification`. Create, update, delete, status and the leave policy change endpoints allow only COMPANY and COMPANY_ROLE.

### Entry points

- Profile menu (`presentation/ui/profile/profile_view.dart`): "Employee" for Company and Site Supervisor. Route `/home/profile/guard-list`.
- Home card "Guard" (`presentation/ui/home/security/widgets/widgets.dart`). Route `/home/guard-list`.
- Site detail screen (`presentation/ui/site_detail/site_detail_view.dart`): pushes `guard-list` with `extra: SiteData`. The list is then fixed to that site and the site filter is hidden.
- Notification tap for `documentExpiryReminder` (50) and `documentExpiredReminder` (51), Company owner and Site Supervisor only: `/home/notification-screen/guard-details` with `GuardResponseData(id)`.
- Details screen has an app bar button to the employee payroll history (`payroll-guard-detail`, `PayrollGuardDetailsView`, payroll area).

### Screens

| File | What it shows and offers |
| --- | --- |
| `guard_list_view.dart` (`GuardListScreen`) | Search, filter button, paginated employee cards, add button. Per card: open details, peer verification, selfie reminder, expired-document notification, status toggle, edit, change password, delete |
| `guard_list_view.dart` (`_openFilterSheet`) | Filter bottom sheet: "Expired" checkbox (documents expired), Site (company accounts only, hidden when opened for one site), Employee type, Status. Apply and Clear |
| `widgets/widgets.dart` | `GuardItemView` card, shimmer, and four confirm dialogs: delete, activate or deactivate, send selfie reminder, send expired-document notification |
| `guard_details_view.dart` (`GuardDetailsView`) | Read-only profile: header card (photo, name, type, employee number with tap to copy, active badge), quick stats, personal, professional, identification, physical, addresses, notes, document tiles and attached files. Actions: payroll history, "View leave balance", open a document |
| `guard_leave_balance_dialog.dart` | Dialog listing each leave type of the employee: allocated, taken, remaining, paid or unpaid, advance notice rules |
| `guard_entry/guard_entry_view.dart` (`GuardEntryScreen`) | Add or edit page shell, Create or Update button, prerequisite banner when employee types, leave policies or active sites are missing |
| `guard_entry/widgets/guard_entry_form.dart` | The form (about 35 inputs, see rules), profile photo picker, document grid |
| `guard_entry/widgets/change_leave_policy_dialog.dart` | Edit mode only. Shows current balances, new allocations (editable days per leave type) and leave types removed by the new policy. Cancel or Confirm |
| `guard_entry/widgets/multi_date_selection_view.dart` | Multi-month calendar for picking dates (route `week-off-selection`). Nothing navigates to it; week off is chosen with weekday checkboxes in the form. Treat as dead code |
| `guard_change_password_flow.dart` | The shared 2FA gate: "2FA required" dialog and "enter code" dialog (see fact 7) |
| `guard_change_password_view.dart`, `widgets/guard_change_password_form.dart` | New password and confirm password, success dialog. Used for guards, sites, site supervisors and staff |

### State and logic

- `logic/guard_list_bloc.dart` (`GuardListBloc`, a `PaginationListBloc<GuardResponseData>`). Events: `GetFilterData`, `SearchGuardList`, `DebouncedSearchGuardList`, `FilterGuardList`, `ChangeStatusEvent`, `ClearGuardFilters`, `DeleteGuardList`, `ActiveDeActiveGuardList`, `SendSelfieReminderEvent`, `SendManualNotificationEvent`, plus the base refresh and load-more events.
- `logic/guard_details_cubit.dart` (`GuardDetailsCubit`): `fetchGuardDetails(guardId)`; when the response has a site id but no site name it loads the full site list to find the name.
- `guard_entry/logic/guard_entry_cubit.dart` (`GuardEntryCubit`, state `GuardEntryState` with formz inputs): loads countries, employee types (active only), sites, leave policies; `loadAssetReturnDefault`; `getGuardData` (edit); one change handler per field; `submitEntry` (create); `onUpdateGuard` (update, skipped when nothing changed); `canChangeLeavePolicy`, `changeLeavePolicyPreview`, `confirmLeavePolicyChange`.
- `logic/guard_change_password_cubit.dart` (`GuardChangePasswordCubit`): `onNewPasswordChanged`, `onConfirmPasswordChanged`, `onSubmit`.

### API

| ApiClient method | HTTP | Path | Repository |
| --- | --- | --- | --- |
| `getGuardsList` | GET | `/gaurd/guard-list?isPermission=true` (query `page`, `limit`, `search`, `isActive`, `siteId`, `guardTypeId`, `isExpire`) | `GuardRepository.getGuardList` |
| `getGuardsOne` | GET | `/gaurd/get-guard` (query `guardId`) | `GuardRepository.getGuardOne` |
| `addGuard` | POST | `/gaurd/add-guard` | `GuardRepository.addGuard` |
| `updateGuard` | PUT | `/gaurd/update-guard` | `GuardRepository.updateGuard` |
| `deleteGuard` | DELETE | `/gaurd/delete-guard` (query `guardId`) | `GuardRepository.deleteGuard` |
| `activeInactiveGuard` | PATCH | `/gaurd/guard-status` (query `guardId`) | `GuardRepository.activeInactiveGuard` |
| `sendManualNotification` | POST | `/gaurd/send-manual-notification` (body `guardId`) | `GuardRepository.sendManualNotification` |
| `sendSelfieReminder` | POST | `/selfie-reminders/send` (body `guardId`) | `GuardRepository.sendSelfieReminder` |
| `getLeaveBalances` | GET | `/gaurd/{guardId}/leave-balances` | `LeaveRepository.getAvailableLeaves` |
| `canChangeLeavePolicy` | GET | `/gaurd/{guardId}/leave-policy/can-change` | `GuardRepository` |
| `changeLeavePolicyPreview` | PUT | `/gaurd/{guardId}/leave-policy/change` (body `newPolicyId`) | `GuardRepository` |
| `confirmLeavePolicyChange` | POST | `/gaurd/{guardId}/leave-policy/confirm` (body `newPolicyId`, `leaveBalanceOverrides[{leaveCode, allocatedDays}]`) | `GuardRepository` |
| `getGuardType` | GET | `/gaurd/get-guard-types?isPermission=<bool>` | `GuardRepository.getGuardType` |
| `getSitesList` | GET | `/site/site-list?isPermission=true` | `CompanyRepository.getSiteList` |
| `getLeavePolicies` | GET | `/company-leave-policy/company-get-leave-policies` | `CompanyRepository.getLeavePolicies` |
| `getSelfieReminderSetting` | GET | `/setting/selfie-reminder` | `SettingRepository.getSelfieReminderSetting` |
| `getAttendanceSetting` | GET | `/setting/v2/get-setting` | `SettingRepository.getAttendanceSetting` |
| `getCountryList`, `getStateList`, `getCityList` | GET | see fact 10 | `CommonRepository` |
| `getUploadSignedUrl`, `generateS3Thumbnail` | POST | see fact 8 | `AmazonRepository` |
| `deleteFile` | POST | `/upload/delete-s3-file` (body `fileKey[]`) | `UserRepository.removeFile` (called by `GuardEntryCubit.removeMultipleFile`; UNVERIFIED whether any screen calls it) |
| `verifyGoogleTwoFactorOtp`, `resetUserPassword` | POST | see fact 7 | `UserRepository` |

The request body for create and update is `GuardData` (`data/services/network/response/guard_model.dart`). Its JSON keys differ from the Dart parameter names in places (the server expects `guardNumber`, `nationality`, `siteManagementId`); read `GuardData.toJson` for the exact keys.

### Realtime

No socket events. Push notification types 50 and 51 open the details screen (see entry points).

### Device capabilities used

Photo library (profile photo, gallery only, no camera and no face check on this form), camera and file picker (documents), PDF and image viewer (`DocumentView`, route `document-view`), clipboard (copy employee number).

### Rules worth knowing

- Create-form prerequisites. Add mode needs at least one active employee type, one leave policy and one active site; edit mode needs an active site and the assigned site must still be active. Otherwise a banner lists what is missing and the submit button stays disabled (`GuardEntryState.hasMissingPrerequisites`).
- Required: full name, email or mobile (at least one, each validated only when filled), password (add only), employee type, gender, date of birth, join date, permanent address (line, country; state and city follow the lists), site, nationality, leave policy, and civil ID or passport (at least one).
- Civil ID: exactly 12 digits (`^\d{12}$`), expiry required when filled. Passport: 5 to 20 characters `A-Z0-9`, forced to upper case, expiry required when filled. Driving licence: optional, 5 to 20 characters `A-Z0-9`, hyphen and space. Expiry dates cannot be before today.
- Date pickers: date of birth from 1950 to today minus 18 years; join date from 1950 to 31 December of year plus 5; expiry dates from today to today plus 20 years.
- Height and weight: digits only, weight limited to 3 digits. Notes: 250 characters. Address line: minimum 3 characters on this form.
- Gender is sent in lower case: `male`, `female`, `other` (`GenderType` values 1, 2, 3 are only used for display).
- Week off: weekday checkboxes, sent as a list of ints (`weekOffDays`). The site supervisor form caps this at 5 days; this form has no client cap.
- "Can return assets" switch: in add mode the initial value comes from the company attendance setting (`guardAssetReturnEnabled`).
- Selfie reminder interval: optional whole number (`selfieReminderInterval`). Unit is UNVERIFIED (label key `selfieReminderIntervalLabel`).
- Employee ID. On create the client always sends `employeeId: null` (the server generates `EMP` + 6 digits). On edit the field is sent when filled.
- Present address has a "same as permanent" switch that copies the permanent values.
- Documents: up to 6 files, 30 MB each, `pdf, jpeg, jpg, png, webp`. On edit, removed files are sent as a list of document ids (`removeSelectedIds`).
- Profile photo and documents are uploaded to S3 first; the create or update call is made only if the uploads succeed.
- Edit mode keeps a hard-coded placeholder in the password input so that form validation passes; the password is not sent on update.
- Update is skipped (treated as success) when `isGuardDataEdited()` finds no change.
- Leave policy change (edit mode only). Picking another policy runs: `can-change` (stop and show the server message when `canChange` is false), `change` preview, dialog with editable allocated days, `confirm`. The policy field changes only after the confirm call succeeds. On create the policy is simply sent with the form.
- List filter "Expired" sends `isExpire=1`. The expired-document notification button shows only when that filter is on or the row has `isDocumentExpired == true`.
- The selfie reminder button shows only when selfie verification is on for the employee's site: site override (`siteOverrides[].selfieReminderEnabled`) wins over the company default (`selfieReminderEnabled`).
- Site Supervisor never sends `siteId`; the server decides the scope.
- Details screen document tiles show "Verified", "Pending" or "Not Uploaded" purely from whether the civil ID, passport or licence number is filled. There is no verification status on the server.
- Hardcoded English: filter label "Expired", document tile statuses, "ID: " prefix, fallback "Security Guard", fallback "Cannot change leave policy at this time.", fallback name "Guard" in confirm dialogs.
- Differences from the Doc (Employee, lines 1194-1454): Doc says at most 5 documents of 5 MB; code allows 6 of 30 MB. Doc says the profile photo must show exactly one face; this form does no face check. Doc says an employee number can be entered on create; the mobile create form never sends one. Doc gives height up to 272 cm and weight up to 500 kg; the client sets no maximum. Doc says driving licence 5 to 30 letters and numbers; client allows 5 to 20 including spaces. Doc says address line minimum 2; client minimum is 3. Doc says at most 5 week-off days; no client cap here.

### Size

20 Dart files, 8,764 lines. Complexity XL: the largest form in the app (35 inputs with cross-field rules, two address blocks, uploads), a three-step leave policy change, the shared 2FA password flow, and seven per-row actions gated by nine permissions.

### Depends on

- Shared: `PaginationListBloc`, `SearchTextField`, `CommonFilterBottomSheet`, `CustomAlertDialog`, `CommonListScreen`, `DocumentView` (`presentation/ui/profile/widgets/document_view.dart`), `BuildFileGrid`, `MobileNumberField`, `AmazonRepository`.
- Other features: `edit_profile/widgets/widgets.dart` (document picker and permission helpers), `missed_selfie_actions/selfie_reminder_flow.dart` (`canSendSelfieReminder`), `peer_verification/assign_peer_verification_view.dart`, payroll (`PayrollGuardDetailsView`), Google 2FA settings screen, leave policy and employee type lists.

---

## 2. Employee types

Folder: `presentation/ui/profile/options/create_guard_type`

### Purpose

A short list of employee categories (for example "Security Guard"). A type must exist before an employee can be created.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | Everything | none |
| Company staff role | Per permission | Menu item and list: `employee_type_list`. Add button: `employee_type_add` and `employee_type_list`. Edit: `employee_type_update`. Delete: `employee_type_delete`. The status toggle has no client check |
| Site Supervisor, Guard | No access | not in menu |

Server gates (`routes/guard/guardRoutes.ts`): add `employee_type_list` + `employee_type_add`; update and status `employee_type_list` + `employee_type_update`; delete `employee_type_list` + `employee_type_delete`; list `employee_type_list`.

### Entry points

Profile menu "Employee Type" (Company only). Route `/home/profile/create-guard-type-list-view`.

### Screens

| File | What it shows and offers |
| --- | --- |
| `create_guard_type_view.dart` (`CreateGuardTypeView`) | Search, status filter, paginated list, add button. Per row: status toggle, edit, delete |
| `widget/widget.dart` (`createOrUpdateGuardTypeDialog`) | Dialog with one text field, Create or Update |
| `widget/widget.dart` (`onDeleteGuardType`, `onActiveInActiveGuardType`) | Confirm dialogs |
| `widget/widget.dart` (`commonFilterStatusDialog`) | Status filter bottom sheet. Reused by the site supervisor, role and staff lists |

### State and logic

`logic/create_guard_type_bloc.dart` (`CreateGuardTypeBloc`, a `PaginationListBloc<GuardType>`). Events: `SearchGuardType`, `DebouncedSearchGuardType`, `ChangeStatusEvent`, `ClearGuardTypeFilters`, `DeleteGuardTypeList`, `ActiveDeActiveGuardTypeList`, `AddGuardType`, `UpdateGuardType`. Create and update are plain methods on the bloc (`onCreateGuardType`, `onUpdateGuardType`).

### API

| ApiClient method | HTTP | Path | Repository |
| --- | --- | --- | --- |
| `getGuardType` | GET | `/gaurd/get-guard-types?isPermission=<bool>` (query `page`, `limit`, `search`, `isActive`) | `GuardRepository.getGuardType` |
| `addGuardType` | POST | `/gaurd/add-guard-type` (body `title`) | `CompanyRepository.createGuardType` |
| `updateGuardType` | PUT | `/gaurd/update-guard-type` (body `_id`, `title`, `isActive`) | `CompanyRepository.updateGuardType` |
| `deleteGuardType` | DELETE | `/gaurd/delete-guard-type` (body `_id`) | `CompanyRepository.deleteGuardType` |
| `activeInactiveGuardType` | PATCH | `/gaurd/active-guard-types` (query `guardTypeId`) | `CompanyRepository.activeInactiveGuardType` |

### Realtime

None.

### Device capabilities used

None.

### Rules worth knowing

- Title: 5 to 50 characters after trim, letters and spaces only (`[a-zA-Z\s]` input filter, so Arabic, Hindi and Urdu letters cannot be typed). See open question 5.
- After a create the bloc first appends a local row with an empty id, then the screen refreshes the list from the server.
- Delete uses an HTTP DELETE with a JSON body, not a query.
- The server refuses to deactivate or delete a type used by an active employee (Doc). The client only shows the server message.
- Matches the Doc (lines 1194-1240) on length and characters.

### Size

5 Dart files, 994 lines. Complexity S: one list and one single-field dialog.

### Depends on

`PaginationListBloc`, `SearchTextField`, `CommonFilterBottomSheet`, `CustomAlertDialog`.

---

## 3. Site supervisors

Folder: `presentation/ui/profile/options/site_supervisor`

### Purpose

The company creates and maintains Site Supervisor accounts: a person with a login, a personal profile, one or more assigned sites, a leave policy and week-off days.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | Everything | none |
| Company staff role | Per permission (`siteSupervisorActionAllowed` in `logic/site_supervisor_form.dart`, all listed keys required) | Menu item: `site_supervisor_list`. List: `site_supervisor_list`. Add: `site_supervisor_list` + `site_supervisor_add`. Edit and status toggle: `site_supervisor_list` + `site_supervisor_update`. Open details: `site_supervisor_list` + `site_supervisor_view`. Delete: `site_supervisor_delete`. Change password: `site_supervisor_changes_password` |
| Site Supervisor, Guard | No access | not in menu; the helper returns false for every other user type |

Server gates (`routes/siteSupervisor/siteSupervisorRouter.ts`): add `site_supervisor_list` + `site_supervisor_add`; list `site_supervisor_list`; get `site_supervisor_list` and one of `site_supervisor_view` or `site_supervisor_update`; update and status `site_supervisor_list` + `site_supervisor_update`; delete `site_supervisor_list` + `site_supervisor_delete`. List and get allow COMPANY, COMPANY_ROLE and SITE_MANAGEMENT only.

### Entry points

- Profile menu "Site Supervisor" (Company only). Route `/home/profile/site-supervisor-list`.
- Home card "Site Supervisor". Route `/home/site-supervisor-list`.

### Screens

| File | What it shows and offers |
| --- | --- |
| `site_supervisor_list_view.dart` (`SiteSupervisorListScreen`) | Search, status filter, paginated cards, add button. Per card: view, status toggle, edit, change password, delete |
| `widget/widgets.dart` (`SiteSupervisorListItemView`) | The card |
| `site_supervisor_details_view.dart` (`SiteSupervisorDetailsScreen`) | Read-only profile: header (photo, name, supervisor number with tap to copy, active badge), quick stats, personal, professional, identification, physical, addresses, notes, assigned sites with their status, documents |
| `site_supervisor_form_view.dart` (`SiteSupervisorFormScreen`) | Add or edit form: photo, account fields, personal, addresses, identification, qualification, assigned sites (multi-select of active sites), leave policy, week off, notes, documents. Prerequisite banner when no site leave policy exists |

Delete and status confirm dialogs are reused from `role_permission/supervisor_list/widget/widgets.dart`. The leave policy change dialog is reused from `add_guard`.

### State and logic

- `logic/site_supervisor_list_bloc.dart` (`SiteSupervisorListBloc`). Events: `SearchSiteSupervisorList`, `DebouncedSearchSiteSupervisorList`, `ChangeSiteSupervisorStatusFilter`, `ClearSiteSupervisorFilters`, `DeleteSiteSupervisor`, `ToggleSiteSupervisorStatus`.
- `logic/site_supervisor_details_cubit.dart` (`SiteSupervisorDetailsCubit`): `load()`.
- `logic/site_supervisor_form_cubit.dart` (`SiteSupervisorFormCubit`): `initialize` (sites, countries, site leave policies, and details in edit mode), `updateInput`, country, state and city handlers for both addresses, `setSameAsPermanent`, photo and document handlers, `toggleWeekOff`, leave policy change calls, `submit`.
- `logic/site_supervisor_form.dart`: pure Dart, no Flutter. `SiteSupervisorFormInput`, `validateSiteSupervisorForm`, `buildSiteSupervisorPayload`, `sanitizeWeekOffDays`, `formatSiteSupervisorMobile`, `siteSupervisorActionAllowed`. This file is the best single reference for the rules and the request body, and is easy to port and unit test.

### API

All through `SiteSupervisorRepository` (`data/repository/site_supervisor_repository.dart`, interface `SiteSupervisorGateway`) unless noted.

| ApiClient method | HTTP | Path |
| --- | --- | --- |
| `getSiteSupervisorList` | GET | `/site-supervisor/list` (query `page`, `limit`, `search`, `isActive`, `siteId`, optional `isPermission`) |
| `getSiteSupervisor` | GET | `/site-supervisor/get` (query `siteSupervisorId`) |
| `addSiteSupervisor` | POST | `/site-supervisor/add` |
| `updateSiteSupervisor` | PUT | `/site-supervisor/update` |
| `deleteSiteSupervisor` | DELETE | `/site-supervisor/delete` (query `siteSupervisorId`) |
| `updateSiteSupervisorStatus` | PATCH | `/site-supervisor/status` (query `siteSupervisorId`) |
| `getSiteLeavePolicies` | GET | `/company-leave-policy/company-get-leave-policies` (query `page=1`, `limit=500`, `usableFor=2`, `isPermission=true`) |
| `getSitesList` | GET | `/site/site-list?isPermission=true` (`CompanyRepository`) |
| `canChangeLeavePolicy`, `changeLeavePolicyPreview`, `confirmLeavePolicyChange` | GET, PUT, POST | the `/gaurd/{id}/leave-policy/...` endpoints with the supervisor id in place of the guard id (`GuardRepository`) |
| country, state, city lists; S3 upload; 2FA verify and reset password | | see facts 7, 8, 10 |

Request body keys (from `buildSiteSupervisorPayload`): `siteSupervisorId` (edit), `name`, `email`, `mobile`, `password` (add), `supervisorNumber`, `gender`, `dateOfBirth`, `height`, `weight`, `joinDate`, `address`, `city`, `state`, `country`, `countryId`, `stateId`, `cityId`, `notes`, `profileImage`, `nationality`, `civilId`, `civilIdExpiryDate`, `passportNumber`, `passportExpiryDate`, `drivingLicence`, `drivingLicenceExpiryDate`, `presentAddress{fullAddress, country, state, city}`, `presentAddressCountryId`, `presentAddressStateId`, `presentAddressCityId`, `isPresentSameAsPermanent`, `qualification`, `experience`, `siteManagementIds[]`, `leavePolicyId`, `weekOffDays[]`, `siteSupervisorDocument[]`, `removeDocument[]` (edit).

### Realtime

None.

### Device capabilities used

Photo library (profile photo, gallery only), camera and file picker (documents, up to 6), PDF and image viewer, clipboard.

### Rules worth knowing

Validation is in `validateSiteSupervisorForm`, with error codes in `SiteSupervisorErrorCode`:

- Name: required, 2 to 50, letters of any script plus spaces and dots.
- Email or mobile: at least one. Email at most 100 characters, pattern `^[^@\s]+@[^@\s]+\.[^@\s]+$`. Mobile length per country.
- Password (add only): 8 to 20 with lowercase, uppercase, digit and special character.
- Supervisor number: optional, `[A-Za-z0-9-]{1,30}`.
- Gender, date of birth (must be before today; the picker also enforces 18 years), join date, address (2 to 255), country and nationality: required.
- Civil ID or passport: at least one. Civil ID exactly 12 digits with expiry. Passport `[A-Za-z0-9]{5,20}` with expiry.
- Driving licence: optional, `[A-Za-z0-9-]{5,30}`.
- Height up to 300 and weight up to 500, format `\d{1,3}(\.\d{1,2})?`.
- Qualification 2 to 100. Experience whole number 0 to 60. Notes 2 to 255.
- Assigned sites: at least one; only active sites are offered. Leave policy: required; only policies usable for sites (`usableFor=2`) are offered.
- Week off: at most 5 distinct days, values 0 to 6.
- Civil ID, passport and licence expiry values are sent as null when the number is empty.
- The leave policy change in edit mode uses the same three guard endpoints with the supervisor's id.
- Unlike the employee form, this form does not use the `.com|.co|.in` email pattern.
- Differences from the Doc (lines 931-1193): the Doc names the staff permissions for this module "Supervisor List" and "Supervisor Add"; the real keys are `site_supervisor_list` and `site_supervisor_add` (`supervisor_list` and `supervisor_add` belong to staff accounts, section 6). Other rules match.

### Size

10 Dart files, 4,405 lines. Complexity L: a 30-field form with two address blocks, multi-site selection, uploads and the leave policy change; the rules are already isolated in one pure file.

### Depends on

- Shared: same list, picker, upload and viewer components as section 1.
- Other features: `add_guard` (change password flow, `ChangeLeavePolicyDialog`), `edit_profile/widgets/widgets.dart` (document picker), `role_permission/supervisor_list/widget/widgets.dart` (confirm dialogs), `create_guard_type/widget/widget.dart` (status filter sheet), sites, leave policies.

---

## 4. Sites (site management accounts)

Folder: `presentation/ui/profile/options/create_site_list`

### Purpose

The company keeps its sites here. A site is a login account (name, email, mobile, password) plus an address, a map point and an allowed check-in radius.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | Everything | none |
| Company staff role | Per permission | Menu item and list: `site_list`. Open site detail: `site_view`. Add button: `site_add` and `site_list`. Edit: `site_update`. Delete: `site_delete`. Change password: `supervisor_site_changes_password`. The status toggle has no client check |
| Site Supervisor, Guard | No access to this list | not in menu |

Server gates (`routes/site/siteRouter.ts`): add `site_list` + `site_add` plus `checkPackageLimitMiddleware(UserType.SITE_MANAGEMENT)`; list `site_list`; get `site_list` + `site_view`; update and status `site_list` + `site_update`; delete `site_list` + `site_delete`; regenerate QR `site_list` + `site_qr`.

### Entry points

- Profile menu "Site" (Company only). Route `/home/profile/create-site-list`.
- Home card "Site". Route `/home/create-site-list`.
- Tapping a row opens `site-detail` (`SiteDetailView` in `presentation/ui/site_detail/`, not part of this inventory), which links back into the employee list, schedule list and notes filtered by that site.

### Screens

| File | What it shows and offers |
| --- | --- |
| `create_site_list_view.dart` (`CreateSiteListView`) | Search, status filter, paginated cards, add button. Per card: open detail, status toggle, edit, change password, delete |
| `widgets/widgets.dart` | `SiteItemView` card, shimmer, delete and status confirm dialogs, `siteFilterStatusDialog` bottom sheet |
| `add_site/add_site_view.dart` (`AddSiteView`, args `AddSiteArgs`) | Add or edit page shell with Create or Update button |
| `add_site/widgets/widgets.dart` | The form: site name, site email, site mobile, password (add only), address, country, state, city, location (opens the map picker), allowed radius in km |

### State and logic

- `logic/create_site_list_bloc.dart` (`CreateSiteListBloc`). Events: `SearchSite`, `DebouncedSearchSite`, `ChangeStatusEvent`, `ClearSiteFilters`, `DeleteSiteList`, `ActiveDeActiveSiteList`.
- `add_site/logic/add_site_cubit.dart` (`AddSiteCubit`, state `AddSiteState`): field handlers, `getCountryList`, `getStateList`, `getCityList`, `onLocationChanged(fullAddress, latLng)`, `onCreateSite`, `onUpdateSite`.

### API

All through `CompanyRepository`.

| ApiClient method | HTTP | Path |
| --- | --- | --- |
| `getSitesList` | GET | `/site/site-list?isPermission=true` (query `page`, `limit`, `search`, `isActive`) |
| `createSite` | POST | `/site/add-site` (body `AddSiteRequest`) |
| `updateSite` | PUT | `/site/update-site` |
| `deleteSite` | DELETE | `/site/delete-site` (query `siteId`) |
| `activeInactiveSite` | PATCH | `/site/site-status` (query `siteId`) |
| country, state, city lists; 2FA verify and reset password | | see facts 7, 10 |

### Realtime

None.

### Device capabilities used

GPS and map. The location field asks for location permission and opens `LocationView` (`presentation/logic/location_provider/location_provider_view.dart`, route `location-view`). It returns a map with `fullAddress`, `latitude`, `longitude`. No camera or files.

### Rules worth knowing

- Radius (`utils/form_inputs/radius.dart`): required number from 0.001 to 100 km. The two error texts are hardcoded English.
- Name: required, at least 2 characters and at least one letter (`ExtraTextInput`). Email: required, shared `.com|.co|.in` pattern. Mobile: required. Password: required on add; the field is hidden on edit.
- The edit form is filled from the list row (`AddSiteArgs`); there is no "get one site" call. Coordinates come from `location.coordinates` as `[longitude, latitude]`.
- State and city are compared with the sentinel strings "This country has no state" and "This state has no city" and sent as null when they match.
- Edit passes the country name in `countryId` of `AddSiteArgs`; the real id is looked up again from the country list by name before saving.
- A new site counts against the package site limit; the server refuses when the limit is reached.
- The QR code of a site is not handled in this folder (`getSiteQrCode` and the QR screen belong to the site detail area).
- Differences from the Doc (lines 931-1193): Doc allows letters, numbers, spaces, underscores and hyphens in the name with a maximum of 50; the client only requires 2 characters and one letter. Doc says "Site Management does not have access to the mobile app", which matches `allowsMobileAppLogin`.

### Size

9 Dart files, 2,028 lines. Complexity M: a standard list plus a ten-field form; the only non-trivial part is the map location picker.

### Depends on

`LocationView` (map and geocoding), `CommonListScreen`, `MobileNumberField`, the change password flow from `add_guard`, `SiteDetailView`.

---

## 5. Scheduling (assign guard)

Folder: `presentation/ui/profile/options/assign_guard`

### Purpose

A schedule assigns one person (an employee or a site supervisor) to a site and a shift for a date range, with optional instructions. The company creates, edits, cancels and deletes schedules, and can change the working period (times) for part of a schedule. A site supervisor sees the schedules of their sites.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | Everything. Two tabs: Employees and Site Supervisors | none |
| Company staff role | Per permission | Menu group "Scheduling" shows with `scheduling_list` or `employee_availability_list`; the "Scheduling List" item and the screen need `scheduling_list`. Add button: `scheduling_add` and `scheduling_list`. Edit and Change period: `scheduling_update`. Delete and Cancel: `scheduling_delete` |
| Site Supervisor | Read-only list of employee schedules for assigned sites. No tabs, no site filter, no add, edit, cancel, delete or change period | user type |
| Guard | No access here (own schedule is in the shift feature) | not in menu |

Server gates (`routes/scheduling/schedulingRoutes.ts`): add `scheduling_list` + `scheduling_add`; list `scheduling_list`; update, change period and cancel `scheduling_list` + `scheduling_update`; delete `scheduling_list` + `scheduling_delete`. Note that cancel needs `scheduling_update` on the server but the client shows the button with `scheduling_delete`.

### Entry points

- Profile menu: Company "Scheduling" then "Scheduling List"; Site Supervisor "Scheduling List". Route `/home/profile/schedule-list`.
- Home card "Assign Guard (Scheduling)". Route `/home/schedule-list`.
- Site detail screen: pushes `schedule-list` with `extra: SiteData` (list fixed to that site).
- Notifications screen (`presentation/ui/notifications/notifications_screen.dart`) pushes `schedule-list` for schedule notifications.

### Screens

| File | What it shows and offers |
| --- | --- |
| `schedule_list_view.dart` (`ScheduleListScreen`) | Tabs Employees and Site Supervisors (company accounts), "Change period" button, search, filter, paginated cards, add button. Per card: edit, change period, cancel, delete |
| `widgets/widgets.dart` | `ScheduleItemView` card (person, site, shift, dates, instructions, active or cancelled badge), shimmer, cancel and delete confirm dialogs, `FilterScheduleDialog` (status, site, person, from date, to date) |
| `add_schedule/assign_guard_view.dart` (`AssignGuardScreen`) | Add or edit page shell |
| `add_schedule/widgets/widgets.dart` | The form: assignee type (Employee or Site Supervisor), person, site, shift, instructions (multi-select), from date, to date |
| `change_period/change_schedule_period_view.dart` (`ChangeSchedulePeriodView`) | Dialog. Site, assignee type, one or more people, from and to date, then either an existing shift of the site ("old shift") or a new one ("add new shift": name Morning, Afternoon or Evening, start time, end time). When several schedules overlap the dates the user must pick one |

### State and logic

- `logic/schedule_list_bloc.dart` (`ScheduleListBloc`). Events: `GetSiteList`, `GetGuardList`, `GetSiteSupervisorFilterList`, `SearchScheduleList`, `DebouncedSearchScheduleList`, `OnApplyFilterEvent`, `ClearScheduleFilters`, `ChangeScheduleWorkforceTab`, `CancelScheduleList`, `DeleteScheduleList`.
- `add_schedule/logic/assign_guard_cubit.dart` (`AssignGuardCubit`, state `AssignGuardState`): `getGuardList`, `getSiteSupervisorList`, `getSiteList`, `getShiftList(siteId)`, `getInstructionList(siteId)`, `onAssigneeTypeChanged`, `onGuardChanged`, `onSiteChanged`, `onShiftChanged`, date handlers, `addSchedule`, `updateSchedule`.
- `change_period/change_schedule_period_view.dart` keeps its state in the widget (no bloc). It also exports the date helpers `companyTodayYmd`, `scheduleDateYmd`, `scheduleShiftHasStarted`, `changePeriodMinYmd` used by the list.

### API

| ApiClient method | HTTP | Path | Repository |
| --- | --- | --- | --- |
| `getScheduleList` | GET | `/scheduling/scheduling-list?isPermission=true` for company accounts, `/scheduling/assigned-schedules` for a Site Supervisor (query `page`, `limit`, `search`, `isCancel`, `siteId`, `fromDate`, `toDate`, `assigneeId`, `assigneeUserType`) | `CompanyRepository.getScheduleList` |
| `addSchedule` | POST | `/scheduling/add-scheduling` (body `siteId`, `shiftId`, `assigneeId`, `assigneeUserType`, `fromDate`, `toDate`, `instructions[]`) | `CompanyRepository.addSchedule` |
| `updateSchedule` | PUT | `/scheduling/update-scheduling` (same plus `schedulingId`) | `CompanyRepository.updateSchedule` |
| `cancelSchedule` | PATCH | `/scheduling/cancel-scheduling` (query `schedulingId`) | `CompanyRepository.cancelSchedule` |
| `deleteSchedule` | DELETE | `/scheduling/delete-scheduling` (query `schedulingId`) | `CompanyRepository.deleteSchedule` |
| `changeSchedulePeriod` | POST | `/scheduling/change-period` (body `assigneeIds[]`, `schedulingId`, `siteId`, `assigneeUserType`, `fromDate`, `toDate`, `startTime`, `endTime`, `shiftName`) | `CompanyRepository.changeSchedulePeriod` |
| `getGuardsList` | GET | `/gaurd/guard-list?isPermission=true` | `GuardRepository.getGuardList` |
| `getSiteSupervisorList` | GET | `/site-supervisor/list` | `SiteSupervisorRepository.fetchList` |
| `getSitesList` | GET | `/site/site-list?isPermission=true` | `CompanyRepository.getSiteList` |
| `getShiftingList` | GET | `/shifting/shift-list?isPermission=true` | `ShiftingRepository.getShiftList` |
| `getInstruction` | GET | `/instruction/get-instruction?isPermission=true` | `InstructionRepository.getInstruction` |

### Realtime

No socket events. Schedule notifications open the list (see entry points).

### Device capabilities used

None beyond date and time pickers.

### Rules worth knowing

- Cancel state: `CancelStatus` `active` = 1, `cancel` = 2 (`all` = null for the filter). A cancelled schedule cannot be reactivated (`cannotReactivateCancelledScheduling`).
- `assigneeUserType` is 5 (guard) or 8 (site supervisor). The tab sets it for the list. The form's assignee type uses `TaskAssigneeType` (`employee`, `site`), where `site` means Site Supervisor.
- Row buttons, all computed in the company timezone on `yyyy-MM-dd` strings:
  - Edit: to date is after today, schedule is active, update permission.
  - Delete: from date is after today (not started), delete permission.
  - Cancel: delete permission, to date after today, active, and guard, shift and site are not deleted (`isDeleted == 0`).
  - Change period: update permission, active, nothing deleted, and the earliest changeable day (`changePeriodMinYmd`: today, or tomorrow when today's shift has already started, never before the schedule start) is not after the to date.
- Form: choosing a person pre-selects that person's site (guard `effectiveSiteId`, or the first site of a supervisor) when that site is active; choosing a site loads its shifts and instructions. From date cannot be before today. In edit mode the from date cannot be changed once it has passed, and the assignee is locked once the schedule has started.
- The site supervisor dropdown lists only active supervisors and labels them "name (email)".
- Change period validations: site, at least one person, from date not in the past and inside the schedule, to date not before from date and inside the schedule, shift or shift name, start and end time, start not equal to end, and start not in the past when the day is today. Server error keys are mapped to messages in `_serverErrorText` (for example `scheduling.Period_must_be_within_schedule`).
- A Site Supervisor's list is filtered again on the client to rows with `assigneeUserType` null or 5.
- The Doc ranges given for this inventory do not include a scheduling section, so no comparison was made.

### Size

10 Dart files, 4,421 lines. Complexity L: date and time rules in the company timezone decide every button, two assignee types run through list, form and dialog, and the change period dialog alone is 1,220 lines with widget-local state.

### Depends on

Employees, site supervisors, sites, shifting (shift list), instruction list, `CommonListScreen` (multi-select people picker at `change-period/common-list` and `assign-guard/common-list`), `utils/guard_selection.dart`.

---

## 6. Roles and company staff accounts

Folder: `presentation/ui/profile/options/role_permission`

### Purpose

Two lists behind one menu item. "Role list": named sets of permissions. "Supervisor list": the Company staff role accounts (userType 4), each attached to one role.

### Who uses it

| Account | What they can do | Client gate |
| --- | --- | --- |
| Company owner | Everything | none |
| Company staff role | Per permission | Menu item and hub screen: `supervisor_role_list` or `supervisor_list`. Role list: `supervisor_role_list`; add `supervisor_role_add`; edit and status `supervisor_role_update`; delete `supervisor_role_delete`. Staff list: `supervisor_list`; add `supervisor_add` and `supervisor_list`; edit `supervisor_update`; delete `supervisor_delete`; change password `supervisor_supervisor_changes_password`. The staff status toggle has no client check |
| Site Supervisor, Guard | No access | not in menu |

Server gates (`routes/role/roleRoutes.ts`): role add `supervisor_role_list` + `supervisor_role_add`; role list `supervisor_role_list`; role edit and status `supervisor_role_list` + `supervisor_role_update`; role delete `supervisor_role_list` + `supervisor_role_delete`; staff add `supervisor_list` + `supervisor_add`; staff list `supervisor_list`; staff update and status `supervisor_list` + `supervisor_update`; staff delete `supervisor_list` + `supervisor_delete`. GET `/permission/list` and GET `/role/details` have no permission check.

### Entry points

Profile menu "Role & Permission" (Company only). Route `/home/profile/role-permission`, then `supervisor-list` or `role-list`.

### Screens

| File | What it shows and offers |
| --- | --- |
| `role_permission_view.dart` (`RolePermissionView`) | Hub with two rows: Supervisor list, Role list (each hidden without its list permission) |
| `role_list/role_list_view.dart` (`RoleListView`) | Search, status filter, paginated list, add button. Per row: status toggle, edit, delete |
| `role_list/widget/widget.dart` | `RoleItemView`, delete and status confirm dialogs |
| `role_list/add_role/add_role_view.dart`, `add_role/widget/widget.dart` (`AddRoleView`, args `AddRoleArgs`) | Role name, "select all" checkbox, permissions grouped by module with a checkbox per module and per permission, Create or Update |
| `supervisor_list/supervisor_list_view.dart` (`SupervisorListView`) | Search, status filter, paginated cards, add button. Per card: status toggle, edit, change password, delete |
| `supervisor_list/widget/widgets.dart` | `SupervisorListItemView`, delete and status confirm dialogs (also used by the site supervisor list) |
| `supervisor_list/add_supervisor/add_supervisor_view.dart`, `add_supervisor/widget/widgets.dart` (`AddSupervisorView`) | Full name, email, mobile, password (add only), role dropdown, Create or Update |

### State and logic

- `role_list/logic/role_list_bloc.dart` (`RoleListBloc`). Events: `SearchRollList`, `DebouncedSearchRollList`, `ChangeStatusEvent`, `ClearRoleFilters`, `DeleteRoleData`, `UpdateRoleStatus`.
- `role_list/add_role/logic/add_role_bloc.dart` (`AddRoleBloc`). Events: `FetchPermissionList`, `GetSelectPermissionList`, `OnChangeRoleName`, `OnChangeSelectPermission`, `OnToggleModuleSelection`, `OnSelectAllPermission`, `OnAddRole`, `OnUpdateRole`.
- `supervisor_list/logic/supervisor_list_bloc.dart` (`SupervisorListBloc`). Events: `SearchSupervisorList`, `DebouncedSearchSupervisorList`, `ChangeStatusEvent`, `ClearSupervisorFilters`, `DeleteSupervisor`, `ActiveDeActiveSupervisor`.
- `supervisor_list/add_supervisor/logic/add_supervisor_cubit.dart` (`AddSupervisorCubit`): `getRoleList`, field handlers, `setData`, `submitEntry`, `onUpdateGuard` (this is the staff update despite the name).

### API

All through `RolePermissionRepository` (`data/repository/role_permission_repository.dart`).

| ApiClient method | HTTP | Path |
| --- | --- | --- |
| `permissionList` | GET | `/permission/list` (response: map of module name to list of `{_id, ...}`) |
| `getRoleList` | GET | `/role/list?isPermission=true` (query `page`, `limit`, `search`, `status`) |
| `roleDetails` | GET | `/role/details` (query `id`) |
| `roleAdd` | POST | `/role/add` (body `roleName`, `permissionIds[]`) |
| `roleEdit` | PUT | `/role/edit` (body `roleId`, `roleName`, `permissionIds[]`) |
| `updateRoleStatus` | PUT | `/role/update-status` (query `id`) |
| `deleteRole` | DELETE | `/role/delete` (query `id`) |
| `getSupervisorList` | GET | `/role/get-sub-admin` (query `page`, `limit`, `search`, `isActive`) |
| `addSupervisor` | POST | `/role/add-sub-admin` (body `name`, `email`, `mobile`, `password`, `roleId`) |
| `updateSupervisor` | PUT | `/role/update-sub-admin` (body adds `id`) |
| `deleteSupervisor` | DELETE | `/role/delete-sub-admin` (query `id`) |
| `activeInactiveSupervisor` | PATCH | `/role/update-sub-admin-status` (query `id`) |
| `getRolePermissionList` | GET | `/role/permission-list` (the signed-in staff user's own permission names; used app-wide, see fact 2) |
| 2FA verify and reset password | POST | see fact 7 |

### Realtime

None in the client. The Doc says a staff user is signed out when their role is turned off and gets a live update when its permissions change; the mobile app only re-reads permissions when screens open (fact 2).

### Device capabilities used

None.

### Rules worth knowing

- The full list of permission keys the client knows is `RolePermissionEnum` in `utils/enum.dart` (about 170 keys). It is the client-side contract for every gate in the app. Two keys contain typos that must be kept: `incident_report_add_edit_responce`, and the pair `policy_list` and `policy_List`.
- A role's status field is `status` (1 or 2), not `isActive`, and the list filter is sent as `status`.
- Own role: when a row's id equals the signed-in user's `roleId`, edit, delete and the status toggle are hidden.
- Own account: a staff user cannot change their own password from the staff list.
- Save on the role form is disabled until the name is valid and at least one permission is ticked. Tick state is a list of permission `_id` values; module names are shown as the server returns them.
- The staff form loads roles with the default first page of 10 and no status filter. A company with more than 10 roles cannot pick the rest on mobile. See open question 6.
- Staff form inputs: name (letters, spaces, dots), email (required, `.com|.co|.in` pattern), mobile (required), password (add only), role (required).
- Differences from the Doc (lines 7963-8131): Doc says "The Add role button is not on the company web list and not on the phone list"; the mobile role list shows an add button (owner, or staff with `supervisor_role_add`) and the server route exists. Doc says staff name allows letters, spaces and hyphens and mobile is 8 to 16 characters; client allows letters, spaces and dots and uses per-country lengths.

### Size

20 Dart files, 2,854 lines. Complexity M: two standard lists and two short forms; the permission tree with module-level and select-all toggles is the only custom part.

### Depends on

The change password flow from `add_guard`, the status filter sheet from `create_guard_type`, `UserProfileBloc` (own `roleId`, permission list), `MobileNumberField`.
