import type { EmployeeAvailabilityItem } from "@/actions/employeeAvailabilityAction";

export type GuardAvailabilityRow = {
    guardId: string;
    guardName: string;
    siteName: string;
    siteId: string;
    scheduleFrom: string | Date | null;
    scheduleTo: string | Date | null;
    daysRemaining: number | null;
    status: EmployeeAvailabilityItem["status"];
    isFreeGuard: boolean;
    isGapAlert: boolean;
    hasUpcomingScheduleGap: boolean;
    gapFreeDays: number | null;
};

export const mapEmployeeAvailabilityToRow = (
    item: EmployeeAvailabilityItem
): GuardAvailabilityRow => ({
    guardId: item.guardId,
    guardName: item.guardName,
    siteName: item.siteName || "—",
    siteId: item.siteId,
    scheduleFrom: item.scheduleFrom,
    scheduleTo: item.scheduleTo,
    daysRemaining: item.status === "free" ? null : item.daysLeft,
    status: item.status,
    isFreeGuard: item.status === "free",
    isGapAlert: item.status === "gap",
    hasUpcomingScheduleGap: Boolean(item.hasUpcomingScheduleGap),
    gapFreeDays: item.gapFreeDays ?? null,
});

export const mapEmployeeAvailabilityList = (
    items: EmployeeAvailabilityItem[]
): GuardAvailabilityRow[] => items.map(mapEmployeeAvailabilityToRow);

export const filterEmployeeAvailabilityByDaysLeft = (
    rows: GuardAvailabilityRow[],
    daysLeft: string,
    exactMatch = false
): GuardAvailabilityRow[] => {
    if (!daysLeft) {
        return rows;
    }

    if (daysLeft === "free") {
        return rows.filter((row) => row.status === "free" || row.isFreeGuard);
    }

    const exactDays = Number(daysLeft);
    if (!Number.isFinite(exactDays)) {
        return rows;
    }

    if (exactMatch) {
        return rows.filter((row) => row.daysRemaining === exactDays);
    }

    return rows.filter(
        (row) => row.daysRemaining !== null && row.daysRemaining >= 1 && row.daysRemaining <= exactDays
    );
};
