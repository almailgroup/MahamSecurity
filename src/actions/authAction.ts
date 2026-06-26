"use server";

import { ADMIN_API_URL, AUTH_API_URL } from "@/security/axios";
import type { YearWiseWeekoffPayload } from "@/lib/weekoffDates";
import { createAxiosPrivate } from "@/security/useAxios";
import { cookies } from "next/headers";
import { deleteCookies } from "./common";

export interface DataResponse {
    data?: any;
    meta?: any;
    error?: any;
    message?: string;
    status: 1;
}

interface LoginPayload {
    email: string;
    password: string;
    type: number;
}

export async function login(payload: LoginPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.login, payload);
        const responseDataObject: DataResponse = response.data;
        cookies().set("security", JSON.stringify({ accessToken: responseDataObject?.data?.accessToken, refreshToken: responseDataObject?.data?.refreshToken }));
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

export async function logout(deviceId: string, webUser: string) {
    try {
        const response = await createAxiosPrivate().patch(`${AUTH_API_URL.logout}?deviceId=${deviceId}`);
        const responseDataObject: DataResponse = response.data;
        deleteCookies(webUser ?? "");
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

interface ChangePasswordPayload {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
}

export async function changePassword(payload: ChangePasswordPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.changePassword, payload);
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

export interface ChangePasswordGuardSitePayload {
    userId: string;
    newPassword: string;
    confirmPassword: string;
}

export async function changePasswordGuardSite(payload: ChangePasswordGuardSitePayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.resetUserPassword, payload);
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

interface UpdateProfilePayload {
    email: string;
    mobile: number;
    name: string;
}

export async function updateProfile(payload: UpdateProfilePayload) {
    try {
        const response = await createAxiosPrivate().put(AUTH_API_URL.updateProfile, payload);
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

interface getProfilePayload {
    isPermission?: boolean;
}

export async function getProfile(params?: getProfilePayload) {
    try {
        const response = await createAxiosPrivate().get(AUTH_API_URL.profile, { params: params });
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

interface Google2faCheckLoginPayload {
    email?: string;
    otp: string;
    mobile?: string;
    type: number;
}

export async function google2faCheckLogin(payload: Google2faCheckLoginPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.google2faCheckLoginTime, payload);
        const responseDataObject: DataResponse = response.data;
        // cookies().set('security', JSON.stringify({ accessToken: responseDataObject?.data?.accessToken }))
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

interface generateGoogle2faLoginPayload {
    email: string;
}

export async function generateGoogle2faLogin(payload: generateGoogle2faLoginPayload) {
    try {
        const response = await createAxiosPrivate().put(AUTH_API_URL.generateGoogle2faLogin, payload);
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

interface google2faCheckPayload {
    email: string;
    otp: string;
}

export async function google2faCheck(payload: google2faCheckPayload) {
    try {
        const response = await createAxiosPrivate().put(AUTH_API_URL.google2faCheck, payload);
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

interface google2faVerifyPayload {
    otp: string;
}

export async function google2faVerify(payload: google2faVerifyPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.google2faVerify, payload);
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

interface forgotPasswordPayload {
    email?: string;
    mobile?: string;
}

export async function forgotPassword(payload: forgotPasswordPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.forgotPassword, payload);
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

interface verifyOtpPayload {
    otp: string;
    token: string;
    verifyType: number;
    type: number;
}

export async function verifyOtp(payload: verifyOtpPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.verifyOtp, payload);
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

interface resetPasswordPayload {
    password: string;
    confirmPassword: string;
    token: string;
    type: number;
}

export async function resetPassword(payload: resetPasswordPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.resetPassword, payload);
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

interface resendOtpPayload {
    preToken: string;
    type: number;
    loginUserType?: number;
}

export async function resendOtp(payload: resendOtpPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.resendOtp, payload);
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

export const updateCredential = async ({ type }: { type: Number }) => {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.sendOtpForOldCredential, {
            type,
        });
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
};

interface changeCredentialPayload {
    email?: string;
    mobile?: string;
    token: string;
    type: number;
}

export async function changeCredential(payload: changeCredentialPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.changeCredential, payload);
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

// company module
export async function getCompany(params: any) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.companyList, { params: params });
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

export interface AddCompanyPayload {
    userId?: string; // Optional, if it's an edit operation
    name: string;
    email: string;
    password?: string;
    mobile: string; // Should be string if input is from a text field
    package: string;
    packageId: string;
    expiryDate: Date;
    attendanceTimezone?: string;
}

export async function addCompanyApi(payload: AddCompanyPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addCompany, payload);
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

export interface editCompanyPayload {
    userId?: string; // Optional, if it's an edit operation
    name: string;
    email: string;
    mobile: string; // Should be string if input is from a text field
    package: string;
    packageId: string;
    expiryDate: Date;
    attendanceTimezone?: string;
}

export async function editCompanyApi(payload: editCompanyPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editCompany, payload);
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

export interface DeleteCompanyPayload {
    _id: string;
    name: string;
}

export async function deleteCompanyApi(payload: DeleteCompanyPayload) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteCompany}?userId=${payload._id}`, {});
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

export interface UpdateCompanyStatusPayload {
    _id: string;
    isActive: number;
    name: string;
}

export async function updateCompanyStatusApi(payload: any) {
    try {
        const response = await createAxiosPrivate().patch(
            `${ADMIN_API_URL.updateCompanyStatus}?userId=${payload._id}`,
            {} // empty body
        );
        return response.data;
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

//Packages
export async function getPackageApi(isPermission?: boolean) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.getPackage}?isPermission=${isPermission}`);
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

// Guard Type
export async function getGuardTypeList(params: any) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.guardTypeList, { params: params });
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

export interface AddGuardTypePayload {
    title: string;
}

export async function addGuardTypeApi(payload: AddGuardTypePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addGuardType, payload);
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

export interface EditGuardTypePayload {
    _id: string;
    title: string;
}

export async function editGuardTypeApi(payload: EditGuardTypePayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editGuardType, payload);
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

export interface DeleteGuardTypePayload {
    _id: string;
    title: string;
}

export async function deleteGuardTypeApi(payload: DeleteGuardTypePayload) {
    try {
        const response = await createAxiosPrivate().delete(ADMIN_API_URL.deleteGuardType, {
            data: { _id: payload._id }, // This sends body with DELETE
        });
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

export interface UpdateGuardTypeStatusPayload {
    _id: string;
    title: string;
    isActive: number;
}

export async function updateGuardTypeStatusApi(payload: UpdateGuardTypeStatusPayload) {
    try {
        const response = await createAxiosPrivate().patch(`${ADMIN_API_URL.updateGuardTypeStatus}?guardTypeId=${payload._id}`);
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

// Guard Module

interface guardListPayload {
    companyId?: string;
    page?: number;
    limit?: number;
    search?: string;
    isActive?: string;
    guardTypeId?: string;
    siteId?: string;
    isPermission?: boolean;
}
export async function getGuardList(params: guardListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.guardList, { params: params });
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

export interface GuardPresentAddressPayload {
    fullAddress?: string;
    country?: string;
    state?: string;
    city?: string;
    street?: string;
    zipCode?: string;
}

export interface AddGuardPayload {
    name: string;
    email: string;
    guardNumber?: string;
    mobile: string;
    password: string;
    gender: string;
    dateOfBirth: Date | null;
    height?: string;
    weight?: string;
    guardType: string;
    joinDate: string | Date | null;
    city: string;
    state: string;
    country: string;
    address: string;
    notes?: string;
    guardDocument: any[];
    location: {
        type: "Point";
        coordinates: [number, number];
    };
    countryId: string;
    stateId: string;
    cityId: string;
    /** Year-wise ISO dates (YYYY-MM-DD); optional on create */
    weekoffDates?: YearWiseWeekoffPayload[];
    /** Recurring week-off days: 0=Sunday … 6=Saturday */
    weekOffDays?: number[];
    profileImage?: string | null;
    // New fields
    nationality: string;
    civilId?: string | null;
    civilIdExpiryDate?: string | Date | null;
    passportNumber: string;
    passportExpiryDate: string | Date | null;
    drivingLicence?: string | null;
    drivingLicenceExpiryDate?: string | Date | null;
    presentAddress?: {
        fullAddress?: string;
        country?: string;
        state?: string;
        city?: string;
        street?: string;
        zipCode?: string;
    } | null;
    qualification?: string | null;
    experience?: number | null;
    siteId?: string | null;
    leavePolicyId?: string | null;
    selfieReminderInterval?: number | null;
    // Present address location ObjectIds
    presentAddressCountryId?: string | null;
    presentAddressStateId?: string | null;
    presentAddressCityId?: string | null;
    isPresentSameAsPermanent?: boolean;
}

export async function addGuardApi(payload: AddGuardPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addGuard, payload);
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

export interface UpdateGuardPayload {
    name: string;
    email: string;
    mobile: string;
    /** Employee / guard identifier; optional on update */
    guardNumber?: string;
    gender: string;
    dateOfBirth: Date | null;
    height?: string;
    weight?: string;
    guardType: string;
    joinDate: string | Date | null;
    city: string;
    state: string;
    country: string;
    address: string;
    notes: string | null;
    nationality?: string;
    civilId?: string;
    civilIdExpiryDate?: string | Date | null;
    passportNumber?: string;
    passportExpiryDate?: string | Date | null;
    drivingLicence?: string;
    drivingLicenceExpiryDate?: string | Date | null;
    presentAddress?: GuardPresentAddressPayload;
    qualification?: string;
    experience?: number;
    guardDocument: any[];
    removeDocument?: string[];
    location: {
        type: "Point";
        coordinates: [number, number];
    };
    countryId: string;
    stateId: string;
    cityId: string;
    guardId?: string;
    weekoffDates?: YearWiseWeekoffPayload[];
    /** Recurring week-off days: 0=Sunday … 6=Saturday */
    weekOffDays?: number[];
    profileImage?: string | null;
    siteId?: string | null;
    leavePolicyId?: string | null;
    selfieReminderInterval?: number | null;
    // Present address location ObjectIds
    presentAddressCountryId?: string | null;
    presentAddressStateId?: string | null;
    presentAddressCityId?: string | null;
    isPresentSameAsPermanent?: boolean;
}

export async function editGuardApi(payload: UpdateGuardPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editGuard, payload);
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

export async function deleteGuardApi(guardId: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteGuard}?guardId=${guardId}`);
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

export async function updateGuardStatusApi(guardId: string) {
    try {
        const response = await createAxiosPrivate().patch(`${ADMIN_API_URL.updateGuardStatus}?guardId=${guardId}`);
        return response.data;
    } catch (error: any) {
        return {
            error: error.response?.data || "Unknown error",
            status: 2,
            errorCode: error.response?.status,
        };
    }
}

export async function getGuardByIdApi(guardId: string, isPermission?: boolean) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.guardByIdApi}?guardId=${guardId}&isPermission=${isPermission}`);
        return response.data;
    } catch (error: any) {
        return {
            error: error.response?.data || "Unknown error",
            status: 2,
            errorCode: error.response?.status,
        };
    }
}

export async function getGuardDetailsList(companyId: string) {
    try {
        const response = await createAxiosPrivate().get(
            `${ADMIN_API_URL.getGuardsByCompany}?companyId=${companyId}`,
            {} // empty body
        );
        return response.data;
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

// country
export async function countriesList(params: any) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.countriesList, { params: params });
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

// State
export async function stateList(id: any) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.stateList}?country_id=${id}`);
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

// city
export async function citiesList(id: any) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.citiesList}?state_id=${id}`);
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

// Dashboard
export const dashboardCards = async () => {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.dashboardCards);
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
};

// Attendance counts for dashboard: onTime, notIn, late, onLeave
export const attendanceCounts = async () => {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.attendanceCounts);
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
};

interface PackageRevenueParams {
    year: string;
}

export const packageRevenue = async (params: PackageRevenueParams) => {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.packageRevenue, { params: params });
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
};

export const deleteAccount = async () => {
    try {
        const response = await createAxiosPrivate().delete(AUTH_API_URL.deleteAccount);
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
};

export interface CompanyNotesPayload {
    page?: number;
    limit?: number;
    search?: string;
    guardId?: string;
}

export async function getCompanyNotesList(params: CompanyNotesPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.companyGetNotesList, { params });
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

export interface GetNotesParams {
    page?: number;
    limit?: number;
    search?: string;
    userType?: number;
}

export async function getNotesApi(params: GetNotesParams) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getNotes, { params });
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

export interface NoteDocumentPayload {
    name: string;
    description?: string;
    type?: string;
    fileUrl: string;
    url: string;
    size?: number;
    _id?: string;
}

export interface AddNotePayload {
    _id?: string;
    noteId?: string;
    title: string;
    description: string;
    noteType: number;
    siteId?: string;
    companyId?: string;
    createdByType: number;
    createdById: string;
    document?: NoteDocumentPayload[];
    isDeleted?: number;
}

export async function addNoteApi(payload: AddNotePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.noteAddUpdate, payload);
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

export async function deleteNoteApi(noteId: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteNote}?noteId=${noteId}`);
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

// ─── Feedback Module ───────────────────────────────────────────────────────────

export interface GetFeedbacksParams {
    page?: number;
    limit?: number;
    search?: string;
    userType?: number;
}

export async function getFeedbacksApi(params: GetFeedbacksParams) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getFeedbacks, { params });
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

export interface FeedbackDocumentPayload {
    name: string;
    description?: string;
    type?: string;
    fileUrl: string;
    url: string;
    size?: number;
    _id?: string;
}

export interface AddFeedbackPayload {
    _id?: string;
    feedbackId?: string;
    title: string;
    description: string;
    feedbackType: number;
    siteId?: string;
    companyId?: string;
    createdByType: number;
    createdById: string;
    document?: FeedbackDocumentPayload[];
    isDeleted?: number;
}

export async function addFeedbackApi(payload: AddFeedbackPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.feedbackAddUpdate, payload);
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

export async function deleteFeedbackApi(feedbackId: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteFeedback}?feedbackId=${feedbackId}`);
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
