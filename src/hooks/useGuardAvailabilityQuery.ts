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
};

export const useGuardAvailabilityQuery = (options: UseGuardAvailabilityQueryOptions = {}) => {
    const { search = "", daysLeft = "", page, limit, enabled = true, exactMatch = false } = options;

    const query = useQuery(
        useMemo(
            () => ["guard-availability", search, daysLeft, page, limit, exactMatch],
            [search, daysLeft, page, limit, exactMatch]
        ),
        async () => {
            const apiParams: Parameters<typeof employeeAvailabilityApi>[0] = {
                search: search || undefined,
                page,
                limit,
            };

            if (daysLeft === "free") {
                apiParams.daysLeft = "free";
            } else if (daysLeft && exactMatch) {
                const exactDays = Number(daysLeft);
                if (Number.isFinite(exactDays)) {
                    apiParams.exactDaysLeft = exactDays;
                }
            } else if (daysLeft) {
                apiParams.daysLeft = daysLeft;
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
                    : filterEmployeeAvailabilityByDaysLeft(mapEmployeeAvailabilityList(items), daysLeft);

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
        isFetching: query.isFetching,
        isError: query.isError,
    };
};
