import { UserType } from "@/actions/clientCommon";
import {
    IncidentReportType,
    type IncidentReportListPayload,
    type IncidentReportPayload,
    type IncidentReportResponse,
} from "@/actions/incidentReportTypes";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const resolveIncidentReportCreatedByType = (reportType: IncidentReportType): number =>
    reportType === IncidentReportType.GUARD ? UserType.GUARD : UserType.SITES;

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

export const resolveIncidentReportListContext = (adminData: any): IncidentReportListContext => {
    const userType = adminData?.userType;
    const isSiteUser = userType === UserType.SITES;

    if (isSiteUser) {
        return {
            responseOwner: "site",
            contextId: adminData?._id || adminData?.id || "",
            isSiteUser: true,
        };
    }

    if (userType === UserType.SUPERVISOR) {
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
    return resolvedOwner === "site" ? report.siteResponse : report.companyResponse;
};

export const getIncidentReportResponseTitle = (
    t: (key: string) => string,
    owner: IncidentReportResponseOwner
): string =>
    owner === "site" ? t("incident_report.site_response") : t("incident_report.company_response");

export const buildIncidentReportListRequestParams = ({
    responseOwner,
    contextId,
    currentPage,
    limit,
    searchText,
    guardId,
    reportType,
}: {
    responseOwner: IncidentReportResponseOwner;
    contextId: string;
    currentPage: number;
    limit: number;
    searchText: string;
    guardId: string;
    reportType?: IncidentReportType;
}): IncidentReportListPayload => {
    const params: IncidentReportListPayload = {
        page: currentPage,
        limit,
        search: searchText,
    };

    if (guardId) {
        params.guardId = guardId;
    }

    if (reportType) {
        params.createdByType = resolveIncidentReportCreatedByType(reportType);
    }

    if (isSiteResponseOwner(responseOwner)) {
        params.siteId = contextId;
    } else {
        params.companyId = contextId;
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
                url: doc,
            };
        }

        const fileKey = doc.url || doc.fileUrl || doc.path;
        return {
            path: fileKey?.startsWith("http") ? fileKey : `${BASE_URL}/${fileKey}`,
            name: doc.name,
            _id: doc._id,
            url: fileKey,
            type: doc.type || doc.fileType,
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
                file.url ||
                file.fileUrl ||
                (file.path && !file.path.startsWith("blob:")
                    ? file.path.replace(`${BASE_URL}/`, "")
                    : "");

            return {
                name: file.name,
                size: file.size,
                type: file.type,
                url: rawUrl,
                ...(file._id ? { _id: file._id } : {}),
            };
        })
        .filter((file) => Boolean(file.url));

    return {
        newFiles: newFiles.map((item: any) => item.file as File),
        formattedExistingFiles,
    };
};
