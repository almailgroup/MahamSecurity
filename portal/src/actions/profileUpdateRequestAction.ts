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

export interface ActionByUser {
    _id: string;
    name: string;
    userType?: number;
}

export interface FieldChange<T = unknown> {
    currentValue?: T | null;
    requestedValue?: T | null;
}

export interface AddressFields {
    fullAddress?: string;
    country?: string;
    state?: string;
    city?: string;
}

export interface ProfileUpdateRequestPayload {
    _id: string;
    guardId: UserRef;
    companyId: UserRef;
    siteManagementId: UserRef;
    name?: FieldChange<string>;
    email?: FieldChange<string>;
    mobile?: FieldChange<string>;
    profileImage?: FieldChange<string>;
    gender?: FieldChange<string>;
    dateOfBirth?: FieldChange<string>;
    height?: FieldChange<string>;
    weight?: FieldChange<string>;
    nationality?: FieldChange<string>;
    civilId?: FieldChange<string>;
    civilIdExpiryDate?: FieldChange<string>;
    passportNumber?: FieldChange<string>;
    passportExpiryDate?: FieldChange<string>;
    drivingLicence?: FieldChange<string>;
    drivingLicenceExpiryDate?: FieldChange<string>;
    presentAddress?: FieldChange<AddressFields>;
    permanentAddress?: FieldChange<AddressFields>;
    qualification?: FieldChange<string>;
    experience?: FieldChange<number>;
    siteStatus: number;
    siteActionBy?: ActionByUser | null;
    siteActionedAt?: string;
    companyStatus: number;
    companyApprovedBy?: ActionByUser | string | null;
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
    startDate?: string;
    endDate?: string;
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
