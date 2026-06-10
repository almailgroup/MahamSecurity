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
    daysTillNextSchedule: number | null;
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
    daysTillNextSchedule: item.daysTillNextSchedule ?? null,
});

export const mapEmployeeAvailabilityList = (
    items: EmployeeAvailabilityItem[]
): GuardAvailabilityRow[] => items.map(mapEmployeeAvailabilityToRow);
