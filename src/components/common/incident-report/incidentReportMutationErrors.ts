import { INCIDENT_REPORT_MUTATION_BLOCKED_CODE } from "@/actions/incidentReportPermissions";

export const resolveIncidentReportMutationErrorMessage = (
    response: { error?: { error?: string; message?: string } | string; message?: string } | null | undefined,
    t: (key: string) => string,
    action: "delete" | "update" = "update"
): string => {
    const fallback =
        action === "delete" ? t("common.failedToDelete") : t("common.failedToUpdate");
    const errorCode =
        typeof response?.error === "object" && response?.error !== null
            ? response.error.error || response.error.message
            : undefined;

    if (errorCode === INCIDENT_REPORT_MUTATION_BLOCKED_CODE || response?.message === INCIDENT_REPORT_MUTATION_BLOCKED_CODE) {
        return t("incident_report.edit_delete_blocked_company_action");
    }

    const rawMessage =
        typeof response?.error === "string"
            ? response.error
            : errorCode || response?.message;

    if (typeof rawMessage === "string" && rawMessage.trim() && !rawMessage.includes("<")) {
        return rawMessage;
    }

    return fallback;
};
