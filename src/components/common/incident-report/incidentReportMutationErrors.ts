import {
    INCIDENT_REPORT_MUTATION_BLOCKED_CODE,
    INCIDENT_REPORT_RESPONSE_BLOCKED_CODE,
    INCIDENT_REPORT_STATUS_REVERT_BLOCKED_CODE,
} from "@/actions/incidentReportPermissions";

export const resolveIncidentReportMutationErrorMessage = (
    response: { error?: { error?: string | Record<string, string>; message?: string } | string; message?: string } | null | undefined,
    t: (key: string) => string,
    action: "delete" | "update" | "response" = "update"
): string => {
    const fallback =
        action === "delete"
            ? t("common.failedToDelete")
            : action === "response"
              ? t("common.failedToUpdate")
              : t("common.failedToUpdate");
    const errorCode =
        typeof response?.error === "object" && response?.error !== null
            ? response.error.error || response.error.message
            : undefined;

    if (errorCode === INCIDENT_REPORT_MUTATION_BLOCKED_CODE || response?.message === INCIDENT_REPORT_MUTATION_BLOCKED_CODE) {
        return t("incident_report.edit_delete_blocked_company_action");
    }

    if (
        errorCode === INCIDENT_REPORT_RESPONSE_BLOCKED_CODE ||
        response?.message === INCIDENT_REPORT_RESPONSE_BLOCKED_CODE
    ) {
        return t("incident_report.closed_by_company_no_response");
    }

    if (
        errorCode === INCIDENT_REPORT_STATUS_REVERT_BLOCKED_CODE ||
        response?.message === INCIDENT_REPORT_STATUS_REVERT_BLOCKED_CODE
    ) {
        return t("incident_report.status_revert_blocked");
    }

    if (typeof errorCode === "object" && errorCode !== null) {
        const fieldMessages = Object.values(errorCode).filter(
            (value): value is string => typeof value === "string" && value.trim().length > 0
        );
        if (fieldMessages.length > 0) {
            return fieldMessages[0];
        }
    }

    const rawMessage =
        typeof response?.error === "string"
            ? response.error
            : typeof errorCode === "string"
              ? errorCode
              : response?.message;

    if (typeof rawMessage === "string" && rawMessage.trim() && !rawMessage.includes("<")) {
        return rawMessage;
    }

    return fallback;
};
