import { useMemo } from "react";
import { useQuery } from "react-query";
import { employeeAvailabilityApi } from "@/actions/employeeAvailabilityAction";
import {
    filterEmployeeAvailabilityByDaysLeft,
    mapEmployeeAvailabilityList,
} from "@/lib/dashboardGuardAvailability";
import { handleApiError } from "@/lib/validation";

type UseGuardAvailabilityQueryOptions = {
    search?: string;
    daysLeft?: string;
    page?: number;
    limit?: number;
    enabled?: boolean;
    exactMatch?: boolean;
    assigneeUserType?: number;
};

export const useGuardAvailabilityQuery = (options: UseGuardAvailabilityQueryOptions = {}) => {
    const { search = "", daysLeft = "", page, limit, enabled = true, exactMatch = false, assigneeUserType } = options;

    const query = useQuery(
        useMemo(
            () => ["guard-availability", search, daysLeft, page, limit, exactMatch, assigneeUserType],
            [search, daysLeft, page, limit, exactMatch, assigneeUserType]
        ),
        async () => {
            const apiParams: Parameters<typeof employeeAvailabilityApi>[0] = {
                search: search || undefined,
                page,
                limit,
                assigneeUserType,
            };

            if (daysLeft === "free") {
                apiParams.daysLeft = "free";
            } else if (daysLeft) {
                apiParams.daysLeft = daysLeft;
                if (exactMatch) {
                    apiParams.exactMatch = true;
                }
            }

            const response = await employeeAvailabilityApi(apiParams);

            if (response?.status === 2) {
                handleApiError(response);
                return { rows: [], total: 0 };
            }

            const items = Array.isArray(response?.data) ? response.data : [];
            const rows =
                daysLeft && daysLeft !== "free" && !exactMatch
                    ? mapEmployeeAvailabilityList(items)
                    : filterEmployeeAvailabilityByDaysLeft(mapEmployeeAvailabilityList(items), daysLeft, exactMatch);

            return {
                rows,
                total: response?.meta?.total ?? items.length,
            };
        },
        {
            enabled,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    return {
        rawRows: query.data?.rows ?? [],
        total: query.data?.total ?? 0,
        isLoading: query.isLoading,
        isFetching: query.isFetching,
        isError: query.isError,
    };
};
