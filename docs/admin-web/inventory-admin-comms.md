# Inventory: Admin Communications, Support and Content

Area: what Admin (userType 1) and Sub Admin (userType 2) see and do for news, announcements, send notification, send email, notes, policies (and policy templates), support tickets, inbox chat, feedbacks, incident types, CMS pages, SOS, and the notification bell and page. Also lists other admin-reachable routes that no helper covers.

Source: Next.js portal `portal/` and Express backend `backend/` at commit `187463aa` (branch `main`). Read on 2026-12-09.

This file says what exists, what it calls, who may use it and what is unusual. It does not transcribe JSX. Read the listed files for layout detail.

## How to read this file

- Portal paths are relative to `portal/src/`. Pages live under `app/[lng]/[webUser]/(mainLayout)/`, written below as `pages/...`. The URL is `/<lng>/<webUser>/<route>`; for these screens `webUser` is `admin`.
- Backend paths are relative to `backend/src/`. API paths are relative to the API base URL (`BASE_URL` in `security/axios.ts`, list `ADMIN_API_URL`).
- Account types (`UserType`): Admin = 1, Sub Admin = 2, Company owner = 3, Company staff role = 4 (shown as "Supervisor"), Guard/Employee = 5, Site Management = 6, Site Supervisor = 8.
- "Client key" is the permission the portal checks. "Server key" is what `checkUserPermissionMiddleware` checks. Both only matter for Sub Admin; Admin passes every check.
- "Simplify" notes suggest ways to cut steps for an older, non-technical user without removing a feature.
- UNVERIFIED marks something that could not be confirmed from code.

## Facts that apply to every feature here

1. Route guard. `context/MiddlewareProvider.tsx` with `helpers/routeConfiguration.ts` (`routeArray`). The path must match a `routeName` exactly. Admin passes when its userType is listed. Sub Admin must also hold the route's `admin` permission keys: all of them, or any one when the entry has `differentMatch: true`. A path not in `routeArray` is denied (redirect to `permission_denied`).
2. Client permission checks inside screens use `permissionProvider().permissions.includes(key)` (`context/PermissionProvider.tsx`). Buttons are hidden, not disabled, when a key is missing.
3. Server permission check. `checkUserPermissionMiddleware(map, useOrLogic)` (`middlewares/userPermission.ts`) checks only Sub Admin and Company staff role. Default is "all keys"; `true` as second argument means "any key". The whole check is skipped when the request has `?isPermission=true`. A role with no entry for the caller's type passes under "all" and is blocked under "any". Errors: `permission.module_access_denied` (HTTP 406), `role.role_not_found` (401).
4. Server validation. Routes use `validation("<name>")` (zod, `utils/validations/validators.ts`). A failure returns 422 with `error: { "<field.path>": "<message>" }`. Messages are translated server-side with `req.t`.
5. Client validation. Formik with zod through `createZodValidator` (`validation/validations.ts`). API errors go through `handleApiError` (`lib/validation`), which shows a toast.
6. Languages. Content languages are `en`, `ar`, `hi`, `ur` (Nepali and Tamil are defined but disabled). Multi-language forms show one tab or field per language. Arabic and Urdu inputs are right-to-left.
7. Lists use the shared `DataTable` (@tanstack/react-table) with server paging, a search box and page size 10 unless noted. SOS and notifications use "View more" paging instead.
8. Confirmations use sweetalert2 (`Swal.fire`). Success and error messages use react-toastify.
9. Rich text. `react-quill` (ReactQuill, loaded with `next/dynamic`) is used by News, Announcements, Policies, Send email and CMS. Text is stored as HTML. Only CMS input checks and the Send email view use `dompurify`; other views render stored HTML without sanitizing.
10. Uploads go to S3 through the shared upload plumbing (covered by the plumbing helper). Each feature below lists its own count, type and size limits.
11. Realtime uses one socket.io client from `context/SocketProvider.tsx` (`chatClient`). It holds `notificationCount` and `chatUnreadCount`. Server emit helpers are in `utils/helper/socketHelper.ts`.
12. Admin scope is system-wide. When an admin targets "Site Management", "Site Supervisor" or "Employee", it means every such account in every company. There is no company picker for admin in any send form.
13. Dates are formatted with `formatDateInTimezone` using `adminData.attendanceTimezone`. An admin account may have no timezone; the fallback is the browser zone (UNVERIFIED for every screen).
14. Hardcoded English is listed per feature. The new app needs all four languages.

---

## 1. News

Files:
- Pages: `pages/news/page.tsx` (shows `NewsCreateList` for Admin, or Sub Admin with `admin_news_create_list`; otherwise `NewsAssignList`), `pages/news/create/page.tsx`, `pages/news/assign/page.tsx`.
- Components: `components/common/news/NewsCreateList.tsx`, `NewsAssignList.tsx`; `modals/NewsModal.tsx` (add and edit), `modals/NewsViewModal.tsx`.
- Calls: `actions/newsAction.ts`; roles from `actions/roleAction.ts` `roleTemplateList`.
- Backend: `routes/news/newsRouter.ts`, `controllers/news/newsController.ts`, `utils/validations/news/newsValidator.ts`.

What a news item is: a title and rich-text description in four languages, up to five attachments, a target audience ("Source": Company, Site Management, Site Supervisor or Employee) and an active/inactive status. Admin news goes to every account of that type in the system. For Company, admin chooses "Send to company owner" and/or company roles.

Publish rules: a new item is visible at once. Inactive hides it. There is no publish date, expiry date or draft state (the News, Announcement and Policy models have no date fields besides timestamps).

Screen:
- Columns: #, Title, Description (HTML stripped, shortened), Source, Role, Status (toggle), Actions (View, Edit, Delete).
- Filters: Source (all, Company 3, Site Management 6, Site Supervisor 8, Employee 5), Status (all, Active 1, Inactive 2). Search box.
- Search matches `title.en` and `description.en` only. Arabic, Hindi or Urdu text is not searchable.
- Page size 10. Empty state is the table's "no data" row.
- `/news/assign` shows news assigned to the viewer. An admin is never a recipient, so it is empty for admin (UNVERIFIED that it is reachable from any admin link).

Actions: Add, View, Edit, Delete (confirm), Toggle status (confirm).

Form fields (`NewsModal`):
| Field | Client rule | Server rule |
|---|---|---|
| Source (target type) | required; disabled on edit | required number, one of 3/6/8/5 |
| Send to company owner (checkbox, admin only, Source = Company) | owner and/or at least one role required | optional boolean |
| Roles (multi-select, "All" option, Source = Company) | see above | optional array of role codes |
| Title en/ar/hi/ur | all four required, 5–100 characters; input `maxLength` 100 | first non-empty language 2–255; controller requires `en` only |
| Description en/ar/hi/ur (ReactQuill) | all four required, 15–1000 characters of plain text | min 2 characters measured on raw HTML; no max found |
| Attachments | max 5 files; png, jpg, jpeg, webp, pdf; 5 MB each | array of document objects, all fields optional |

Disagreements: client needs all four languages, server needs only English. Client title max 100, server 255. Client measures plain text, server measures HTML.

API:
- GET `/news/get-news` query `search, page, limit, type, visibleTo, status`. UI uses `data[]` (`_id, title, description, visibleTo, roleCodes, targetOwner, status, document`) and `meta.total`. `type` picks created vs assigned list (UNVERIFIED value meaning).
- POST `/news/add-update-news` body `_id?` (edit), `title{4}`, `description{4}`, `visibleTo`/`targetType`, `targetOwner`, `roleCodes[]`, `document[]`.
- DELETE `/news/delete-news?newsId=`.
- PATCH `/news/news-status?newsId=` (server flips 1/2).
- GET `/role/role-templates` for the role list (no permission key on server).

Permissions:
- Route: `/news` none; `/news/create` needs `admin_news_create_list`.
- Client keys: `admin_add_news`, `admin_edit_news`, `admin_delete_news`, `admin_status_news`.
- Server: add-update needs any of `admin_add_news`, `admin_edit_news` (so a Sub Admin with only "add" can edit through the API). List checks `admin_news_create_list` inside the controller. Delete `admin_delete_news`. Status `admin_status_news`.

Realtime: after an admin save the server emits `newsUpdate` to every connected socket (all users, all companies). The portal does not listen to it. No push notification is sent for news.

Toasts: server `message` on success; `handleApiError` on failure.

Hardcoded English: none found beyond fallback strings after `t()`.

Bugs and oddities:
- The status-toggle confirm uses the title key `news.delete_confirm_title`, so it reads like a delete.
- `NewsViewModal` renders description HTML without sanitizing.
- `newsUpdate` broadcast leaks the event (and payload) to every connected user.

Simplify: one language at a time with a "copy English to all" choice; make Source a set of large picture buttons; replace the owner checkbox plus role list with one "Who should see this?" list; show the status as words ("Showing" / "Hidden") instead of a switch.

---

## 2. Announcements

Same structure as News. Differences only:

Files: `pages/announcement/page.tsx`, `pages/announcement/create`, `pages/announcement/assign`; `components/common/announcement/AnnouncementCreateList.tsx`, `AnnouncementAssignList.tsx`, `AnnouncementNavbarBanner.tsx` (banner in the top bar); `modals/AnnouncementModal.tsx`, `modals/AnnouncementViewModal.tsx`; `actions/announcementAction.ts`; backend `routes/announcement/*`, `controllers/announcement/*`, `utils/validations/announcement/*`.

Screen: column "Target audience" instead of "Role". Same filters, search (English only) and page size.

Form: same fields and client limits as News (title 5–100, description 15–1000, all four languages). Server requires all four languages (title 2–255, description min 2 on HTML). Target type is disabled on edit, so recipients cannot be changed after creation.

API: GET `/announcements/get-announcements`, POST `/announcements/add-update-announcement`, DELETE `/announcements/delete-announcement?announcementId=`, PATCH `/announcements/announcement-status?announcementId=`.

Permissions: route `/announcement/create` needs `admin_announcement_create_list`. Server add-update any of `admin_add_announcement`, `admin_edit_announcement`; delete `admin_delete_announcement`; status `admin_status_announcement`; list `admin_announcement_create_list`. Client uses the same keys.

Push and realtime: on create the server sends push type `ANNOUNCEMENT_CREATED` with the English title only (fallback "New Announcement", hardcoded). Recipients come from `getAnnouncementRecipientIds` in `utils/helper/notificationHelper.ts`. The portal listens to `announcementUpdate` to refresh the top-bar banner.

Bugs and oddities:
- The recipient resolver has no branch for target Site Management, so those users get no push and no socket event.
- Push text is English only for every recipient.
- `console.log("value")` left in the list.
- View modal renders HTML unsanitized.

Simplify: as News. Merge News and Announcements into one "Messages to staff" screen with a "Show as banner" option, if the owner agrees they differ only by the banner and push.

---

## 3. Communications

### 3a. Send notification

Files: `pages/send-notification/page.tsx`; `components/common/sendNotification/SendNotificationList.tsx`; `modals/SendNotificationModal.tsx`, `modals/SendNotificationViewModal.tsx`; `actions/sendNotificationAction.ts`; backend `routes/sendNotification/sendNotificationRoutes.ts`, `controllers/sendNotification/sendNotificationController.ts`, its validator in `utils/validations/`.

History screen: columns #, Title, Description, Send to, Sent at, Action (View, Resend). Filters: Send to (all, company, site_management, site_supervisor, guard), date range (from, to), search. Page size 10. Shows only notifications the signed-in user sent; an admin does not see a Sub Admin's sends.

Audience for admin:
- Company: "Company owner" checkbox and/or company roles (role list from GET `/send-notification/roles`, which returns the default role templates with `_id` = role code). At least one is required.
- Site Management, Site Supervisor, Employee: no picker for admin; it goes to every account of that type in the system. (Company senders get site and guard pickers; admin does not.)
- No single-person choice for admin.

Content: title and description in all four languages. Title 5–100, description 10–500 plain text. Client and server agree.

Channels: push (FCM), an in-app notification record (`SEND_NOTIFICATION` type, shared record with `recipientIds`, `readBy`, `deletedBy`), and a socket `notification` event. No email channel. No scheduling: sends immediately.

API:
- POST `/send-notification/send` body `targetType, targetOwner, roleIds[], siteIds[], guardIds[], title{4}, description{4}`.
- POST `/send-notification/resend` body `notificationId`. Creates a new history record.
- GET `/send-notification/list` query `search, page, limit, targetType, fromDate, toDate`.
- GET `/send-notification/roles`.

Permissions: route `/send-notification` needs `admin_send_notification_list`. Send and resend: client and server `admin_send_notification_add`. List: `admin_send_notification_list`. Roles: any one of `admin_send_notification_list`, `admin_send_notification_add`, `admin_send_email_list`, `admin_send_email_add`.

Hardcoded English: "Company Owner", "All Site Management", "All Site Supervisors", "Employee".

Bugs and oddities:
- Broadcasts to guards and company owners go through FCM topics with English text only.
- Resend has no confirm and duplicates the record.

Simplify: a three-step wizard (Who → Message → Send) with a summary sentence before sending ("This will go to all 312 employees"); show a recipient count; keep Resend but ask "Send again?".

### 3b. Send email

Files: `pages/send-email/page.tsx`; `components/common/sendEmail/SendEmailList.tsx`; `modals/SendEmailModal.tsx`, `modals/SendEmailViewModal.tsx` (uses DOMPurify); `actions/sendEmailAction.ts`; backend `routes/sendEmail/sendEmailRoutes.ts`, `controllers/sendEmail/sendEmailController.ts`, `utils/validations/sendEmail/*`. `modals/NewEmailModal.tsx` is unrelated (account email change).

History screen: columns #, Subject, Description, Send to, Sent at, Action (View). Same Send to filter, date range and search as Send notification. Page size 10. Own sends only. Stored counts `sentCount`, `skippedCount`, `failedCount` (UNVERIFIED which of these the view shows).

Recipients: same four target types and the same admin rules as Send notification (company owner and/or roles; other types go system-wide). Roles come from GET `/send-notification/roles`.

Form fields:
| Field | Client rule | Server rule |
|---|---|---|
| Send to | required | required |
| Owner / roles (Company) | owner or at least one role | arrays and boolean |
| Subject | 5–200 | 5–200 |
| Body (ReactQuill) | 10–5000 characters of plain text | plain text 10–5000 and raw HTML at most 50000 |
| Attachments | max 5; images or pdf; 5 MB each | each needs `path` and `fileName` (≤255) |

Delivery: one fixed EJS template `email/sendCustomMail.ejs` through `sendCustomEmail`. Sender name and address come from env names `WEB_NAME` and `SMTP_FROM_EMAIL`. The request loops over recipients one by one and waits for all sends before it answers.

API: POST `/send-email/send` (server key `admin_send_email_add`), GET `/send-email/list` (server key `admin_send_email_list`). Client keys are the same.

Not present: email templates to pick from, saved drafts, scheduling, resend, per-recipient delivery list.

Bugs and oddities:
- A system-wide send can take minutes inside one HTTP request; a browser or proxy timeout would leave the sender unsure whether it went.
- Email has one language (no language tabs), unlike every other send form.

Simplify: same wizard as notifications, show the count of addresses before sending, and send in the background with a "Sending… 120 of 312" status.

---

## 4. Notes

Files: `pages/notes/page.tsx` (redirects admin to `notes/guard`), `pages/notes/{admin,company,site,site-supervisor,guard}/page.tsx` → `components/common/notes/NotesList.tsx` (with `noteApiUserType` 1, 3, 6, 8, 5) and `NoteFormModal.tsx`. Calls in `actions/authAction.ts`. Backend `routes/note/noteRoutes.ts`, `controllers/note/noteController.ts`, `utils/validations/note/noteValidator.ts`.

What a note is: a short record with title, description and up to five attachments, written by one account. Every account type writes its own notes. The admin views list notes by writer type: Admin, Company, Site Management, Site Supervisor, Employee.

Screen: columns ID, Title, Description, Created at, Action. The row shows the writer (name or company name). Search box only; no date, company or writer filter. Page size 10. Admin sees notes from every company.

Actions:
- Add: only on the Admin notes page.
- Edit, Delete (confirm): only notes the viewer wrote (`createdBy` = viewer).
- View attachments.

Form fields:
| Field | Client rule | Server rule |
|---|---|---|
| Title | required, 2–200 | 1–255 |
| Description | required, 5–2000 | optional |
| Attachments | max 5; images or pdf; 5 MB each | document array |

API: GET `/note/get-notes` query `page, limit, search, userType`; POST `/note/note-add-update` (with `_id` to edit); DELETE `/note/delete-note?noteId=`.

Permissions: route `/notes/admin` none; `/notes/company`, `/notes/site`, `/notes/site-supervisor`, `/notes/guard` need `admin_employee_list_notes`. The menu shows Admin notes always. The note routes on the server have no permission middleware at all, so any Sub Admin can call them.

Bugs and oddities:
- Admin notes are filtered by `createdByType = 1`, so notes written by Sub Admins (type 2) never appear anywhere.
- Server lets a Sub Admin without `admin_employee_list_notes` read every company's notes through the API.

Simplify: one Notes screen with a "Written by" dropdown instead of five menu items; an "Add note" button always on top.

---

## 5. Policies and policy templates

Files: `pages/policy/page.tsx`, `pages/policy/create`, `pages/policy/assign`; `components/common/policy/PolicyCreateList.tsx`, `PolicyAssignList.tsx`; `modals/PolicyModal.tsx`, `modals/PolicyViewModal.tsx` (its prop is named `announcement`, copied code); `actions/policyAction.ts`; backend `routes/policy/policyRouter.ts`, `controllers/policy/policyController.ts`, `utils/validations/policy/policyValidator.ts`; templates `routes/policyTemplate/policyTemplateRouter.ts`, `models/policyTemplateModel.ts`.

What a policy is: same shape as News (four-language title and rich-text description, target audience, roles, status) plus an optional link to a policy template.

Screen: columns ID, Title, Description, Source, Role, Status, Actions (View, Edit, Delete). Filters Source and Status. English-only search. Page size 10.

Form fields: as News (client title 5–100, description 15–1000 plain text, all four languages; server first non-empty language title 2–255, description min 2). Extra field "Policy template" (optional select). It is disabled on edit and does not fill in the title or text when chosen. The attachments section is commented out in the UI, but the server still accepts `document[]`.

Assign: "assign" means the target audience chosen in the form (Company owner and/or roles, or a whole user type). There is no separate assign action. `/policy/assign` shows policies assigned to the viewer (empty for admin).

Acceptance tracking: none. No field, endpoint or screen records that someone read or accepted a policy.

Templates: the backend has POST `/policy-templates/add-update-policy`, GET `/policy-templates/get-policies`, DELETE `/policy-templates/delete-policy` (Admin and Sub Admin, no permission key). A template has a four-language title and a unique upper-case `policyCode`. The portal has no screen to manage templates; it only reads them for the dropdown.

API: GET `/policies/get-policies`, POST `/policies/add-update-policy`, DELETE `/policies/delete-policy`, PATCH `/policies/policy-status`, GET `/policy-templates/get-policies`.

Permissions:
- Route `/policy/create` needs any of `admin_policy_create_list`, `admin_policy_list`, `admin_policy_List` (one key is a typo variant).
- Add `admin_add_policy`; edit `admin_edit_policy` (server accepts either for add-update); delete `admin_delete_policy`.
- Status: server `admin_policy_status`; client accepts `admin_policy_status` or `admin_status_policy`. A role holding only `admin_status_policy` sees the switch but gets 406.

Push: `POLICY_CREATED` through `sendPolicyNotifications`, same recipient resolver as Announcements (Site Management gap, English text).

Bugs and oddities:
- The template dropdown calls the list without `limit`, so only the first 10 templates appear (server default).
- Save failure shows no toast (`handleApiError(data?.error)` gets the wrong shape).
- `console.log` left in the modal.
- File formats: none in practice (upload UI disabled).

Simplify: drop the template select unless the owner needs it, or prefill text from it; add a simple "Read by" count if acceptance is wanted (new feature, ask owner).

---

## 6. Support tickets

Files:
- Pages admin can reach: `pages/support-ticket/page.tsx` → `components/common/support-ticket/Admin/CompanySupportTicketList.tsx`; `pages/support-ticket/chat/page.tsx` → `components/common/support-ticket/Chat/ChatPage.tsx`.
- Not reachable by admin (route guard allows other types only): `support-ticket/admin`, `company`, `guard`, `guards`, `site`, `site-management`, `site-supervisor`.
- Also: `SupportTicketExportButtons.tsx`, `modals/AdminAssignTicketModal.tsx`, `modals/SupportTicketHistoryModal.tsx`, `helpers/supportTicketHelper.ts`, `actions/supportTicketAction.ts`.
- Backend: `routes/supportTicket/supportTicketRoutes.ts` (prefix `/support`), `controllers/supportTicket/supportChatController.ts` (about 2000 lines), `utils/helper/supportTicketHelper.ts`, `utils/validations/supportTicket/supportTicketValidator.ts`, `cronjobs/supportTicketCron.ts`, `routes/common/supportRoleCommonRouter.ts`.

Who raises tickets to admin: Company owners and Company staff roles. Admin sees only those (`userType` 3 or 4). Lower-level tickets (guards, sites) stay inside the company. A Sub Admin sees only tickets assigned to them, or to their role with no named users, and only when approved.

Status values:
- `status`: Close 0, Open/Pending 1, Responded 2.
- `reviewStatus`: Pending review 0, Approved (assigned) 1, Escalated 2.
- History actions: TICKET_CREATED, APPROVED, ASSIGNED, REASSIGNED, ESCALATED, CLOSED.

List screen: columns ID, User name, Subject, Ticket no, Assigned to, Review status (badge), Status, Created at, Action. Filters: Status (all, close, pending, responded; can come from `?status=` in the URL), Review status, User type (Company, Supervisor), date range, search. Page size 10. Export Excel and PDF with the same filters.

Actions per row:
- Assign (Admin only, when `canApprove`): open or escalated tickets that are not yet assigned. Modal: Sub Admin role (single select) and users of that role (multi-select). Sends `assignType` = Sub Admin.
- History: `SupportTicketHistoryModal`, from GET `/support/escalation-history`.
- Message: opens `support-ticket/chat?id=`.

Chat screen: ticket details, message list, composer. Message up to 2000 characters, emoji picker (`emoji-picker-react`), up to 5 files: images (jpg, jpeg, png, webp) 5 MB; video (mp4, avi, mov, mkv) 30 MB; pdf, doc, docx 30 MB. Close ticket with a confirm.

Rules the server enforces for admin:
- Admin cannot chat or close a company ticket once it is approved/assigned to a Sub Admin (`support.admin_cannot_chat_while_assigned`, `support.admin_cannot_update_status_while_assigned`).
- A Sub Admin can chat and close only tickets they can see.
- The admin's reply sets status to Responded (UNVERIFIED exact transition).

Reminders and escalation (`cronjobs/supportTicketCron.ts`, every 15 minutes, UTC): for tickets assigned to Sub Admins, a reminder after the admin setting `supportTicketReminderInterval` (default 1440 minutes) and reassignment back to Admin after `supportTicketEscalationInterval` (default 2880 minutes). Escalation time is counted from `assignedAt`, not from the last reply (UNVERIFIED whether a reply resets it). Messages are hardcoded English: `Please check the support ticket "…".` and `Support ticket "…" was reassigned to Admin due to inactivity.`

API:
- GET `/support/list-ticket` query `search, page, limit, status, reviewStatus, userType, fromDate, toDate`; UI uses `ticketId, userData.name, subject, ticketNo, assignedTo, reviewStatus, status, createdAt, canApprove, assignToRoleId, assignToUserIds`.
- GET `/support/ticket-details?id=`.
- GET `/support/chat-list` (paged messages).
- POST `/support/send-message` body `ticketId, message, mediaMessage[], msgType`.
- DELETE `/support/close-ticket?ticketId=`.
- POST `/support/assign-ticket` body `ticketId, assignType, assignTo, assignToUserIds[]` (server also accepts `assignmentNotes` ≤500; the admin modal does not send it).
- GET `/support/escalation-history?ticketId=`.
- GET `/support/export-ticket` (file).
- GET `/common/roles-list?type=support`, GET `/common/role-users?type=support&roleId=`.

Permissions:
- Route `/support-ticket` needs `admin_support_ticket_list`; `/support-ticket/chat` needs `admin_support_ticket_list` and `admin_support_ticket_view_chat`.
- Server: list, history, export `admin_support_ticket_list`; chat list adds `admin_support_ticket_view_chat`; send adds `admin_support_ticket_send_message`; close adds `admin_support_ticket_close`. Client checks the same keys.
- Assign: server allows Admin only (no Sub Admin). `/common/role-users` also excludes Sub Admin.

Realtime: emits `joinSupportChat` and `leaveSupportChat`; listens to `supportSendMessage`, `closeTicket`, `closeToPending`. Server also emits `createTicket`. Menu badge `pendingAdminSupportTickets`. Push types: SUPPORT_TICKET_CREATED, REPLY, CLOSED, ASSIGNED, ESCALATED, REMINDER.

Bugs and oddities:
- Admin creates no tickets; there is no "new ticket" for admin.
- Cron texts are English only.
- The 2000-character limit is client-side; server limit UNVERIFIED.

Simplify: show one plain status line ("Waiting for you", "Waiting for company", "Closed", "With Sub Admin Ali") instead of two status columns; open the chat when the row is clicked; make Assign a single "Give to…" list of people.

---

## 7. Inbox (direct and group chat)

Files: `pages/inbox/page.tsx` → `components/common/inbox/InboxPage.tsx` (about 3600 lines); `helpers/inboxSocketHelper.ts`; `context/SocketProvider.tsx`; `modals/ChatLocationMapModal.tsx`. Backend `socket/chatHandler.ts`, `services/chatService.ts`, `utils/helper/chatContactHelper.ts`, `utils/helper/chatGroupHelper.ts`, `utils/validations/chat/chatValidator.ts`. A legacy page `(chatLayout)/(withLayout)/chat/page.tsx` ("Chat Module" hardcoded) is not in `routeArray`, so it is blocked.

Who admin can chat with: Admin ↔ Company owners and Sub Admins. Sub Admin ↔ Company owners and Admin. Admin and Sub Admin can create groups with Admin, Sub Admin and Company owner members.

Message types (`MessageType`): text 1, image 2, video 3, audio 4, multiple attachments 5, location 6, system 7 (group events, not sendable), pdf 8, Word document 9. Limits: 5 files per message; image 5 MB, video 30 MB, audio 15 MB, pdf/doc 30 MB; text 2000 characters. No emoji picker (typed emoji only).

Features: contact list with filters All / Unread / Groups and search; reply to a message; edit own text within an edit window (from settings, `getChatEditWindowMinutes`); delete message; clear chat; delete conversation; share location (map modal); group create, rename, add and remove members, leave, delete. Unread counts per conversation and a menu badge (`chatUnreadCount`). No delivery or read ticks.

API: socket only (no REST for messages). Client → server events: `joinChat`, `leaveChat`, `chatGetContacts`, `chatGetInbox`, `chatGetMessages`, `chatSend`, `chatReply`, `chatEdit`, `chatDeleteMessage`, `chatRead`, `chatClear`, `chatDeleteConversation`, `chatCreateGroup`, `chatUpdateGroup`, `chatAddGroupMembers`, `chatRemoveGroupMember`, `chatLeaveGroup`, `chatDeleteGroup`, `chatGetGroupMembers`, `chatGroupEligibleContacts`. Server → client: `chatContacts`, `chatInbox`, `chatInboxUpdated`, `chatMessages`, `chatMessage`, `chatMessageEdited`, `chatMessageDeleted`, `chatReadDone`, `chatCleared`, `chatConversationDeleted`, `chatConversationStopped`, `chatConversationResumed`, `chatGroupCreated`, `chatGroupUpdated`, `chatGroupDeleted`, `chatGroupRemoved`, `chatGroupMembers`, `chatGroupMembersUpdated`, `chatGroupEligibleContacts`, `chatError`. Files upload through the shared upload plumbing first.

Permissions: none. Route `/inbox` has no key; menu item always shown.

Bugs and oddities:
- A Company staff role can start a chat with an admin, but the admin's reply is refused by `canUsersChat`.
- Edit window for admin is read from a company setting; admin has no company (UNVERIFIED fallback).

Simplify: hide group management behind one "New group" button; show a clear "Sent" / "Seen" mark (new) if the owner wants it; larger attach and send buttons.

---

## 8. Feedbacks

Files: `pages/feedbacks/page.tsx` (redirects to `feedbacks/guard`), `pages/feedbacks/{admin,company,site,guard}/page.tsx` → `components/common/feedback/AdminFeedbackList.tsx` (queries userType 1, 3, 6, 5); `actions/feedbackAction.ts`; `modals/GiveFeedbackModal.tsx` opened from `components/layout/userMenu.tsx` (shown to everyone except Admin). Backend `routes/feedback/feedback.route.ts`, `controllers/feedback/feedback.controller.ts`, `utils/validations/feedback/*`.

What feedback is: a rating (1 Very Bad … 5 Excellent), a topic (1 Feature, 2 Suggestion, 3 Bug, 4 Other), a description up to 300 characters and optional attachments, sent by any non-admin user.

Screen (menu labels: Sub Admin, Company, Site, Guard feedback): columns ID, Name (label depends on type), Topic, Satisfaction (emoji and label), Description, Created at, Action (View). Filters Topic and Rating; search on description. Page size 10. View modal shows the sender's email and mobile, topic, rating, description and documents.

Actions: view only. No reply, no status, no delete, no export.

API: GET `/feedback/get-feedbacks` (Admin and Sub Admin; server key `feedback_list`, "any" logic). POST `/feedback/add-feedback` (everyone but Admin; used by Sub Admin from the user menu).

Permissions: route and client `feedback_list`; server `feedback_list`.

Hardcoded English: `RATING_LABEL` map "Very Bad", "Bad", "Neutral", "Good", "Excellent" in the view modal.

Bugs and oddities:
- "Sub Admin Feedback" queries userType 1 (Admin), who cannot send feedback, so it is always empty. Sub Admin feedback (type 2) is never shown.
- Feedback from Company staff roles (4) and Site Supervisors (8) has no page.
- `console.log` left in the controller.

Simplify: one Feedback list with a "From" filter (all types), newest first, with the stars and the text visible in the row.

---

## 9. Masters → Incident types

Files: `pages/incident-reports/types/page.tsx` → `components/common/incident-report/IncidentTypeList.tsx`; `modals/IncidentTypeModal.tsx`; `actions/incidentTypeAction.ts`; backend `routes/incidentType/incidentTypeRoutes.ts`, `controllers/incidentType/incidentTypeController.ts`, `utils/validations/incidentType/incidentTypeValidator.ts`.

What it is: the system-wide list of incident categories that companies, sites and guards choose when filing an incident report. Defaults "Injury", "Fire", "Other" are seeded the first time the list is read when the collection is empty.

Screen: columns ID, Name (in the UI language, falls back to English), Status (switch with confirm), Edit. Status filter all / Active 1 / Inactive 2. Search across all four language titles. Page size 10. Sorted by English name.

Actions: Add, Edit, Toggle status. No delete (types are referenced by reports).

Form: Name in en, hi, ar, ur, each required.
| Rule | Client | Server |
|---|---|---|
| Length | 2–50, input `maxLength` 50 | 2–50 |
| Characters | letters, digits, space, `.`, `_`, `-` | same set |
| Unique | — | English name unique, case-insensitive (`incident_type.already_exists`) |

API: GET `/incident-types` query `page, limit, search, isActive`; POST `/incident-types` body `title{4}`; PUT `/incident-types` body `_id, title{4}`; PATCH `/incident-types/status?typeId=`; GET `/incident-types/active` (used by report creators, not admin).

Permissions: route `admin_incident_type_list`; add `admin_incident_type_add`; edit and status `admin_incident_type_update` (client and server agree).

Toasts: server message or `incident_type.success_created` / `success_updated`. Both list query keys are refreshed after save.

Simplify: fine as is; allow saving English only with a "translate later" warning if the owner accepts it.

---

## 10. CMS pages

Files: `pages/cms/page.tsx` → `components/common/cms/PrivacyPolicy/index.tsx` (holds the three tabs), `TermsCondition/index.tsx`, `EndUserLicense/index.tsx`, `CmsLanguageEditor.tsx`, `useCmsLanguageSave.ts`, `cmsLanguageContent.ts`; `actions/cmsAction.ts`. Public pages: `app/[lng]/privacy-policy/page.tsx`, `app/[lng]/terms-conditions/page.tsx`, `app/[lng]/end-user-license/page.tsx`. Backend `routes/cms/cmsRouter.ts`, `controllers/cms/cmsController.ts`, `utils/validations/cms/cmsValidator.ts`.

Pages: Privacy Policy (type 1), Terms and Conditions (type 2), End User License Agreement (type 3). No About or other pages.

Editor: tabs for the three pages, inner tabs for en, ar, hi, ur, each a ReactQuill editor (fixed 517 px height; Arabic and Urdu right-to-left). Images inside the HTML count as content. One Save button saves all four languages of that page.

Validation: every language required (text or an image) and at most 5000 characters of plain text. Client and server use the same rule. A language tab with an error is outlined in red and selected.

Storage: one record per owner account and type. Admin and Sub Admin save to the admin owner's record (`getCompanyIdFromUser`). Companies have their own records.

Where it shows:
- Public web pages call GET `/cms/public-cms?type=` with the `lang` header. The server returns the record owned by a userType 1 account (first match if several). They render HTML with `dangerouslySetInnerHTML`, unsanitized.
- The mobile apps (Flutter, Android, iOS) call GET `/cms/get-cms`, which returns the signed-in user's company record, not the admin one. If the company never wrote one, the app gets an empty object. So admin CMS text reaches only the public web pages (and through them any app that links to those URLs; UNVERIFIED).

API: GET `/cms/get-cms?type=&lang=` (edit view, all languages when `lang` is absent); POST `/cms/add-cms` body `type, descriptions{en,ar,hi,ur}`; GET `/cms/public-cms?type=` (no auth).

Permissions: route and menu `admin_cms_page_view`. Save button: Admin always; Sub Admin needs `admin_cms_update`. Server save needs both `admin_cms_page_view` and `admin_cms_update`; read needs `admin_cms_page_view`.

Bugs and oddities:
- `console.log({ response })` left in the public privacy page.
- Public endpoint defaults to Arabic when no `lang` header is sent.
- Page component names are swapped (the privacy page component is called `TermsCondition`).

Simplify: one page picker and one language picker instead of two tab rows; show "Last saved" time; warn before leaving with unsaved text.

---

## 11. SOS

Files: `pages/sos/page.tsx` (title "SOS History" hardcoded) → `components/common/sos/sosList.tsx`, `components/common/sos/SosDetailsModal.tsx`; `components/common/dashboard/DashboardSosAlerts.tsx` (dashboard widget); `actions/sosAction.ts`. `modals/SosSendModal.tsx` is for Site Management only. Backend `routes/sos/sosRoutes.ts`, `controllers/sos/sosController.ts`, `utils/validations/sos/sosValidator.ts`, `models/sosModel.ts`.

Who raises SOS: Guards, Site Management and Site Supervisors (POST `/sos/send-alert`). Recipients include the company, the site chain, and every active Admin and Sub Admin in the system.

Screen: a card list grouped by day (Today, Yesterday, Last week, then dates). Each card shows sender name and role (guard type title for guards), message or "Emergency SOS triggered", for guards the site management, site supervisors and company, address, coordinates, time. Date range filter. Export Excel and PDF. 50 per page with "View more". Empty state "No SOS found". Admin sees every SOS in the system.

Details modal (click a card): message, embedded Google Maps iframe and "Open in Google Maps" link, sender, site chain, responses newest first, and Reply.

Statuses: none. The model has no status, resolved flag or acknowledgement. Only a list of responses.

Actions: Reply (2–255 characters; Enter sends; not shown to the SOS creator). Export.

API: GET `/sos/history` query `page, limit, startDate, endDate` (YYYY-MM-DD); GET `/sos/details/:id`; POST `/sos/response` body `sosId, message` (2–255 on server and client); GET `/sos/export` query plus `exportType` (Excel or PDF), binary.

Permissions: route, menu, history, details and export `admin_sos_list`. POST `/sos/response` has no permission middleware, so any Sub Admin can reply through the API.

Realtime and sound: the server emits `sosAlert` with `{type: "new" | "reply", data}` to recipients. Only the dashboard widget listens (and asks `getActiveSosAlerts` on connect); it shows alerts from the last 10 minutes. The SOS page itself does not update live. No sound in the portal code. Push types `SOS_NOTIFICATION` and `SOS_RESPONSE`.

Hardcoded English: page title "SOS History", "Failed to add response" (details modal), several `|| "…"` fallbacks.

Bugs and oddities: the page does not refresh when a new SOS arrives; the optimistic reply shows the name "You" until reload.

Simplify: an always-visible red banner with sound for a new SOS; one "I'm on it" reply button with preset texts; a "Handled" status (new; ask owner).

---

## 12. Notifications (bell and page)

Files: `components/common/NotificationDropdown.tsx` (bell), `pages/notification/page.tsx` → `components/common/notification/notificationList.tsx`, `NotificationListSkeleton.tsx`, `components/common/NotificationDescription.tsx`, `modals/notificationViewModal.tsx` (about 825 lines); `actions/notificationAction.ts`. Backend `routes/notification/notificationRoutes.ts`, `controllers/notification/notificationController.ts`.

Bell: badge from socket `notificationCount`; opens a dropdown of the latest 10, grouped by day; click marks read and opens the details modal; "View all" opens the page.

Page: list grouped by day, 50 per page with "View more"; unread rows highlighted. Buttons: Read all (confirm), Delete all (confirm). Each row: open (marks read), delete (confirm). Empty state "No notifications".

Click-through: none. Clicking never navigates; it opens `notificationViewModal`, which picks a layout by `notificationType`: SOS and SOS response, support ticket created/reply/assigned/escalated/reminder/closed, and many company types (tasks, leave, complaints, selfie reminders, peer verification, incident reports, attendance approvals, manual entry, profile updates). Other types use a generic layout. Types an admin actually receives: SOS (1) and SOS response, support ticket types, and others owned by the other helpers (activation and delete requests; UNVERIFIED full list).

API: GET `/notification/list` query `page, limit, notificationType?`; PUT `/notification/read?notificationId=`; PUT `/notification/read-all`; DELETE `/notification/delete?notificationId=`; DELETE `/notification/delete-all`. All signed-in types; no permission keys. Broadcast notifications (`SEND_NOTIFICATION`) are one shared record; read and delete are tracked per user in `readBy` and `deletedBy`.

Realtime: socket `notification` with `{type: "new" | "read" | "readAll" | "delete" | "deleteAll", data}` keeps the page and badge in sync across tabs.

Simplify: let a click go straight to the related screen (ticket chat, SOS details) instead of a modal; keep "Mark all read"; hide "Delete all" behind a menu.

---

## 13. Also found

Admin-reachable routes in `routeArray` that neither helper's scope names:
- `/guard/list`, `/guard/view`, `/site/list`, `/site/view`: company drill-down lists for Admin (keys `company_list` plus `company_guard_*` / `company_site_*`). Probably reached from a company's detail page (UNVERIFIED; likely the companies helper's area).
- `/penalties/list`, `/penalties/details`: allowed for Admin and Sub Admin with no key, but no admin menu item; the list reads `companyId` from the signed-in user, so admin use is UNVERIFIED.
- `/payroll/salary-history`: allowed for Admin and Sub Admin with key `employee_salary_history_view`; no admin menu item (UNVERIFIED use).
- `/google_authenticator`: 2FA setup page (sign-in helper's area).
- Template demo pages under `pages/` (`table`, `chart`, `calendar`, `cart`, `payment-card`, `form`, `support`, `delivery`, `instruction`, `layout`) and the legacy `(chatLayout)/chat` page are not reachable by Admin (not listed for Admin, or not listed at all). Safe to drop.
- Backend policy template add and delete endpoints have no portal screen (see section 5).

No other Admin or Sub Admin menu entry falls outside the three helpers' scopes. "Leave Management" in `menuData.tsx` is company-only.

---

Counts: 27 routed admin pages in this scope (about 14 distinct layouts, plus 2 redirect-only routes), 13 forms (News, Announcement, Policy, Send notification, Send email, Note, Assign ticket, Ticket reply, Inbox message, Inbox group, Incident type, CMS editor, SOS reply), 50 REST endpoints called by these screens (plus 2 unused policy-template endpoints and about 20 inbox socket events).

## Open questions for the owner

1. Should Sub Admin notes be visible to Admin? Today they are saved but never shown.
2. The "Sub Admin Feedback" page is always empty and feedback from company staff roles and site supervisors has no page. Which senders should the new app show?
3. Should admin CMS text also reach the mobile apps? Today apps read the company's own CMS record only.
4. Do News, Announcements and Policies need to stay separate, or can they become one "Messages" feature with options (banner, policy)?
5. Do policies need "read and accepted" tracking? Nothing records it today.
6. Do policy templates need a management screen, or can the template link be dropped?
7. Should Site Management users receive announcement and policy pushes? The recipient resolver skips them.
8. Should push texts follow each recipient's language? Today announcements, policies and broadcast notifications push English only.
9. Should admin be able to target one company (or one person) instead of a whole user type?
10. Should the new app add scheduling for notifications and emails, and email templates? None exist today.
11. Should SOS get a status ("handled") and a sound alert? There is neither today.
12. Should admins be able to reply to Company staff roles in Inbox? The server refuses today although the staff can write first.
13. Should support ticket escalation count from the last reply instead of the assignment time?
14. Should the `newsUpdate` socket broadcast go only to the targeted users?
15. Which status key is correct for policies: `admin_policy_status` (server) or `admin_status_policy` (also accepted by the client)? And is `admin_policy_List` a real key?
