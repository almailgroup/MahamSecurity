import { UserType } from "@/actions/clientCommon";

export const routeArray = [
   {
      routeName: "/",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/dashboard",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/google_authenticator",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/notification",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/settings",
      permissionName: [
         { admin: ["admin_profile_view", "admin_changes_password", "smtp_view"] },
         { company: ["company_setting_view", "company_profile_view", "company_changes_password"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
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
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/guard/view",
      permissionName: [
         { admin: ["company_list", "company_guard_view", "company_guard_list"] },
         { company: ["employee_list", "employee_view"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/site/list",
      permissionName: [{ admin: ["company_list", "company_site_list"] }, { company: ["site_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/site/view",
      permissionName: [
         { admin: ["company_list", "company_site_view", "company_site_list"] },
         { company: ["site_list", "site_view"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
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
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/role/add",
      permissionName: [
         { admin: ["admin_role_list", "admin_role_add"] },
         { company: ["supervisor_role_list", "supervisor_role_add"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/role/edit",
      permissionName: [
         { admin: ["admin_role_list", "admin_role_update"] },
         { company: ["supervisor_role_list", "supervisor_role_update"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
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
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES, UserType.GUARD],
   },
   {
      routeName: "/cms",
      permissionName: [{ admin: ["admin_cms_page_view"] }, { company: ["company_cms_page_view"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/send-notification",
      permissionName: [
         { admin: ["admin_send_notification_list"] },
         { company: ["company_send_notification_list"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/send-email",
      permissionName: [
         { admin: ["admin_send_email_list"] },
         { company: ["company_send_email_list"] },
      ],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/news",
      permissionName: [],
      userType: [
         UserType.ADMIN,
         UserType.SUB_ADMIN,
         UserType.COMPANY,
         UserType.SUPERVISOR,
         UserType.SITES,
         UserType.GUARD,
         UserType.PATROLLING,
         UserType.MAINTENANCE,
      ],
   },
   {
      routeName: "/news/create",
      permissionName: [{ admin: ["admin_news_create_list"] }, { company: ["news_create_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
      differentMatch: true,
   },
   {
      routeName: "/news/assign",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/announcement",
      permissionName: [],
      userType: [
         UserType.ADMIN,
         UserType.SUB_ADMIN,
         UserType.COMPANY,
         UserType.SUPERVISOR,
         UserType.SITES,
         UserType.GUARD,
         UserType.PATROLLING,
         UserType.MAINTENANCE,
      ],
   },
   {
      routeName: "/announcement/create",
      permissionName: [{ admin: ["admin_announcement_create_list"] }, { company: ["announcement_create_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
      differentMatch: true,
   },
   {
      routeName: "/announcement/assign",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/policy",
      permissionName: [],
      userType: [
         UserType.ADMIN,
         UserType.SUB_ADMIN,
         UserType.COMPANY,
         UserType.SUPERVISOR,
         UserType.SITES,
         UserType.GUARD,
         UserType.PATROLLING,
         UserType.MAINTENANCE,
      ],
   },
    {
       routeName: "/policy/create",
       permissionName: [
          { admin: ["admin_policy_create_list", "admin_policy_list", "admin_policy_List"] },
          { company: ["policy_create_list", "policy_list", "policy_List"] }
       ],
       userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
       differentMatch: true,
    },
   {
      routeName: "/policy/assign",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/guard-type",
      permissionName: [{ company: ["employee_type_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/guard/add",
      permissionName: [{ company: ["employee_list", "employee_add"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/guard/edit",
      permissionName: [{ company: ["employee_list", "employee_update"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/site/add",
      permissionName: [{ company: ["site_add", "site_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/site/edit",
      permissionName: [{ company: ["site_update", "site_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/shifting",
      permissionName: [{ company: ["shifting_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/instruction",
      permissionName: [{ company: ["instruction_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/scheduling",
      permissionName: [{ company: ["scheduling_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/scheduling/employee-availability",
      permissionName: [{ company: ["employee_availability_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/leave-policy",
      permissionName: [{ company: ["leave_policy_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/leave-policy/list",
      permissionName: [{ company: ["leave_policy_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD],
   },
   {
      routeName: "/leave-policy/add",
      permissionName: [{ company: ["leave_policy_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/leave-policy/view",
      permissionName: [{ company: ["leave_policy_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD],
   },
   {
      routeName: "/leave",
      permissionName: [{ company: ["leave_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/leave/details",
      permissionName: [{ company: ["leave_list", "leave_view"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/payroll/list",
      permissionName: [{ company: ["payroll_setting_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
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
         UserType.SUPERVISOR,
         UserType.SITES,
      ],
   },
   {
      routeName: "/payroll/add",
      permissionName: [{ company: ["payroll_setting_list", "payroll_setting_add"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/payroll/edit",
      permissionName: [{ company: ["payroll_setting_list", "payroll_setting_update"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/payroll/payslip",
      permissionName: [{ company: ["payroll_setting_list", "payroll_summary"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/payroll/run",
      permissionName: [{ company: ["payroll_setting_list", "payroll_release"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/task",
      permissionName: [{ company: ["task_main_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/task-details",
      permissionName: [{ company: ["task_main_list", "task_scheduled_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   // {
   //    routeName: "/settings/availability-setting",
   //    permissionName: [{ company: ["availability_setting_view"] }],
   //    userType: [UserType.COMPANY, UserType.SUPERVISOR],
   // },
   {
      routeName: "/settings/holiday-setting",
      permissionName: [{ company: ["holiday_setting_view"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   // {
   //    routeName: "/settings/leave-setting",
   //    permissionName: [{ company: ["leave_setting_view"] }],
   //    userType: [UserType.COMPANY, UserType.SUPERVISOR],
   // },
   {
      routeName: "/visitor",
      permissionName: [{ company: ["visitor_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/attendance",
      permissionName: [{ company: ["attendance_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/attendance-approval",
      permissionName: [{ company: ["attendance_approval_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/attendance-approval/details",
      permissionName: [{ company: ["attendance_approval_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/manual-entry",
      permissionName: [{ company: ["manual_entry_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/manual-entry/details",
      permissionName: [{ company: ["manual_entry_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/complain",
      permissionName: [{ company: ["complaint_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/complain/site",
      permissionName: [{ company: ["complaint_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/complain/guard",
      permissionName: [{ company: ["complaint_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/complain/details",
      permissionName: [{ company: ["complaint_list", "complaint_view_details"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/supervisor/list",
      permissionName: [{ company: ["supervisor_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/support-ticket/admin",
      permissionName: [],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/support-ticket/guard",
      permissionName: [{ company: ["supervisor_support_ticket_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/support-ticket/site",
      permissionName: [{ company: ["supervisor_support_ticket_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/support-ticket/guards",
      permissionName: [],
      userType: [UserType.SITES],
   },
   {
      routeName: "/support-ticket/company",
      permissionName: [],
      userType: [UserType.SITES],
   },
   {
      routeName: "/guard-task",
      permissionName: [],
      userType: [UserType.SITES],
   },
   {
      routeName: "/settings/common-setting",
      permissionName: [{ company: ["common_setting_view"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/admin-setting",
      permissionName: [{ admin: ["common_setting_view"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/settings/selfie-reminder-setting",
      permissionName: [{ company: ["selfie_reminder_setting_view"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/sos",
      permissionName: [{ admin: ["admin_sos_list"] }, { company: ["sos_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/notes",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/notes/guard",
      permissionName: [{ admin: ["admin_employee_list_notes"] }, { company: ["employee_list_notes"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/notes/site",
      permissionName: [{ admin: ["admin_employee_list_notes"] }, { company: ["employee_list_notes"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/notes/company",
      permissionName: [{ admin: ["admin_employee_list_notes"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/notes/admin",
      permissionName: [],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/profile-update-requests",
      permissionName: [{ company: ["view_request_profile_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/employee-activation-requests",
      permissionName: [{ company: ["account_delete_req_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/incident-reports",
      permissionName: [],
      userType: [UserType.SITES],
   },
   {
      routeName: "/incident-reports/site",
      permissionName: [],
      userType: [UserType.SITES],
   },
   {
      routeName: "/incident-reports/guard",
      permissionName: [],
      userType: [UserType.SITES],
   },
   {
      routeName: "/incident-reports",
      permissionName: [{ company: ["incident_report_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/incident-reports/site",
      permissionName: [{ company: ["incident_report_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/incident-reports/guard",
      permissionName: [{ company: ["incident_report_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
   {
      routeName: "/incident-reports/types",
      permissionName: [{ admin: ["admin_incident_type_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
   },
   {
      routeName: "/penalty-options",
      permissionName: [{ admin: ["admin_penalty_option_list"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN],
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
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/selfie-reminders/missed",
      permissionName: [{ company: ["missed_selfie_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/penalties/details",
      permissionName: [{ company: ["penalty_list", "penalty_view"] }],
      userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/assets/list",
      permissionName: [{ company: ["asset_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/assets/details",
      permissionName: [{ company: ["asset_list", "asset_view"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES],
   },
   {
      routeName: "/assets/categories",
      permissionName: [{ company: ["asset_category_list"] }],
      userType: [UserType.COMPANY, UserType.SUPERVISOR],
   },
];
