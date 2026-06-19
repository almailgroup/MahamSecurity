"use client";

import { useState } from "react";
import { useQuery } from "react-query";
import { getGuardTypeList } from "@/actions/authAction";
import { sitesList } from "@/actions/siteAction";
import { getLeavePoliciesApi } from "@/actions/companyLeavePolicyAction";
import { handleApiError } from "@/lib/validation";

export type GuardFormPrerequisiteKey = "employeeType" | "site" | "leavePolicy";

export const GUARD_FORM_PREREQUISITES_QUERY_KEY = "guardFormPrerequisites";

export type GuardFormPrerequisiteGuardType = { _id: string; title: string; isActive?: number };
export type GuardFormPrerequisiteSite = { _id: string; name: string; isActive?: number };
export type GuardFormPrerequisiteLeavePolicy = { _id: string; policyName: string };

export interface GuardFormPrerequisitesResult {
    guardTypes: GuardFormPrerequisiteGuardType[];
    sites: GuardFormPrerequisiteSite[];
    leavePolicies: GuardFormPrerequisiteLeavePolicy[];
    missing: GuardFormPrerequisiteKey[];
    isReady: boolean;
}

async function fetchGuardFormPrerequisites(): Promise<GuardFormPrerequisitesResult> {
    const [guardTypeRes, siteRes, leavePolicyRes] = await Promise.all([
        getGuardTypeList({ page: 1, limit: 500, isPermission: true }),
        sitesList({ page: 1, limit: 500, isPermission: true }),
        getLeavePoliciesApi({ page: 1, limit: 500 }),
    ]);

    if (guardTypeRes?.status === 2) {
        handleApiError(guardTypeRes);
    }
    if (siteRes?.status === 2) {
        handleApiError(siteRes);
    }
    if (leavePolicyRes?.status === 2) {
        handleApiError(leavePolicyRes);
    }

    const guardTypes = ((guardTypeRes?.data ?? []) as GuardFormPrerequisiteGuardType[]).filter(
        (item) => item.isActive == 1
    );
    const sites = ((siteRes?.data ?? []) as GuardFormPrerequisiteSite[]).filter(
        (item) => item.isActive !== 0
    );
    const leavePolicies = ((leavePolicyRes?.data ?? []) as GuardFormPrerequisiteLeavePolicy[]).map(
        (item) => ({
            _id: item._id,
            policyName: item.policyName,
        })
    );

    const missing: GuardFormPrerequisiteKey[] = [];
    if (guardTypes.length === 0) {
        missing.push("employeeType");
    }
    if (sites.length === 0) {
        missing.push("site");
    }
    if (leavePolicies.length === 0) {
        missing.push("leavePolicy");
    }

    return {
        guardTypes,
        sites,
        leavePolicies,
        missing,
        isReady: missing.length === 0,
    };
}

function createGuardFormPrerequisitesQueryInstanceId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random()}`;
}

export function useGuardFormPrerequisites() {
    const [queryInstanceId] = useState(createGuardFormPrerequisitesQueryInstanceId);

    const query = useQuery(
        [GUARD_FORM_PREREQUISITES_QUERY_KEY, queryInstanceId],
        fetchGuardFormPrerequisites,
        {
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            staleTime: Number.POSITIVE_INFINITY,
            cacheTime: 0,
        }
    );

    return {
        prerequisites: query.data,
        isLoading: query.isLoading,
        isFetching: query.isFetching,
    };
}
