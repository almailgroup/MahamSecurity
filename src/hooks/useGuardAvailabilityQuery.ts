import { useMemo } from "react";
import { useQuery } from "react-query";
import { fetchDashboardGuardAvailability } from "@/actions/dashboardGuardAvailabilityAction";
import { handleApiError } from "@/lib/validation";

export const useGuardAvailabilityQuery = (companyTimezone?: string) => {
    const query = useQuery(
        useMemo(() => ["guard-availability", companyTimezone], [companyTimezone]),
        async () => {
            const response = await fetchDashboardGuardAvailability(companyTimezone);
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return response.data ?? [];
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    return {
        rawRows: query.data ?? [],
        isFetching: query.isFetching,
        isError: query.isError,
    };
};
