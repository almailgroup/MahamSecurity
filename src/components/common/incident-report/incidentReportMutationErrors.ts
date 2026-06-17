import { INCIDENT_REPORT_MUTATION_BLOCKED_CODE } from "@/actions/incidentReportPermissions";

export const resolveIncidentReportMutationErrorMessage = (
    response: { error?: { error?: string }; message?: string } | null | undefined,
    t: (key: string) => string
): string => {
    const errorCode = response?.error?.error || response?.message;

    if (errorCode === INCIDENT_REPORT_MUTATION_BLOCKED_CODE) {
        return t("incident_report.edit_delete_blocked_company_action");
    }

    return response?.error?.error || t("common.failedToUpdate");
};
