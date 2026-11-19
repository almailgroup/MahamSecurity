import { UserType } from "@/actions/clientCommon";

export const routeArray = [
   {
      routeName: "/",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/dashboard",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/google_authenticator",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/notification",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/settings",
      permissionName: [
         { admin: ["admin_profile_view", "admin_changes_password", "smtp_view"] },
         { company: ["company_setting_view", "company_profile_view", "company_changes_password"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
      differentMatch: true,
   },
   {
      routeName: "/company",
      permissionName: [{ admin: ["company_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/guard/list",
      permissionName: [{ admin: ["company_list", "company_guard_list"] }, { company: ["employee_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/guard/view",
      permissionName: [
         { admin: ["company_list", "company_guard_view", "company_guard_list"] },
         { company: ["employee_list", "employee_view"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/site/list",
      permissionName: [{ admin: ["company_list", "company_site_list"] }, { company: ["site_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/site/view",
      permissionName: [
         { admin: ["company_list", "company_site_view", "company_site_list"] },
         { company: ["site_list", "site_view"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/package",
      permissionName: [{ admin: ["package_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/subadmin/list",
      permissionName: [{ admin: ["sub_admin_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/role/list",
      permissionName: [{ admin: ["admin_role_list"] }, { company: ["supervisor_role_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/role/add",
      permissionName: [
         { admin: ["admin_role_list", "admin_role_add"] },
         { company: ["supervisor_role_list", "supervisor_role_add"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/role/edit",
      permissionName: [
         { admin: ["admin_role_list", "admin_role_update"] },
         { company: ["supervisor_role_list", "supervisor_role_update"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/support-ticket",
      permissionName: [{ admin: ["admin_support_ticket_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/support-ticket/chat",
      permissionName: [
         { admin: ["admin_support_ticket_list", "admin_support_ticket_view_chat"] },
      ],
      userType: [
         UserType.ADMIN,
         UserType.SUB_ADMIN,
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_MANAGEMENT,
         UserType.GUARD,
      ],
   },
   {
      routeName: "/cms",
      permissionName: [{ admin: ["admin_cms_page_view"] }, { company: ["company_cms_page_view"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/send-notification",
      permissionName: [
         { admin: ["admin_send_notification_list"] },
         { company: ["company_send_notification_list"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/send-email",
      permissionName: [
         { admin: ["admin_send_email_list"] },
         { company: ["company_send_email_list", "company_send_email_add"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
      differentMatch: true,
   },
   {
      routeName: "/news",
      permissionName: [],
      userType: [
         UserType.ADMIN,
         UserType.SUB_ADMIN,
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_MANAGEMENT,
         UserType.GUARD,
      ],
   },
   {
      routeName: "/news/create",
      permissionName: [{ admin: ["admin_news_create_list"] }, { company: ["news_create_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
      differentMatch: true,
   },
   {
      routeName: "/news/assign",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/announcement",
      permissionName: [],
      userType: [
         UserType.ADMIN,
         UserType.SUB_ADMIN,
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_MANAGEMENT,
         UserType.GUARD,
      ],
   },
   {
      routeName: "/announcement/create",
      permissionName: [{ admin: ["admin_announcement_create_list"] }, { company: ["announcement_create_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
      differentMatch: true,
   },
   {
      routeName: "/announcement/assign",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/policy",
      permissionName: [],
      userType: [
         UserType.ADMIN,
         UserType.SUB_ADMIN,
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_MANAGEMENT,
         UserType.GUARD,
      ],
   },
    {
       routeName: "/policy/create",
       permissionName: [
          { admin: ["admin_policy_create_list", "admin_policy_list", "admin_policy_List"] },
          { company: ["policy_create_list", "policy_list", "policy_List"] }
       ],
       userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
       differentMatch: true,
    },
   {
      routeName: "/policy/assign",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/guard-type",
      permissionName: [{ company: ["employee_type_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/guard/add",
      permissionName: [{ company: ["employee_list", "employee_add"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/guard/edit",
      permissionName: [{ company: ["employee_list", "employee_update"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/site/add",
      permissionName: [{ company: ["site_add", "site_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/site-supervisor/list",
      permissionName: [{ company: ["site_supervisor_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/site-supervisor/add",
      permissionName: [{ company: ["site_supervisor_add", "site_supervisor_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/site-supervisor/edit",
      permissionName: [{ company: ["site_supervisor_update", "site_supervisor_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/site-supervisor/view",
      permissionName: [{ company: ["site_supervisor_view", "site_supervisor_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/site/edit",
      permissionName: [{ company: ["site_update", "site_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/shifting",
      permissionName: [{ company: ["shifting_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/instruction",
      permissionName: [{ company: ["instruction_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/scheduling",
      permissionName: [{ company: ["scheduling_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/scheduling/employee-availability",
      permissionName: [{ company: ["employee_availability_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/leave-policy",
      permissionName: [{ company: ["leave_policy_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/leave-policy/list",
      permissionName: [{ company: ["leave_policy_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD],
   },
   {
      routeName: "/leave-policy/add",
      permissionName: [{ company: ["leave_policy_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/leave-policy/view",
      permissionName: [{ company: ["leave_policy_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD],
   },
   {
      routeName: "/leave",
      permissionName: [{ company: ["leave_list"] }],
      userType: [
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_MANAGEMENT,
         UserType.SITE_SUPERVISOR,
      ],
   },
   {
      routeName: "/leave/details",
      permissionName: [{ company: ["leave_list", "leave_view"] }],
      userType: [
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_MANAGEMENT,
         UserType.SITE_SUPERVISOR,
      ],
   },
   {
      routeName: "/payroll/list",
      permissionName: [{ company: ["payroll_setting_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/payroll/salary-history",
      permissionName: [
         { admin: ["employee_salary_history_view"] },
         { company: ["payroll_setting_history_list"] },
      ],
      userType: [
         UserType.ADMIN,
         UserType.SUB_ADMIN,
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
      ],
   },
   {
      routeName: "/payroll/add",
      permissionName: [{ company: ["payroll_setting_list", "payroll_setting_add"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/payroll/edit",
      permissionName: [{ company: ["payroll_setting_list", "payroll_setting_update"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/payroll/payslip",
      permissionName: [{ company: ["payroll_setting_list", "payroll_summary"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/payroll/run",
      permissionName: [{ company: ["payroll_setting_list", "payroll_release"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/task",
      permissionName: [{ company: ["task_main_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/task/penalties",
      permissionName: [{ company: ["penalty_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/task-details",
      permissionName: [{ company: ["task_main_list", "task_scheduled_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   // {
   //    routeName: "/settings/availability-setting",
   //    permissionName: [{ company: ["availability_setting_view"] }],
   //    userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   // },
   {
      routeName: "/settings/holiday-setting",
      permissionName: [{ company: ["holiday_setting_view"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   // {
   //    routeName: "/settings/leave-setting",
   //    permissionName: [{ company: ["leave_setting_view"] }],
   //    userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   // },
   {
      routeName: "/visitor",
      permissionName: [{ company: ["visitor_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/attendance",
      permissionName: [{ company: ["attendance_list"] }],
      userType: [
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_MANAGEMENT,
         UserType.SITE_SUPERVISOR,
      ],
   },
   {
      routeName: "/attendance-approval",
      permissionName: [{ company: ["attendance_approval_list"] }],
      userType: [
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_MANAGEMENT,
         UserType.SITE_SUPERVISOR,
      ],
   },
   {
      routeName: "/attendance-approval/details",
      permissionName: [{ company: ["attendance_approval_list"] }],
      userType: [
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_MANAGEMENT,
         UserType.SITE_SUPERVISOR,
      ],
   },
   {
      routeName: "/manual-entry",
      permissionName: [{ company: ["manual_entry_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/manual-entry/details",
      permissionName: [{ company: ["manual_entry_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/complain",
      permissionName: [{ company: ["complaint_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/complain/site",
      permissionName: [{ company: ["complaint_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR],
   },
   {
      routeName: "/complain/site-management",
      permissionName: [{ company: ["complaint_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/complain/site-supervisor",
      permissionName: [{ company: ["complaint_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/complain/guard",
      permissionName: [{ company: ["complaint_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/complain/details",
      permissionName: [{ company: ["complaint_list", "complaint_view_details"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR],
   },
   {
      routeName: "/supervisor/list",
      permissionName: [{ company: ["supervisor_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/support-ticket/admin",
      permissionName: [],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/support-ticket/guard",
      permissionName: [{ company: ["supervisor_support_ticket_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/support-ticket/site",
      permissionName: [{ company: ["supervisor_support_ticket_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/support-ticket/site-management",
      permissionName: [{ company: ["supervisor_support_ticket_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/support-ticket/site-supervisor",
      permissionName: [{ company: ["supervisor_support_ticket_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/support-ticket/company",
      permissionName: [],
      userType: [UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/support-ticket/guards",
      permissionName: [],
      userType: [UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/guard-task",
      permissionName: [],
      userType: [UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/settings/common-setting",
      permissionName: [{ company: ["common_setting_view"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/admin-setting",
      permissionName: [{ admin: ["common_setting_view"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/settings/selfie-reminder-setting",
      permissionName: [{ company: ["selfie_reminder_setting_view"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/settings/grace-configuration",
      permissionName: [{ company: ["grace_setting_view"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/inbox",
      permissionName: [],
      userType: [
         UserType.ADMIN,
         UserType.SUB_ADMIN,
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.GUARD,
         UserType.SITE_MANAGEMENT,
         UserType.SITE_SUPERVISOR,
      ],
   },
   {
      routeName: "/sos",
      permissionName: [{ admin: ["admin_sos_list"] }, { company: ["sos_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/notes",
      permissionName: [{ company: ["employee_list_notes"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/notes/guard",
      permissionName: [{ admin: ["admin_employee_list_notes"] }, { company: ["employee_list_notes"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/notes/site",
      permissionName: [{ admin: ["admin_employee_list_notes"] }, { company: ["employee_list_notes"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/notes/site-supervisor",
      permissionName: [{ admin: ["admin_employee_list_notes"] }, { company: ["employee_list_notes"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/notes/company",
      permissionName: [{ admin: ["admin_employee_list_notes"] }, { company: ["employee_list_notes"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/notes/admin",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/profile-update-requests",
      permissionName: [{ company: ["view_request_profile_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/employee-activation-requests",
      permissionName: [{ company: ["account_delete_req_list"] }],
      userType: [
         UserType.ADMIN,
         UserType.SUB_ADMIN,
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_SUPERVISOR,
      ],
   },
   {
      routeName: "/incident-reports",
      permissionName: [],
      userType: [UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/incident-reports/site",
      permissionName: [],
      userType: [UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/incident-reports/site-management",
      permissionName: [],
      userType: [UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/incident-reports/site-supervisor",
      permissionName: [],
      userType: [UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/incident-reports/guard",
      permissionName: [],
      userType: [UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/incident-reports",
      permissionName: [{ company: ["incident_report_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/incident-reports/site",
      permissionName: [{ company: ["incident_report_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/incident-reports/site-management",
      permissionName: [{ company: ["incident_report_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/incident-reports/site-supervisor",
      permissionName: [{ company: ["incident_report_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/incident-reports/guard",
      permissionName: [{ company: ["incident_report_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/incident-reports/types",
      permissionName: [{ admin: ["admin_incident_type_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/penalty-options",
      permissionName: [{ company: ["penalty_option_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/feedbacks",
      permissionName: [{ admin: ["feedback_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/feedbacks/guard",
      permissionName: [{ admin: ["feedback_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/feedbacks/site",
      permissionName: [{ admin: ["feedback_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/feedbacks/company",
      permissionName: [{ admin: ["feedback_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/feedbacks/admin",
      permissionName: [{ admin: ["feedback_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/penalties/list",
      permissionName: [{ company: ["penalty_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/selfie-reminders/missed",
      permissionName: [{ company: ["missed_selfie_list"] }],
      userType: [
         UserType.COMPANY,
         UserType.COMPANY_ROLE,
         UserType.SITE_MANAGEMENT,
         UserType.SITE_SUPERVISOR,
      ],
   },
   {
      routeName: "/peer-verifications",
      permissionName: [{ company: ["peer_verification_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR],
   },
   {
      routeName: "/penalties/details",
      permissionName: [{ company: ["penalty_list", "penalty_view"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/assets/list",
      permissionName: [{ company: ["asset_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/assets/details",
      permissionName: [{ company: ["asset_list", "asset_view"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
   {
      routeName: "/assets/categories",
      permissionName: [{ company: ["asset_category_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/delivery/types",
      permissionName: [{ company: ["delivery_type_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE],
   },
   {
      routeName: "/delivery",
      permissionName: [{ company: ["delivery_list"] }],
      userType: [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT],
   },
];
