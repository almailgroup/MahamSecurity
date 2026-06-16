"use client";

export enum UserType {
    ADMIN = 1,
    SUB_ADMIN = 2,
    COMPANY = 3,
    SUPERVISOR = 4,
    GUARD = 5,
    PATROLLING = 6,
    MAINTENANCE = 7,
    SITES = 8,
}

export enum NotificationType {
    SOS_NOTIFICATION = 1,
    TASK_SCHEDULED = 2,
    TASK_STATUS_UPDATE = 3,
    LEAVE_APPLIED = 4,
    APPROVE_LEAVE = 5,
    REJECT_LEAVE = 6,
    SCHEDULING_CREATED = 7,
    COMPLAIN = 8,
    COMPLAIN_STATUS_UPDATE = 9,
    SUPPORT_TICKET_CREATED = 10,
    SUPPORT_TICKET_REPLY = 11,
    SUPPORT_TICKET_CLOSED = 12,
    LEAVE_APPLIED_ON_BEHALF = 13,
    COMPLAIN_ESCALATED = 14,
    SELFIE_REMINDER = 15,
    COMPLAIN_REPLY = 16,
    COMPLAIN_REPLY_AND_STATUS_UPDATE = 17,
    SOS_RESPONSE = 18,
    PROFILE_UPDATE_REQUESTED = 19,
    PROFILE_UPDATE_APPROVED = 20,
    PROFILE_UPDATE_REJECTED = 21,
    PROFILE_UPDATE_ESCALATED = 22,
    INCIDENT_REPORT_CREATED = 23,
    INCIDENT_REPORT_SITE_RESPONSE = 24,
    INCIDENT_REPORT_COMPANY_RESPONSE = 25,
}

export const resolveNotificationType = (value: unknown): number | undefined => {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }

    const asNumber = Number(value);
    return Number.isNaN(asNumber) ? undefined : asNumber;
};

export enum WebUserType {
    ADMIN_USER = "admin",
    COMPANY_USER = "company",
    SITE_USER = "site",
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const storageKeyName = (key: string) => {
    switch (key) {
        case WebUserType.ADMIN_USER:
            return "security-admin-saas-storage";
            break;
        case WebUserType.COMPANY_USER:
            return "security-cmp-saas-storage";
            break;
        case WebUserType.SITE_USER:
            return "security-site-saas-storage";
            break;
        default:
            return "storage";
            break;
    }
};

export const cookieKeyName = (key: string) => {
    switch (key) {
        case WebUserType.ADMIN_USER:
            return "security-admin";
            break;
        case WebUserType.COMPANY_USER:
            return "security-cmp";
            break;
        case WebUserType.SITE_USER:
            return "security-site";
            break;
        default:
            return "security";
            break;
    }
};

export const forgetPawdCookieKeyName = (key: string) => {
    switch (key) {
        case WebUserType.ADMIN_USER:
            return "forgot-data-admin";
            break;
        case WebUserType.COMPANY_USER:
            return "forgot-data-cmp";
            break;
        case WebUserType.SITE_USER:
            return "forgot-data-site";
            break;
    default:
            return "forgot-data";
            break;
    }
};

export enum ProfileUpdateStatus {
    PENDING = 0,
    APPROVED = 1,
    REJECTED = 2,
    ESCALATED = 3,
}
