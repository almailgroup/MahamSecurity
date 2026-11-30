    "use server";

    import { employeeAvailabilityApi } from "@/actions/employeeAvailabilityAction";
    import {
        mapEmployeeAvailabilityList,
        type GuardAvailabilityRow,
    } from "@/lib/dashboardGuardAvailability";

    export async function fetchDashboardGuardAvailability(): Promise<{
        status: number;
        data?: GuardAvailabilityRow[];
        error?: unknown;
    }> {
        try {
            const response = await employeeAvailabilityApi();

            if (response?.status === 2) {
                return { status: 2, error: response.error };
            }

            const items = Array.isArray(response?.data) ? response.data : [];
            const data = mapEmployeeAvailabilityList(items);

            return { status: 1, data };
        } catch (error) {
            return { status: 2, error };
        }
    }
