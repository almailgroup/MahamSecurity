import {
    manualEntryDetail,
    type ManualEntryHistoryGroup,
    type ManualEntryHistoryItem,
    type ManualEntryShiftContextPayload,
} from "@/actions/manualEntryAction";
import { formatManualEntryActionSummary } from "@/helpers/manualEntryShiftHelper";

export type ManualEntryDetailExtras = {
    shiftContext: ManualEntryShiftContextPayload | null;
    requestActionHistory: ManualEntryHistoryItem[];
    shiftActionHistoryByRequest: ManualEntryHistoryGroup[];
};

export async function loadManualEntryDetailExtras(
    requestId: string
): Promise<ManualEntryDetailExtras | null> {
    const response = await manualEntryDetail(requestId);
    if (response?.status === 2) return null;

    return {
        shiftContext: (response?.data?.shiftContext as ManualEntryShiftContextPayload | null) ?? null,
        requestActionHistory:
            (response?.data?.requestActionHistory as ManualEntryHistoryItem[] | undefined) ?? [],
        shiftActionHistoryByRequest:
            (response?.data?.shiftActionHistoryByRequest as ManualEntryHistoryGroup[] | undefined) ??
            [],
    };
}

/** @deprecated Use loadManualEntryDetailExtras */
export async function loadManualEntryShiftContext(
    requestId: string
): Promise<ManualEntryShiftContextPayload | null> {
    const extras = await loadManualEntryDetailExtras(requestId);
    return extras?.shiftContext ?? null;
}

export function formatManualEntryRequestLabel(t: (key: string, options?: Record<string, unknown>) => string, requestNumber: number) {
    return t("attendance.manual_entry_request_number", { number: requestNumber });
}

export function formatManualEntryHistoryActionTaken(
    entry: Pick<
        ManualEntryHistoryItem,
        "previousActionLabel" | "newActionLabel" | "supersededByRequestNumber"
    >,
    t?: (key: string, options?: Record<string, unknown>) => string
): string {
    if (entry.supersededByRequestNumber != null && t) {
        const requestLabel = formatManualEntryRequestLabel(t, entry.supersededByRequestNumber);
        return t("attendance.manual_entry_history_replaced_by", { request: requestLabel });
    }

    const previous = entry.previousActionLabel?.trim();
    const next = entry.newActionLabel?.trim();
    if (previous && previous !== "—" && previous !== next) {
        return `${previous} → ${next}`;
    }
    return next || "-";
}

export function formatManualEntryHistoryActionTypeLabel(
    t: (key: string) => string,
    actionType?: number | null
): string {
    return formatManualEntryActionSummary(t, actionType);
}

export type ManualEntryListUrlFilters = {
    shiftDate?: string;
    status?: number;
    fromDate?: string;
    toDate?: string;
};

export function buildManualEntryListHref(
    lng: string,
    webUser: string,
    filters?: ManualEntryListUrlFilters
): string {
    const params = new URLSearchParams();

    if (filters?.shiftDate) {
        params.set("shiftDate", filters.shiftDate);
    }
    if (filters?.status != null) {
        params.set("status", String(filters.status));
    }
    if (filters?.fromDate) {
        params.set("fromDate", filters.fromDate);
    }
    if (filters?.toDate) {
        params.set("toDate", filters.toDate);
    }

    const query = params.toString();
    return `/${lng}/${webUser}/manual-entry${query ? `?${query}` : ""}`;
}
