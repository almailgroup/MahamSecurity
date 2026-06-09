"use server";

import { getGuardList } from "@/actions/authAction";
import { schedulingListApi } from "@/actions/schedulingAction";
import {
    buildGuardAvailabilityRows,
    type GuardAvailabilityRow,
} from "@/lib/dashboardGuardAvailability";

export async function fetchDashboardGuardAvailability(
    attendanceTimezone?: string | null
): Promise<{ status: number; data?: GuardAvailabilityRow[]; error?: unknown }> {
    try {
        const [guardsResponse, schedulesResponse] = await Promise.all([
            getGuardList({ isActive: "1", page: 1, limit: 1000 }),
            schedulingListApi({ page: 1, limit: 2000, isCancel: "1" }),
        ]);

        if (guardsResponse?.status === 2) {
            return { status: 2, error: guardsResponse.error };
        }
        if (schedulesResponse?.status === 2) {
            return { status: 2, error: schedulesResponse.error };
        }

        const guards = Array.isArray(guardsResponse?.data) ? guardsResponse.data : [];
        const schedules = Array.isArray(schedulesResponse?.data) ? schedulesResponse.data : [];

        const data = buildGuardAvailabilityRows(guards, schedules, attendanceTimezone);

        return { status: 1, data };
    } catch (error) {
        return { status: 2, error };
    }
}
