import { ManualEntryRequestPayload } from "@/actions/manualEntryAction";
import { ManualEntryRequestStatus, UserType } from "@/actions/clientCommon";
import { resolveManualEntryRequestDisplayStatus } from "@/helpers/manualEntryShiftHelper";

export interface ManualEntryActionByUser {
    _id?: string;
    name?: string;
    userType?: number;
}

export function getManualEntryStatusActionTooltip(
    row: Pick<
        ManualEntryRequestPayload,
        "status" | "requestedByUser" | "appliedByUser" | "rejectedByUser"
    > & { displayStatus?: number | null },
    t: (key: string, options?: Record<string, string>) => string
): string | null {
    const displayStatus = resolveManualEntryRequestDisplayStatus(row);

    if (displayStatus === ManualEntryRequestStatus.PENDING) {
        const name = row.requestedByUser?.name?.trim();
        if (name) return t("attendance.manual_entry_requested_by", { name });
    }

    if (displayStatus === ManualEntryRequestStatus.APPLIED) {
        const name = row.appliedByUser?.name?.trim();
        if (name) return t("leave.approved_by_company", { name });
    }

    if (displayStatus === ManualEntryRequestStatus.REJECTED) {
        const name = row.rejectedByUser?.name?.trim();
        if (name) return t("leave.rejected_by_company", { name });
    }

    return null;
}
