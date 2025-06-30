import { UserType } from "@/actions/clientCommon";

export const routeArray = [
    {
        routeName: "/",
        permissionName: [],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/dashboard",
        permissionName: [],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/google_authenticator",
        permissionName: [],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/notification",
        permissionName: [],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/settings",
        permissionName: ["admin_profile_view", "admin_changes_password", "smtp_view", "company_setting_view", "company_profile_view", "company_changes_password"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/company",
        permissionName: ["company_list"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/guard/list",
        permissionName: ["company_guard_list", "guard_list"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/guard/view",
        permissionName: ["guard_view", "company_guard_view"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/site/list",
        permissionName: ["company_site_list", "site_list"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/site/view",
        permissionName: ["site_view", "company_site_view"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/package",
        permissionName: ["package_list"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/subadmin/list",
        permissionName: ["sub_admin_list"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/role/list",
        permissionName: ["admin_role_list", "supervisor_role_list"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/role/add",
        permissionName: ["admin_role_add", "supervisor_role_add"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/role/edit",
        permissionName: ["admin_role_update", "supervisor_role_update"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/support-ticket",
        permissionName: ["admin_support_ticket_list"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/support-ticket/chat",
        permissionName: ["admin_support_ticket_view_chat", "supervisor_support_ticket_view_chat"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/cms",
        permissionName: ["admin_cms_page_view", "company_cms_page_view"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/guard-type",
        permissionName: ["guard_type_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/guard/add",
        permissionName: ["guard_add"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/guard/edit",
        permissionName: ["guard_update"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/site/add",
        permissionName: ["site_add"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/site/edit",
        permissionName: ["site_update"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/shifting",
        permissionName: ["shifting_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/instruction",
        permissionName: ["instruction_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/scheduling",
        permissionName: ["scheduling_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/leave-policy",
        permissionName: ["leave_policy_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/leave",
        permissionName: ["leave_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/leave/details",
        permissionName: ["leave_view"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/payroll/list",
        permissionName: ["payroll_setting_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/payroll/add",
        permissionName: ["payroll_setting_add"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/payroll/edit",
        permissionName: ["payroll_setting_update"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/payroll/payslip",
        permissionName: ["payroll_summary"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/payroll/run",
        permissionName: ["payroll_release"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/task",
        permissionName: ["task_main_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/task-details",
        permissionName: ["task_scheduled_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/settings/availability-setting",
        permissionName: ["availability_setting_view"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/settings/holiday-setting",
        permissionName: ["holiday_setting_view"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/settings/leave-setting",
        permissionName: ["leave_setting_view"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/visitor",
        permissionName: ["visitor_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/attendance",
        permissionName: ["attendance_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/complain",
        permissionName: ["complaint_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/complain/details",
        permissionName: ["complaint_view_details"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/supervisor/list",
        permissionName: ["supervisor_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/support-ticket/admin",
        permissionName: ["supervisor_support_ticket_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/support-ticket/guard",
        permissionName: ["supervisor_support_ticket_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/support-ticket/site",
        permissionName: ["supervisor_support_ticket_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/support-ticket/guards",
        permissionName: [""],
        userType: [UserType.SITES]
    },
    {
        routeName: "/support-ticket/company",
        permissionName: [""],
        userType: [UserType.SITES]
    },
    {
        routeName: "/guard-task",
        permissionName: [""],
        userType: [UserType.SITES]
    },
];
