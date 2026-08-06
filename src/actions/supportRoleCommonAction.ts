"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type { DataResponse } from "@/actions/complainTypes";

export type SupportRoleCommonModule = "complain" | "support" | "incident-reports";
export type SupportRoleCommonListType = "target" | "assign";

export async function fetchSupportRoleCommonRoles(
    module: SupportRoleCommonModule,
    listType: SupportRoleCommonListType = "assign"
) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.supportRoleCommonRolesList, {
            params: { module, ...(module === "complain" ? { listType } : {}) },
        });
        return response.data as DataResponse;
    } catch (error: any) {
        return JSON.parse(
            JSON.stringify({
                error: error.response?.data,
                status: 2,
                errorCode: error.response?.status,
            })
        );
    }
}

export async function fetchSupportRoleCommonGuardDefaultSite(params: {
    ticketId?: string;
    complainId?: string;
}) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.supportRoleCommonGuardDefaultSite, {
            params,
        });
        return response.data as DataResponse;
    } catch (error: any) {
        return JSON.parse(
            JSON.stringify({
                error: error.response?.data,
                status: 2,
                errorCode: error.response?.status,
            })
        );
    }
}

export async function fetchSupportRoleCommonRoleUsers(module: SupportRoleCommonModule, roleId: string) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.supportRoleCommonRoleUsers, {
            params: { module, roleId },
        });
        return response.data as DataResponse;
    } catch (error: any) {
        return JSON.parse(
            JSON.stringify({
                error: error.response?.data,
                status: 2,
                errorCode: error.response?.status,
            })
        );
    }
}
