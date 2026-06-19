import {
    IncidentActionStatus,
    IncidentReportStatus,
    type IncidentReportPayload,
    type IncidentReportResponse,
} from "@/actions/incidentReportTypes";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

export type IncidentReportResponseOwner = "site" | "company";

const normalizeStatusKey = (value: string | number | undefined | null): string =>
    String(value ?? "").toLowerCase();

const incidentResponseActionLabelKeys: Record<string, string> = {
    [IncidentReportStatus.PENDING.toLowerCase()]: "incident_report.status_pending",
    [IncidentReportStatus.OPEN.toLowerCase()]: "incident_report.status_open",
    [IncidentReportStatus.UNDER_INVESTIGATION.toLowerCase()]: "incident_report.status_under_investigation",
    [IncidentReportStatus.CLOSE.toLowerCase()]: "incident_report.status_close",
};

const getIncidentResponseActionLabel = (
    action: string | number | undefined | null,
    t: (key: string) => string
): string => {
    if (action === undefined || action === null || action === "") {
        return t("incident_report.status_pending");
    }

    const labelKey = incidentResponseActionLabelKeys[normalizeStatusKey(action)];
    return labelKey ? t(labelKey) : String(action);
};

export const resolveIncidentReportResponseOwner = (
    isSiteContext: boolean
): IncidentReportResponseOwner => (isSiteContext ? "site" : "company");

export const resolveIncidentReportResponse = (
    report: IncidentReportPayload,
    owner: IncidentReportResponseOwner | boolean
): IncidentReportResponse | undefined => {
    const resolvedOwner =
        typeof owner === "boolean" ? resolveIncidentReportResponseOwner(owner) : owner;

    return resolvedOwner === "site" ? report.siteResponse : report.companyResponse;
};

export const resolveIncidentResponseActionValue = (
    responseData?: IncidentReportResponse
): string => {
    const action = responseData?.action;

    if (action === undefined || action === null || action === "") {
        return IncidentActionStatus.PENDING;
    }

    return String(action);
};

export const isIncidentResponseActionPending = (
    action: string | number | undefined | null
): boolean => {
    const normalized = normalizeStatusKey(action);
    return !normalized || normalized === IncidentReportStatus.PENDING.toLowerCase();
};

export const isIncidentResponseActionEditable = (
    responseData?: IncidentReportResponse
): boolean => isIncidentResponseActionPending(responseData?.action);

export const INCIDENT_RESPONSE_SELECTABLE_ACTIONS = [
    IncidentActionStatus.PENDING,
    IncidentActionStatus.UNDER_INVESTIGATION,
    IncidentActionStatus.CLOSE,
] as const;

export type IncidentResponseActionOption = {
    value: string;
    label: string;
};

export const getIncidentResponseActionOptions = (
    t: (key: string) => string,
    responseData?: IncidentReportResponse
): IncidentResponseActionOption[] => {
    const currentAction = resolveIncidentResponseActionValue(responseData);

    if (isIncidentResponseActionEditable(responseData)) {
        return INCIDENT_RESPONSE_SELECTABLE_ACTIONS.map((value) => ({
            value,
            label: getIncidentResponseActionLabel(value, t),
        }));
    }

    return [
        {
            value: currentAction,
            label: getIncidentResponseActionLabel(currentAction, t),
        },
    ];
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
