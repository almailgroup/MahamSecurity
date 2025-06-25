import { UserType } from "@/actions/clientCommon";

export const routeArray = [
    {
        routeName: "/dashboard",
        permissionName: [""],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.PATROLLING, UserType.MAINTENANCE, UserType.SITES]
    },
    {
        routeName: "/google_authenticator",
        permissionName: [""],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.PATROLLING, UserType.MAINTENANCE, UserType.SITES]
    },
    {
        routeName: "/settings",
        permissionName: [""],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.PATROLLING, UserType.MAINTENANCE, UserType.SITES]
    },
    {
        routeName: "/company",
        permissionName: ["company_list"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/guard-type",
        permissionName: ["guard_type_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/guard/list",
        permissionName: ["guard_list", "company_guard_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES, UserType.ADMIN, UserType.SUB_ADMIN]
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
        routeName: "/guard/view",
        permissionName: ["guard_view", "company_guard_view"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES, UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/site/list",
        permissionName: ["site_list", "company_site_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.ADMIN, UserType.SUB_ADMIN]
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
        routeName: "/site/view",
        permissionName: ["site_view", "company_site_view"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES, UserType.ADMIN, UserType.SUB_ADMIN]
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
        routeName: "/cms",
        permissionName: ["cms_list"],
        userType: [UserType.COMPANY, UserType.SUPERVISOR,UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/leave",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/leave/details",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/payroll/list",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/payroll/run",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/payroll/add",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/payroll/edit",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/task",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/task-details",
        permissionName: [""],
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
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/role/list",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/role/add",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/role/edit",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/subadmin/list",
        permissionName: [""],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN]
    },
    {
        routeName: "/supervisor/list",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/payroll/payslip",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/notification",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    // for company
    {
        routeName: "/support-ticket/admin",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/support-ticket/guard",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    {
        routeName: "/support-ticket/site",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR]
    },
    // for admin
    {
        routeName: "/support-ticket",
        permissionName: [""],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN]
    },
    // for site 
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
    // coomon chat page
    {
        routeName: "/support-ticket/chat",
        permissionName: [""],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    // Complain
    {
        routeName: "/complain",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },
    {
        routeName: "/complain/details",
        permissionName: [""],
        userType: [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]
    },

    {
        routeName: "/package",
        permissionName: ["package_list"],
        userType: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY]
    },
];
