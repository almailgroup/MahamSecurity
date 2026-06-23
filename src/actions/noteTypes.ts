import { UserType } from "@/actions/clientCommon";

export enum NoteType {
    GUARD = "guard",
    SITE = "site",
    COMPANY = "company",
    ADMIN = "admin",
}

export interface NoteUserInfo {
    _id?: string;
    name?: string;
    email?: string;
    mobile?: string;
    profileImage?: string;
}

export interface NotePayload {
    _id: string;
    title: string;
    description: string;
    createdAt?: string;
    noteType?: NoteType | number | string;
    userId?: NoteUserInfo | string;
    guardId?: NoteUserInfo | string;
    guard?: NoteUserInfo;
    siteId?: { _id?: string; name?: string } | string;
    site?: { _id?: string; name?: string };
    companyId?: { _id?: string; name?: string } | string;
    company?: { _id?: string; name?: string };
    user?: NoteUserInfo;
}

export interface NoteListPayload {
    page?: number;
    limit?: number;
    search?: string;
    guardId?: string;
    noteType?: number | string;
    siteId?: string;
    companyId?: string;
}

export interface AddNotePayload {
    title: string;
    description: string;
    noteType: number;
    siteId?: string;
    companyId?: string;
    createdByType: number;
    createdById: string;
}

export interface NoteDataResponse {
    data?: NotePayload[];
    meta?: {
        total?: number;
        page?: number;
        limit?: number;
    };
    error?: unknown;
    message?: string;
    status: number;
    errorCode?: number;
}

export const resolveNoteTypeApiValue = (noteType: NoteType): number => {
    switch (noteType) {
        case NoteType.GUARD:
            return UserType.GUARD;
        case NoteType.SITE:
            return UserType.SITES;
        case NoteType.COMPANY:
            return UserType.COMPANY;
        case NoteType.ADMIN:
            return UserType.ADMIN;
        default:
            return UserType.GUARD;
    }
};

export const getVisibleNoteTypes = (userType?: number): NoteType[] => {
    if (userType === UserType.SITES) {
        return [NoteType.GUARD, NoteType.SITE];
    }

    if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
        return [NoteType.GUARD, NoteType.SITE, NoteType.COMPANY, NoteType.ADMIN];
    }

    return [NoteType.GUARD, NoteType.SITE, NoteType.COMPANY];
};

export const canAddNoteForType = (userType: number | undefined, noteType: NoteType): boolean => {
    if (noteType === NoteType.GUARD) {
        return false;
    }

    if (noteType === NoteType.SITE) {
        return userType === UserType.SITES;
    }

    if (noteType === NoteType.COMPANY) {
        return userType === UserType.COMPANY || userType === UserType.SUPERVISOR;
    }

    if (noteType === NoteType.ADMIN) {
        return userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;
    }

    return false;
};

export const getNoteTypeTitleKey = (noteType: NoteType): string => {
    switch (noteType) {
        case NoteType.GUARD:
            return "notes.guard_notes";
        case NoteType.SITE:
            return "notes.site_notes";
        case NoteType.COMPANY:
            return "notes.company_notes";
        case NoteType.ADMIN:
            return "notes.admin_notes";
        default:
            return "notes.employee_notes";
    }
};

export const getAddNoteButtonLabelKey = (noteType: NoteType): string => {
    switch (noteType) {
        case NoteType.SITE:
            return "notes.add_site_note";
        case NoteType.COMPANY:
            return "notes.add_company_note";
        case NoteType.ADMIN:
            return "notes.add_admin_note";
        default:
            return "notes.add_note";
    }
};
