"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: 1;
}

export interface SiteSupervisorListParams {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: string;
    siteId?: string;
    isPermission?: boolean;
}

type DocumentPayload = { name: string; size: number; type: string; path: string; thumbnail: string | null };

export interface SiteSupervisorPayload {
    name: string;
    email: string;
    mobile: string;
    password?: string;
    supervisorNumber?: string;
    gender: string;
    dateOfBirth: string | Date | null;
    height?: string;
    weight?: string;
    joinDate: string | null;
    address: string;
    city: string;
    state: string;
    country: string;
    countryId: string;
    stateId: string;
    cityId: string;
    notes?: string;
    profileImage?: string | null;
    nationality: string;
    civilId?: string | null;
    civilIdExpiryDate?: string | Date | null;
    passportNumber?: string | null;
    passportExpiryDate?: string | Date | null;
    drivingLicence?: string | null;
    drivingLicenceExpiryDate?: string | Date | null;
    presentAddress?: Record<string, string> | null;
    presentAddressCountryId?: string | null;
    presentAddressStateId?: string | null;
    presentAddressCityId?: string | null;
    isPresentSameAsPermanent?: boolean;
    qualification?: string | null;
    experience?: number | null;
    siteManagementIds: string[];
    leavePolicyId: string;
    weekOffDays: number[];
    siteSupervisorDocument: DocumentPayload[];
    removeDocument?: string[];
    siteSupervisorId?: string;
}

const toErrorResponse = (error: any) =>
    JSON.parse(
        JSON.stringify({
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status,
        })
    );

export async function siteSupervisorList(params: SiteSupervisorListParams) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.siteSupervisorList, { params });
        return response.data as DataResponse;
    } catch (error: any) {
        return toErrorResponse(error);
    }
}

export async function addSiteSupervisor(payload: SiteSupervisorPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addSiteSupervisor, payload);
        return response.data as DataResponse;
    } catch (error: any) {
        return toErrorResponse(error);
    }
}

export async function editSiteSupervisor(payload: SiteSupervisorPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editSiteSupervisor, payload);
        return response.data as DataResponse;
    } catch (error: any) {
        return toErrorResponse(error);
    }
}

export async function getOneSiteSupervisor(id: string, isPermission = false) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getSiteSupervisorDetails, {
            params: { siteSupervisorId: id, ...(isPermission ? { isPermission: true } : {}) },
        });
        return response.data as DataResponse;
    } catch (error: any) {
        return toErrorResponse(error);
    }
}

export async function deleteSiteSupervisor(id: string) {
    try {
        const response = await createAxiosPrivate().delete(ADMIN_API_URL.deleteSiteSupervisor, {
            params: { siteSupervisorId: id },
        });
        return response.data as DataResponse;
    } catch (error: any) {
        return toErrorResponse(error);
    }
}

export async function updateSiteSupervisorStatus(id: string) {
    try {
        const response = await createAxiosPrivate().patch(ADMIN_API_URL.updateSiteSupervisorStatus, undefined, {
            params: { siteSupervisorId: id },
        });
        return response.data as DataResponse;
    } catch (error: any) {
        return toErrorResponse(error);
    }
}
