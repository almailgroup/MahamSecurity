"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: number;
}

export interface UserRef {
    _id: string;
    name: string;
}

export interface ProfileUpdateRequestPayload {
    _id: string;
    guardId: UserRef;
    companyId: UserRef;
    siteId: UserRef;
    name?: string;
    email?: string;
    mobile?: string;
    profileImage?: string;
    gender?: string;
    dateOfBirth?: string;
    height?: string;
    weight?: string;
    language?: string;
    notes?: string;
    nationality?: string;
    civilId?: string;
    civilIdExpiryDate?: string;
    passportNumber?: string;
    passportExpiryDate?: string;
    drivingLicence?: string;
    drivingLicenceExpiryDate?: string;
    presentAddress?: {
        fullAddress?: string;
        country?: string;
        state?: string;
        city?: string;
        street?: string;
        zipCode?: string;
    };
    presentAddressCountryId?: string;
    presentAddressStateId?: string;
    presentAddressCityId?: string;
    permanentAddress?: {
        fullAddress?: string;
        displayAddress?: string;
        country?: string;
        state?: string;
        city?: string;
        street?: string;
        zipCode?: string;
    };
    permanentAddressCountryId?: string;
    permanentAddressStateId?: string;
    permanentAddressCityId?: string;
    qualification?: string;
    experience?: number;
    siteStatus: number;
    siteActionedAt?: string;
    companyStatus: number;
    companyApprovedBy?: string;
    companyActionedAt?: string;
    status: number;
    rejectionReason?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface ListParams {
    page?: number;
    limit?: number;
    status?: string;
    siteStatus?: string;
    companyStatus?: string;
    siteId?: string;
    search?: string;
}

export async function getProfileUpdateRequestsApi(params: ListParams) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.profileUpdateRequestList, { params: params });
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

export interface ActionPayload {
    action: number;
    rejectionReason?: string;
}

export async function actionProfileUpdateRequestApi(requestId: string, payload: ActionPayload) {
    try {
        const response = await createAxiosPrivate().put(
            `${ADMIN_API_URL.profileUpdateRequestAction}/${requestId}/action`,
            payload
        );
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
