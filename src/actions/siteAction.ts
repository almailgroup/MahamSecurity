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

interface sitesListPayload {
    companyId?: string;
    page?: number;
    limit?: number;
    search?: string;
    isActive?: string;
    isPermission?: boolean;
}

export async function sitesList(params: sitesListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.sitesList, { params: params });
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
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

export async function updateSiteStatus(id: string) {
    try {
        const response = await createAxiosPrivate().patch(`${ADMIN_API_URL.updateSiteStatus}?siteId=${id}`);
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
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

export async function deleteSite(id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteSite}?siteId=${id}`);
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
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

interface addSitePayload {
    name: string;
    email: string;
    mobile: string;
    password: string;
    address: string;
    street?: string;
    city: string;
    state: string;
    country: string;
    zipcode?: string;
    countryId: string;
    stateId: string;
    cityId: string;
    latitude: number;
    longitude: number;
    /** Geofence radius from site center in kilometers (API / DB). */
    allowedRadius: number;
    selfieReminderCount?: number | null;
    selfieActionTimeoutMinutes?: number | null;
}

export async function addSite(payload: addSitePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addSite, payload);
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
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

interface editSitePayload {
    siteId: string;
    name: string;
    email: string;
    mobile: string;
    password?: string;
    address: string;
    street?: string;
    city: string;
    state: string;
    country: string;
    zipcode?: string;
    countryId: string;
    stateId: string;
    cityId: string;
    latitude?: number;
    longitude?: number;
    /** Kilometers */
    allowedRadius?: number;
    selfieReminderCount?: number | null;
    selfieActionTimeoutMinutes?: number | null;
}

export async function editSite(payload: editSitePayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editSite, payload);
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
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

export async function getOneSite(id: string, isPermission?: boolean) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.getSiteDetails}?siteId=${id}&isPermission=${isPermission}`);
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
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

interface getScheduledTaskPayload {
    page?: number;
    limit?: number;
    isActive?: number;
}

export async function getScheduledTask(params: getScheduledTaskPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getScheduledTask, { params: params });
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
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

// Single action for both generate and regenerate QR.
// Pass siteId for admin/supervisor managing a site (hits /site/regenerate-qr).
// Pass no siteId (selfService=true) for site user managing their own QR (hits /site/my-qr).
export async function updateSiteQR(siteId?: string) {
    try {
        const isSelfService = !siteId;
        const url = isSelfService ? ADMIN_API_URL.generateMySiteQR : ADMIN_API_URL.regenerateSiteQR;
        const payload = isSelfService ? {} : { siteId };
        const response = await createAxiosPrivate().post(url, payload);
        const responseDataObject: DataResponse = response.data;
        return responseDataObject;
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
