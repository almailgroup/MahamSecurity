import { UserType } from "@/actions/clientCommon";
import {
    IncidentReportType,
    type IncidentReportListPayload,
    type IncidentReportPayload,
    type IncidentReportResponse,
} from "@/actions/incidentReportTypes";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

// Convert MIME type string to numeric type code expected by backend
// 1 = image, 2 = pdf, 3 = video, 4 = other
const resolveDocumentTypeCode = (mimeType?: string): number => {
    if (!mimeType) return 4;
    if (mimeType.startsWith("image/")) return 1;
    if (mimeType === "application/pdf") return 2;
    if (mimeType.startsWith("video/")) return 3;
    return 4;
};

const resolveIncidentReportCreatedByType = (reportType: IncidentReportType): number =>
    reportType === IncidentReportType.GUARD ? UserType.GUARD : UserType.SITE_MANAGEMENT;

export type IncidentReportResponseOwner = "site" | "company";

export type IncidentReportListContext = {
    responseOwner: IncidentReportResponseOwner;
    contextId: string;
    isSiteUser: boolean;
};

export const resolveIncidentReportResponseOwner = (
    value: IncidentReportResponseOwner | boolean
): IncidentReportResponseOwner =>
    typeof value === "boolean" ? (value ? "site" : "company") : value;

export const isSiteResponseOwner = (owner: IncidentReportResponseOwner): boolean => owner === "site";

export const resolveIncidentReportListContext = (
    adminData: any,
    webUser?: string
): IncidentReportListContext => {
    const userType = Number(adminData?.userType);
    const slug = String(webUser || "").toLowerCase();
    // Company/admin portal must never use site response owner (avoids site response in company modal)
    const isCompanyPortal = ["company", "admin", "subadmin", "sub-admin"].includes(slug);
    const isSitePortal = slug === "site";
    const isSiteUserByType =
        userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;
    const isSiteUser = isSitePortal || (!isCompanyPortal && isSiteUserByType);

    if (isSiteUser) {
        return {
            responseOwner: "site",
            contextId: adminData?._id || adminData?.id || "",
            isSiteUser: true,
        };
    }

    if (userType === UserType.COMPANY_ROLE) {
        return {
            responseOwner: "company",
            contextId:
                adminData?.companyId ||
                adminData?.company?._id ||
                adminData?._id ||
                adminData?.id ||
                "",
            isSiteUser: false,
        };
    }

    return {
        responseOwner: "company",
        contextId: adminData?._id || adminData?.id || "",
        isSiteUser: false,
    };
};

export const resolveIncidentReportResponse = (
    report: IncidentReportPayload,
    owner: IncidentReportResponseOwner | boolean
): IncidentReportResponse | undefined => {
    const resolvedOwner = resolveIncidentReportResponseOwner(owner);
    const raw = resolvedOwner === "site" ? report.siteResponse : report.companyResponse;
    if (!raw) return undefined;
    // Handle both array (new schema) and single object (legacy/old data)
    if (Array.isArray(raw)) {
        if (raw.length === 0) return undefined;
        // Sort oldest → newest, return last (latest)
        const sorted = [...raw].sort((a, b) => {
            const aTime = (a as any).createdAt ? new Date((a as any).createdAt).getTime() : 0;
            const bTime = (b as any).createdAt ? new Date((b as any).createdAt).getTime() : 0;
            return aTime - bTime;
        });
        return sorted[sorted.length - 1];
    }
    return raw as unknown as IncidentReportResponse;
};

export const resolveAllIncidentReportResponses = (
    report: IncidentReportPayload,
    owner: IncidentReportResponseOwner | boolean
): IncidentReportResponse[] => {
    const resolvedOwner = resolveIncidentReportResponseOwner(owner);
    const raw = resolvedOwner === "site" ? report.siteResponse : report.companyResponse;
    if (!raw) return [];

    const arr: IncidentReportResponse[] = Array.isArray(raw)
        ? [...raw]
        : [raw as unknown as IncidentReportResponse];

    // Sort oldest → newest so last element is always the latest
    arr.sort((a, b) => {
        const aTime = (a as any).createdAt ? new Date((a as any).createdAt).getTime() : 0;
        const bTime = (b as any).createdAt ? new Date((b as any).createdAt).getTime() : 0;
        return aTime - bTime;
    });

    return arr;
};

export const getIncidentReportResponseTitle = (
    t: (key: string) => string,
    owner: IncidentReportResponseOwner,
    userType?: number
): string => {
    if (owner !== "site") {
        return t("incident_report.company_response");
    }
    if (Number(userType) === UserType.SITE_MANAGEMENT) {
        return t("incident_report.site_management_response") || t("incident_report.site_response");
    }
    if (Number(userType) === UserType.SITE_SUPERVISOR) {
        return t("incident_report.site_supervisor_response") || t("incident_report.site_response");
    }
    return t("incident_report.site_response");
};

export const buildIncidentReportListRequestParams = ({
    responseOwner,
    contextId,
    currentPage,
    limit,
    searchText,
    guardId,
    siteFilterId,
    siteSupervisorFilterId,
    reportType,
    creatorUserType,
    status,
}: {
    responseOwner: IncidentReportResponseOwner;
    contextId: string;
    currentPage: number;
    limit: number;
    searchText: string;
    guardId: string;
    /** Company-side Site Management filter (SM user id). */
    siteFilterId?: string;
    /** Company-side Site Supervisor filter (SS user id). */
    siteSupervisorFilterId?: string;
    reportType?: IncidentReportType;
    creatorUserType?: number;
    status?: string;
}): IncidentReportListPayload => {
    const params: IncidentReportListPayload = {
        page: currentPage,
        limit,
        search: searchText,
    };

    if (guardId) {
        params.guardId = guardId;
    }

    if (siteSupervisorFilterId) {
        params.siteSupervisorId = siteSupervisorFilterId;
    }

    if (creatorUserType != null) {
        params.reportType = creatorUserType;
    } else if (reportType) {
        params.reportType = resolveIncidentReportCreatedByType(reportType);
    }

    if (status) {
        params.status = status;
    }

    if (isSiteResponseOwner(responseOwner)) {
        params.siteId = contextId;
    } else {
        params.companyId = contextId;
        if (siteFilterId) {
            params.siteId = siteFilterId;
        }
    }

    return params;
};

export const formatIncidentReportResponseDocuments = (
    documents?: IncidentReportResponse["document"]
) => {
    if (!documents?.length) {
        return [];
    }

    return documents.map((doc: any) => {
        if (typeof doc === "string") {
            return {
                path: `${BASE_URL}/${doc}`,
                name: doc.split("/").pop() || doc,
                fileUrl: doc,
                url: doc,
            };
        }

        const fileKey = doc.fileUrl || doc.url || doc.path;
        return {
            path: fileKey?.startsWith("http") ? fileKey : `${BASE_URL}/${fileKey}`,
            name: doc.name,
            description: doc.description || "",
            _id: doc._id,
            fileUrl: fileKey,
            url: fileKey,
            type: doc.type || doc.fileType,
            size: doc.size,
            thumbnail: doc.thumbnail || "",
        };
    });
};

export const buildIncidentReportResponseDocumentPayload = (documents: any[]) => {
    const newFiles = documents.filter((item: any) => item.file && item.file instanceof File);
    const existingFiles = documents.filter(
        (item: any) => !(item.file && item.file instanceof File)
    );

    const formattedExistingFiles = existingFiles
        .map((file: any) => {
            const rawUrl =
                file.fileUrl ||
                file.url ||
                (file.path && !file.path.startsWith("blob:")
                    ? file.path.replace(`${BASE_URL}/`, "")
                    : "");

            return {
                name: file.name,
                description: file.description || "",
                type: file.type || file.fileType,
                fileUrl: rawUrl,
                url: rawUrl,
                size: file.size,
                thumbnail: file.thumbnail || "",
                ...(file._id ? { _id: file._id } : {}),
            };
        })
        .filter((file) => Boolean(file.fileUrl));

    return {
        newFiles: newFiles.map((item: any) => item.file as File),
        formattedExistingFiles,
    };
};
