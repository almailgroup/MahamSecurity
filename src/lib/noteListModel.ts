import { UserType } from "@/actions/clientCommon";
import {
    NoteType,
    resolveNoteTypeApiValue,
    type NoteListPayload,
} from "@/actions/noteTypes";

export type NoteListContextOwner = "site" | "company" | "admin";

export type NoteListContext = {
    contextOwner: NoteListContextOwner;
    contextId: string;
    isSiteUser: boolean;
    isAdminUser: boolean;
};

export const resolveNoteListContext = (adminData: any): NoteListContext => {
    const userType = adminData?.userType;
    const isSiteUser = userType === UserType.SITES;
    const isAdminUser = userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;

    if (isSiteUser) {
        return {
            contextOwner: "site",
            contextId: adminData?._id || adminData?.id || "",
            isSiteUser: true,
            isAdminUser: false,
        };
    }

    if (isAdminUser) {
        return {
            contextOwner: "admin",
            contextId: adminData?._id || adminData?.id || "",
            isSiteUser: false,
            isAdminUser: true,
        };
    }

    if (userType === UserType.SUPERVISOR) {
        return {
            contextOwner: "company",
            contextId:
                adminData?.companyId ||
                adminData?.company?._id ||
                adminData?._id ||
                adminData?.id ||
                "",
            isSiteUser: false,
            isAdminUser: false,
        };
    }

    return {
        contextOwner: "company",
        contextId: adminData?._id || adminData?.id || "",
        isSiteUser: false,
        isAdminUser: false,
    };
};

export const buildNoteListRequestParams = ({
    contextOwner,
    contextId,
    currentPage,
    limit,
    searchText,
    guardId,
    noteType,
}: {
    contextOwner: NoteListContextOwner;
    contextId: string;
    currentPage: number;
    limit: number;
    searchText: string;
    guardId: string;
    noteType: NoteType;
}): NoteListPayload => {
    const params: NoteListPayload = {
        page: currentPage,
        limit,
        search: searchText,
        noteType: resolveNoteTypeApiValue(noteType),
    };

    if (guardId) {
        params.guardId = guardId;
    }

    if (contextOwner === "site") {
        params.siteId = contextId;
    } else if (contextOwner === "company") {
        params.companyId = contextId;
    }

    return params;
};
