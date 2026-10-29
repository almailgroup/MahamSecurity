const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
console.log("API Base URL:", BASE_URL);

function path(root: any, sublink: any) {
   return `${root}${sublink}`;
}

const AUTH_API_URL = {
   login: path(BASE_URL, "/user/auth/login"),
   logout: path(BASE_URL, "/user/auth/log-out"),
   refreshToken: path(BASE_URL, "/user/auth/refresh-token"),
   generateGoogle2faLogin: path(BASE_URL, "/user/auth/generate-google-2fa"),
   google2faCheck: path(BASE_URL, "/user/auth/google-2fa-check"),
   google2faVerify: path(BASE_URL, "/user/auth/google-2fa-verify"),
   google2faCheckLoginTime: path(BASE_URL, "/user/auth/google2fa-login"),
   changePassword: path(BASE_URL, "/user/auth/change-password"),
   resetUserPassword: path(BASE_URL, "/user/auth/reset-user-password"),
   profile: path(BASE_URL, "/user/get-profile"),
   updateProfile: path(BASE_URL, "/user/update-personal-profile"),
   forgotPassword: path(BASE_URL, "/user/auth/forgot-password"),
   verifyOtp: path(BASE_URL, "/user/auth/verify-otp"),
   resetPassword: path(BASE_URL, "/user/auth/reset-password"),
   resendOtp: path(BASE_URL, "/user/auth/resend-otp"),
   sendOtpForOldCredential: path(BASE_URL, "/user/send-otp-old-cred"),
   changeCredential: path(BASE_URL, "/user/change-credential"),
   deleteAccount: path(BASE_URL, "/user/delete-account"),
   accountDeleteRequest: path(BASE_URL, "/user/account-delete-request"),
   deleteAccountRequest: path(BASE_URL, "/user/delete-account-request"),
};

const ADMIN_API_URL = {
   // uploadFile: path(BASE_URL, "/upload-file"),
   getUploadSignedUrl: path(BASE_URL, "/upload/get-upload-signed-url"),
   deleteS3File: path(BASE_URL, "/upload/delete-s3-file"),
   generateS3Thumbnail: path(BASE_URL, "/upload/generate-s3-thumbnail"),
   dashboardCards: path(BASE_URL, "/dashboard/get-dashboard"),
   todayAttendanceSummary: path(BASE_URL, "/dashboard/today-attendance-summary"),
   unassignedSiteManagements: path(BASE_URL, "/dashboard/unassigned-site-managements"),
   sitesWithoutAssignedGuard: path(BASE_URL, "/dashboard/sites-without-assigned-guard"),
   packageRevenue: path(BASE_URL, "/package/package-revenue-graph"),

   // company Module
   companyList: path(BASE_URL, "/company/get-company"),
   addCompany: path(BASE_URL, "/company/create-company"),
   editCompany: path(BASE_URL, "/company/update-company"),
   deleteCompany: path(BASE_URL, "/company/delete-company"),
   updateCompanyStatus: path(BASE_URL, "/company/update-status"),

   // Package Module
   getPackage: path(BASE_URL, "/package/get-package"),
   addPackage: path(BASE_URL, "/package/add-package"),
   editPackage: path(BASE_URL, "/package/update-package"),
   deletePackage: path(BASE_URL, "/package/delete-package"),

   // GuardType Module
   guardTypeList: path(BASE_URL, "/gaurd/get-guard-types"),
   addGuardType: path(BASE_URL, "/gaurd/add-guard-type"),
   editGuardType: path(BASE_URL, "/gaurd/update-guard-type"),
   deleteGuardType: path(BASE_URL, "/gaurd/delete-guard-type"),
   updateGuardTypeStatus: path(BASE_URL, "/gaurd/active-guard-types"),

   // Guard Module
   guardList: path(BASE_URL, "/gaurd/guard-list"),
   addGuard: path(BASE_URL, "/gaurd/add-guard"),
   editGuard: path(BASE_URL, "/gaurd/update-guard"),
   deleteGuard: path(BASE_URL, "/gaurd/delete-guard"),
   updateGuardStatus: path(BASE_URL, "/gaurd/guard-status"),
   guardByIdApi: path(BASE_URL, "/gaurd/get-guard"),
   getGuardsByCompany: path(BASE_URL, "/gaurd/guard-list"),
   sendManualNotification: path(BASE_URL, "/gaurd/send-manual-notification"),

   // Sites Module
   sitesList: path(BASE_URL, "/site/site-list"),
   addSite: path(BASE_URL, "/site/add-site"),
   editSite: path(BASE_URL, "/site/update-site"),
   updateSiteStatus: path(BASE_URL, "/site/site-status"),
   deleteSite: path(BASE_URL, "/site/delete-site"),
   getSiteDetails: path(BASE_URL, "/site/get-site"),
   getSitesByCompany: path(BASE_URL, "/site/site-list"),
   regenerateSiteQR: path(BASE_URL, "/site/regenerate-qr"),
   generateMySiteQR: path(BASE_URL, "/site/my-qr"),

   // Site Supervisor Module
   siteSupervisorList: path(BASE_URL, "/site-supervisor/list"),
   addSiteSupervisor: path(BASE_URL, "/site-supervisor/add"),
   editSiteSupervisor: path(BASE_URL, "/site-supervisor/update"),
   getSiteSupervisorDetails: path(BASE_URL, "/site-supervisor/get"),
   deleteSiteSupervisor: path(BASE_URL, "/site-supervisor/delete"),
   updateSiteSupervisorStatus: path(BASE_URL, "/site-supervisor/status"),

   // Scheduled Task
   getScheduledTask: path(BASE_URL, "/task/get-scheduled-task"),

   // country state and city list
   countriesList: path(BASE_URL, "/countries/list-countries"),
   stateList: path(BASE_URL, "/countries/list-states"),
   citiesList: path(BASE_URL, "/countries/list-cities"),

   // Email SMTP setting
   emailSettings: path(BASE_URL, "/email-smtp/create-email-settings"),
   getSettings: path(BASE_URL, "/email-smtp/get-email-settings"),

   // company setting
   companySettings: path(BASE_URL, "/company/create-company-settings"),
   getCompanySettings: path(BASE_URL, "/company/get-company-settings"),

   // Shifting Module
   shiftingList: path(BASE_URL, "/shifting/shift-list"),
   addShifting: path(BASE_URL, "/shifting/add-shifting"),
   editShifting: path(BASE_URL, "/shifting/update-shifting"),
   updateShiftingStatus: path(BASE_URL, "/shifting/shifting-status"),
   deleteShifting: path(BASE_URL, "/shifting/delete-shifting"),

   // Scheduling Module
   schedulingList: path(BASE_URL, "/scheduling/scheduling-list"),
   employeeAvailability: path(BASE_URL, "/scheduling/employee-availability"),
   addScheduling: path(BASE_URL, "/scheduling/add-scheduling"),
   editScheduling: path(BASE_URL, "/scheduling/update-scheduling"),
   changeSchedulePeriod: path(BASE_URL, "/scheduling/change-period"),
   cancelScheduling: path(BASE_URL, "/scheduling/cancel-scheduling"),
   deleteScheduling: path(BASE_URL, "/scheduling/delete-scheduling"),
   siteSchedulingList: path(BASE_URL, "/scheduling/assigned-schedules"),

   // instruction Module
   instructionList: path(BASE_URL, "/instruction/get-instruction"),
   addInstruction: path(BASE_URL, "/instruction/create-instruction"),
   editInstruction: path(BASE_URL, "/instruction/update-instruction"),
   deleteInstruction: path(BASE_URL, "/instruction/delete-instruction"),
   updateInstructionStatus: path(BASE_URL, "/instruction/update-instruction-status"),

   // leave-policy
   listLeavePolicy: path(BASE_URL, "/leave-policy/get-leave-policy1"),
   addLeavePolicy: path(BASE_URL, "/leave-policy/add-leave-policy1"),

   // company leave policy
   addCompanyLeavePolicy: path(BASE_URL, "/company-leave-policy/company-add-leave-policy"),
   getCompanyLeavePolicies: path(BASE_URL, "/company-leave-policy/company-get-leave-policies"),
   getCompanyLeaveTypes: path(BASE_URL, "/company-leave-policy/company-get-leave-types"),
   updateCompanyLeaveTypeStatus: path(BASE_URL, "/company-leave-policy/company-update-leave-type-status"),
   checkCompanyLeaveYearType: path(BASE_URL, "/company-leave-policy/company-check-leave-year-type"),
   updateCompanyLeaveType: path(BASE_URL, "/company-leave-policy/company-update-leave-type"),
   addCompanyLeaveType: path(BASE_URL, "/company-leave-policy/company-add-leave-type"),

   // holiday setting
   holidaySetting: path(BASE_URL, "/holiday-setting/add-holiday-setting"),
   getHolidaySetting: path(BASE_URL, "/holiday-setting/get-holiday-setting"),

   //availability setting
   availabilitySetting: path(BASE_URL, "/availability-setting/set-availability-setting"),
   getAvailabilitySetting: path(BASE_URL, "/availability-setting/get-availability-setting"),

   //visitor
   visitorLog: path(BASE_URL, "/visitor/get-visitors"),
   deleteVisitor: path(BASE_URL, "/visitor/delete-visitor"),
   visitorDetails: path(BASE_URL, "/visitor/visitor-details"),
   visitorScanHistory: path(BASE_URL, "/visitor/scan-history"),
   visitorPublicPass: path(BASE_URL, "/visitor/public/pass"),
   exportVisitors: path(BASE_URL, "/visitor/export"),

   //leave setting
   leaveSetting: path(BASE_URL, "/leave-setting/get-leave-setting"),
   createLeaveSetting: path(BASE_URL, "/leave-setting/add-leave-setting"),

   // leave
   leaveList: path(BASE_URL, "/leave/leave-list"),
   exportLeaveList: path(BASE_URL, "/leave/export"),
   approvedRejectLeave: path(BASE_URL, "/leave/update-leave-status"),
   getLeaveById: path(BASE_URL, "/leave/leave-details"),
   applyLeave: path(BASE_URL, "/leave/apply-leave"),
   leaveById: path(BASE_URL, "/leave"),
   siteLeaveList: path(BASE_URL, "/leave/get-site-leave-list"),
   bulkApprovedRejectLeave: path(BASE_URL, "/leave/bulk-update-leave-status"),
   guardLeavePolicyBase: path(BASE_URL, "/gaurd"),

   // attendance
   attendanceList: path(BASE_URL, "/attendance/daily-attendance/list"),
   exportAttendanceList: path(BASE_URL, "/attendance/daily-attendance/export-list"),
   manualAttendanceUpdate: path(BASE_URL, "/attendance/manual/update"),
   manualAttendanceCreate: path(BASE_URL, "/attendance/manual/create"),
   manualAttendanceTimes: path(BASE_URL, "/attendance/manual/times"),
   deleteAttendance: path(BASE_URL, "/attendance/delete_attendance"),
   attendanceApprovalList: path(BASE_URL, "/attendance/approval/list"),
   attendanceApprovalDetail: path(BASE_URL, "/attendance/approval/detail"),
   attendanceApprovalApprove: path(BASE_URL, "/attendance/approval/approve"),
   attendanceApprovalReject: path(BASE_URL, "/attendance/approval/reject"),
   attendanceApprovalRevokePenalty: path(BASE_URL, "/attendance/approval/revoke-penalty"),
   manualEntryList: path(BASE_URL, "/attendance/manual/list"),
   manualEntryDetail: path(BASE_URL, "/attendance/manual/detail"),
   manualEntryShiftContext: path(BASE_URL, "/attendance/manual/shift-context"),
   manualEntryApprove: path(BASE_URL, "/attendance/manual/approve"),
   manualEntryRevokePenalty: path(BASE_URL, "/attendance/manual/revoke-penalty"),
   manualEntryReject: path(BASE_URL, "/attendance/manual/reject"),
   manualEntryCancel: path(BASE_URL, "/attendance/manual/cancel"),

   // selfie reminders
   sendSelfieReminder: path(BASE_URL, "/selfie-reminders/send"),
   selfieReminderCheckedInGuards: path(BASE_URL, "/selfie-reminders/checked-in-guards"),
   missedSelfieReminders: path(BASE_URL, "/selfie-reminders/missed"),
   exportMissedSelfieReminders: path(BASE_URL, "/selfie-reminders/missed/export"),
   reviewSelfieReminder: path(BASE_URL, "/selfie-reminders"),
   revokeSelfieReminder: path(BASE_URL, "/selfie-reminders"),

   peerVerifications: path(BASE_URL, "/peer-verifications"),
   peerVerificationSites: path(BASE_URL, "/peer-verifications/sites"),
   peerVerificationCheckedInGuards: path(BASE_URL, "/peer-verifications/checked-in-guards"),
   peerVerificationColleagues: path(BASE_URL, "/peer-verifications/colleagues"),

   // PayRoll Module
   payrollList: path(BASE_URL, "/payroll/payroll-setting/list"),
   addPayroll: path(BASE_URL, "/payroll/payroll-setting/create"),
   editPayroll: path(BASE_URL, "/payroll/payroll-setting/update"),
   payrollByIdApi: path(BASE_URL, "/payroll/payroll-setting/get"),
   payrollSettingDateLimit: path(BASE_URL, "/payroll/payroll-setting/date-limit"),
   payrollSalaryHistory: path(BASE_URL, "/payroll/payroll-setting/history"),
   updateMultipleBankDetails: path(BASE_URL, "/payroll/payroll-setting/update-multiple-bank-details"),
   monthlySummary: path(BASE_URL, "/payroll/monthly-summary"),
   bulkMonthlySummary: path(BASE_URL, "/payroll/bulk-monthly-summary"),
   releaseSalary: path(BASE_URL, "/payroll/release"),
   downloadSalarySlip: path(BASE_URL, "/payroll/download-salary-slip"),
   dashboardSummury: path(BASE_URL, "/payroll/dashboard-summary"),
   monthlyPayrollStatus: path(BASE_URL, "/payroll/monthly-status"),
   payrollGuardList: path(BASE_URL, "/payroll/guard-list"),
   releaseSalaryInBulk: path(BASE_URL, "/payroll/release-bulk"),
   incompleteTaskPenalties: path(BASE_URL, "/payroll/incomplete-task-penalties"),
   decideIncompleteTaskPenalties: path(BASE_URL, "/payroll/incomplete-task-penalties/decide"),
   sendPayslipByEmail: path(BASE_URL, "/payroll/send-payslip-email"),
   updateBonusOvertime: path(BASE_URL, "/payroll/update-overtime-bonus"),
   updateSalary: path(BASE_URL, "/payroll/update-salary"),
   calculateSalary: path(BASE_URL, "/payroll/calculate-salary"),

   // Task Module
   taskList: path(BASE_URL, "/task/get-task"),
   taskActiveSchedules: path(BASE_URL, "/task/active-schedules"),
   addTask: path(BASE_URL, "/task/task-add-update"),
   editTask: path(BASE_URL, "/task/task-add-update"),
   deleteTask: path(BASE_URL, "/task/delete-task"),
   taskDetailsList: path(BASE_URL, "/task/get-task-details"),
   taskDetailsDelete: path(BASE_URL, "/task/delete-scheduled-task"),
   getTaskDetail: path(BASE_URL, "/task/get-scheduled-task"),
   approveScheduledTask: path(BASE_URL, "/task/approve-scheduled-task"),
   updateGuardTask: path(BASE_URL, "/task/guard/update-task"),
   updateTaskActiveStatus: path(BASE_URL, "/task/update-task-status"),
   exportTaskSummary: path(BASE_URL, "/task/export-task-summary"),
   exportScheduledTaskDetail: path(BASE_URL, "/task/export-scheduled-task-detail"),
   incompleteTaskPenaltyList: path(BASE_URL, "/task/incomplete-task-penalties"),
   revokeIncompleteTaskPenalty: path(BASE_URL, "/task/incomplete-task-penalties/revoke"),

   // Role
   roleList: path(BASE_URL, "/role/list"),
   addRole: path(BASE_URL, "/role/add"),
   editRole: path(BASE_URL, "/role/edit"),
   deleteRole: path(BASE_URL, "/role/delete"),
   roleDetails: path(BASE_URL, "/role/details"),
   updateRoleStatus: path(BASE_URL, "/role/update-status"),
   permissionList: path(BASE_URL, "/permission/list"),
   assignPermissionList: path(BASE_URL, "/role/permission-list"),
   roleTemplates: path(BASE_URL, "/role/role-templates"),

   // Subadmin
   subadminList: path(BASE_URL, "/role/get-sub-admin"),
   addSubadmin: path(BASE_URL, "/role/add-sub-admin"),
   editSubadmin: path(BASE_URL, "/role/update-sub-admin"),
   deleteSubadmin: path(BASE_URL, "/role/delete-sub-admin"),
   updateSubadminStatus: path(BASE_URL, "/role/update-sub-admin-status"),

   // Support Ticket
   createSupportTicket: path(BASE_URL, "/support/create-ticket"),
   sendMessage: path(BASE_URL, "/support/send-message"),
   ticketDetails: path(BASE_URL, "/support/ticket-details"),
   supportTicketList: path(BASE_URL, "/support/list-ticket"),
   supportChatList: path(BASE_URL, "/support/chat-list"),
   closeTicket: path(BASE_URL, "/support/close-ticket"),
   approveSupportTicket: path(BASE_URL, "/support/approve-ticket"),
   assignSupportTicket: path(BASE_URL, "/support/assign-ticket"),
   supportTicketEscalationHistory: path(BASE_URL, "/support/escalation-history"),
   exportSupportTicket: path(BASE_URL, "/support/export-ticket"),

   // notification
   notificationPushToken: path(BASE_URL, "/notification/push-token"),
   notificationList: path(BASE_URL, "/notification/list"),
   readNotification: path(BASE_URL, "/notification/read"),
   readAllNotification: path(BASE_URL, "/notification/read-all"),
   deleteNotification: path(BASE_URL, "/notification/delete"),
   deleteAllNotification: path(BASE_URL, "/notification/delete-all"),

   // complain
   complainAdd: path(BASE_URL, "/complain/add-complain"),
   complainList: path(BASE_URL, "/complain/get-complain"),
   complainEdit: path(BASE_URL, "/complain/update-complain"),
   complainDelete: path(BASE_URL, "/complain/delete-complain"),
   complainUpdateStatus: path(BASE_URL, "/complain/update-complain-status"),
   complainDetails: path(BASE_URL, "/complain/get-complain-one-details"),
   complainApprove: path(BASE_URL, "/complain/approve-complain"),
   complainReassign: path(BASE_URL, "/complain/reassign-complain"),
   exportComplain: path(BASE_URL, "/complain/export-complain"),

   // sos
   sosSendAlert: path(BASE_URL, "/sos/send-alert"),
   sosHistoryList: path(BASE_URL, "/sos/history"),
   sosResponse: path(BASE_URL, "/sos/response"),
   sosDetails: path(BASE_URL, "/sos/details"),
   sosExport: path(BASE_URL, "/sos/export"),

   // CMS Module
   listCms: path(BASE_URL, "/cms/get-cms"),
   listPublicCms: path(BASE_URL, "/cms/public-cms"),
   addCms: path(BASE_URL, "/cms/add-cms"),

   // Profile Update Request Module
   profileUpdateRequestList: path(BASE_URL, "/profile-update-requests"),
   profileUpdateRequestAction: path(BASE_URL, "/profile-update-requests"),

   // Employee Activation Request Module
   employeeActivationRequestList: path(BASE_URL, "/user/account-delete-request-list"),
   employeeActivationRequestApproveReject: path(BASE_URL, "/user/account-delete-request-approval-reject"),

   // Admin setting Module
   addUpdateAttandanceSetting: path(BASE_URL, "/setting/add-update-setting"),
   getAttandanceSettingList: path(BASE_URL, "/setting/get-setting"),
   getAttandanceSettingV2: path(BASE_URL, "/setting/v2/get-setting"),
   adminSetting: path(BASE_URL, "/admin-setting"),

   // Selfie Reminder Setting
   getSelfieReminderSetting: path(BASE_URL, "/setting/selfie-reminder"),
   updateSelfieReminderSetting: path(BASE_URL, "/setting/selfie-reminder"),

   // Shared support/complain role assignment (complain + support ticket)
   supportRoleCommonRolesList: path(BASE_URL, "/common/roles-list"),
   supportRoleCommonGuardDefaultSite: path(BASE_URL, "/common/guard-default-site"),
   supportRoleCommonRoleUsers: path(BASE_URL, "/common/role-users"),

   // Notes Module
   getNotes: path(BASE_URL, "/note/get-notes"),
   noteAddUpdate: path(BASE_URL, "/note/note-add-update"),
   deleteNote: path(BASE_URL, "/note/delete-note"),

   // Feedback Module
   getFeedbacks: path(BASE_URL, "/feedback/get-feedbacks"),
   addFeedback: path(BASE_URL, "/feedback/add-feedback"),

   // News Module
   newsList: path(BASE_URL, "/news/get-news"),
   addOrUpdateNews: path(BASE_URL, "/news/add-update-news"),
   deleteNews: path(BASE_URL, "/news/delete-news"),
   updateNewsStatus: path(BASE_URL, "/news/news-status"),

   // Announcement Module
   announcementList: path(BASE_URL, "/announcements/get-announcements"),
   addOrUpdateAnnouncement: path(BASE_URL, "/announcements/add-update-announcement"),
   deleteAnnouncement: path(BASE_URL, "/announcements/delete-announcement"),
   updateAnnouncementStatus: path(BASE_URL, "/announcements/announcement-status"),

   // Policy Module
   policyList: path(BASE_URL, "/policies/get-policies"),
   addOrUpdatePolicy: path(BASE_URL, "/policies/add-update-policy"),
   deletePolicy: path(BASE_URL, "/policies/delete-policy"),
   updatePolicyStatus: path(BASE_URL, "/policies/policy-status"),
   getPolicyTemplates: path(BASE_URL, "/policy-templates/get-policies"),

   // penalty
   createPenalty: path(BASE_URL, "/penalties"),
   getPenalties: path(BASE_URL, "/penalties"),
   exportPenalties: path(BASE_URL, "/penalties/export"),
   getPenaltySalaryLimit: path(BASE_URL, "/penalties/salary-limit"),
   getPenaltyById: path(BASE_URL, "/penalties"),
   reviewPenalty: path(BASE_URL, "/penalties"),

   createAsset: path(BASE_URL, "/assets"),
   getAssets: path(BASE_URL, "/assets"),
   getAssetById: path(BASE_URL, "/assets"),
   updateAsset: path(BASE_URL, "/assets"),
   updateAssetStatus: path(BASE_URL, "/assets"),
   deleteAsset: path(BASE_URL, "/assets"),
   createAssetAssignment: path(BASE_URL, "/assets/assignments"),
   reassignAssetGuard: path(BASE_URL, "/assets"),
   returnAssetById: path(BASE_URL, "/assets"),
   getAssetCategories: path(BASE_URL, "/assets/categories"),
   createAssetCategory: path(BASE_URL, "/assets/categories"),
   updateAssetCategory: path(BASE_URL, "/assets/categories"),
   updateAssetCategoryStatus: path(BASE_URL, "/assets/categories/status"),

   // Incident Types (admin master)
   getIncidentTypes: path(BASE_URL, "/incident-types"),
   getActiveIncidentTypes: path(BASE_URL, "/incident-types/active"),
   createIncidentType: path(BASE_URL, "/incident-types"),
   updateIncidentType: path(BASE_URL, "/incident-types"),
   updateIncidentTypeStatus: path(BASE_URL, "/incident-types/status"),

   // Penalty Options (company master)
   getPenaltyOptions: path(BASE_URL, "/penalty-options"),
   getActivePenaltyOptions: path(BASE_URL, "/penalty-options/active"),
   createPenaltyOption: path(BASE_URL, "/penalty-options"),
   updatePenaltyOption: path(BASE_URL, "/penalty-options"),
   updatePenaltyOptionStatus: path(BASE_URL, "/penalty-options/status"),

   // Incident Report Module
   listIncidentReports: path(BASE_URL, "/incident-report/list-incident-reports"),
   exportIncidentReports: path(BASE_URL, "/incident-report/export-incident-reports"),
   createIncidentReport: path(BASE_URL, "/incident-report/create-incident-report"),
   addIncidentReport: path(BASE_URL, "/incident-report/add-incident-report"),
   updateIncidentReport: path(BASE_URL, "/incident-report/update-incident-report"),
   deleteIncidentReport: path(BASE_URL, "/incident-report/delete-incident-report"),
   addSiteIncidentReportResponse: path(BASE_URL, "/incident-report/add-site-incident-response"),
   addCompanyIncidentReportResponse: path(BASE_URL, "/incident-report/add-company-incident-response"),
   updateSiteIncidentReportResponse: path(BASE_URL, "/incident-report/update-site-incident-response"),
   updateCompanyIncidentReportResponse: path(BASE_URL, "/incident-report/update-company-incident-response"),
   assignIncidentReport: path(BASE_URL, "/incident-report/assign-incident-report"),
   getIncidentAssignmentHistory: path(BASE_URL, "/incident-report/incident-assignment-history"),

   deliveryTypes: path(BASE_URL, "/delivery/types"),
   deliveryTypeStatus: path(BASE_URL, "/delivery/types/status"),
   deliveryList: path(BASE_URL, "/delivery/list"),
   deliveryDetails: path(BASE_URL, "/delivery/details"),
   deliveryCreate: path(BASE_URL, "/delivery/create"),
   deliveryAccept: path(BASE_URL, "/delivery/accept"),
   deliveryReceived: path(BASE_URL, "/delivery/received"),
   deliveryReview: path(BASE_URL, "/delivery/review"),
   deliveryClose: path(BASE_URL, "/delivery/close"),

   // Send Notification
   sendNotificationList: path(BASE_URL, "/send-notification/list"),
   sendNotificationSend: path(BASE_URL, "/send-notification/send"),
   sendNotificationResend: path(BASE_URL, "/send-notification/resend"),
   sendNotificationRoles: path(BASE_URL, "/send-notification/roles"),
   sendEmailList: path(BASE_URL, "/send-email/list"),
   sendEmailSend: path(BASE_URL, "/send-email/send"),

   // Attendance Grace Config
   graceConfig: path(BASE_URL, "/grace-config"),
   resolveGraceConfig: path(BASE_URL, "/grace-config/resolve"),

   // Guard Groups
   guardGroups: path(BASE_URL, "/guard-groups"),
};

export { ADMIN_API_URL, AUTH_API_URL };
