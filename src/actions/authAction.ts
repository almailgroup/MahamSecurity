"use server"

import { ADMIN_API_URL, AUTH_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { cookies } from "next/headers";
import { deleteCookies } from "./common";

export interface DataResponse {
    data?: any
    meta?: any
    error?: any
    message?: string
    status: 1
}

interface LoginPayload {
    email: string,
    password: string,
    type: number,
}

export async function login(payload: LoginPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.login, payload)
        const responseDataObject: DataResponse = response.data
        cookies().set('security', JSON.stringify({ accessToken: responseDataObject?.data?.accessToken, refreshToken: responseDataObject?.data?.refreshToken }))
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function logout() {
    try {
        const response = await createAxiosPrivate().patch(AUTH_API_URL.logout)
        const responseDataObject: DataResponse = response.data
        deleteCookies()
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

interface ChangePasswordPayload {
    currentPassword: string,
    newPassword: string,
}

export async function changePassword(payload: ChangePasswordPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.changePassword, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

interface UpdateProfilePayload {
    email: string,
    mobile: number,
    name: string,
}

export async function updateProfile(payload: UpdateProfilePayload) {
    try {
        const response = await createAxiosPrivate().put(AUTH_API_URL.updateProfile, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function getProfile() {
    try {
        const response = await createAxiosPrivate().get(AUTH_API_URL.profile)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

interface Google2faCheckLoginPayload {
    email: string,
    otp: string,
}

export async function google2faCheckLogin(payload: Google2faCheckLoginPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.google2faCheckLoginTime, payload);
        const responseDataObject: DataResponse = response.data
        cookies().set('security', JSON.stringify({ accessToken: responseDataObject?.data?.accessToken }))
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

interface generateGoogle2faLoginPayload {
    email: string,
}

export async function generateGoogle2faLogin(payload: generateGoogle2faLoginPayload) {
    try {
        const response = await createAxiosPrivate().put(AUTH_API_URL.generateGoogle2faLogin, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

interface google2faCheckPayload {
    email: string,
    otp: string,
}

export async function google2faCheck(payload: google2faCheckPayload) {
    try {
        const response = await createAxiosPrivate().put(AUTH_API_URL.google2faCheck, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function forgotPassword(payload: any) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.forgotPassword, payload)
        const responseDataObject: DataResponse = response.data
        cookies().set('forgot-data', JSON.stringify({ verifyType: responseDataObject?.data?.verifyType, type: responseDataObject?.data?.type }))
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function verifyOtp(payload: any) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.verifyOtp, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function resetPassword(payload: any) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.resetPassword, payload)
        const responseDataObject: DataResponse = response.data
        cookies().delete('forgot-data')
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function resendOtp(payload: any) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.resendOtp, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export const updateCredential = async ({ type }: { type: Number }) => {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.sendOtpForOldCredential, {
            type
        })
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function changeCredential(payload: any) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.changeCredential, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

// company module
export async function getCompany(params: any) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.companyList, { params: params, });
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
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
}

export async function addCompanyApi(payload: AddCompanyPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addCompany, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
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
}

export async function editCompanyApi(payload: editCompanyPayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editCompany, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export interface DeleteCompanyPayload {
    userId: string;
}

export async function deleteCompanyApi(payload: DeleteCompanyPayload) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteCompany}?userId=${payload.userId}`,
            {}
        );
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

interface UpdateCompanyStatusPayload {
    userId: string;
}

export async function updateCompanyStatusApi(payload: UpdateCompanyStatusPayload) {
    try {
        const response = await createAxiosPrivate().patch(
            `${ADMIN_API_URL.updateCompanyStatus}?userId=${payload.userId}`,
            {} // empty body
        );
        return response.data;
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}



//Packages
export async function getPackageApi() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getPackage);
        const responseDataObject: DataResponse = response.data
        return responseDataObject;
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

// Sites

export async function sitesList(params: any) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.sitesList, { params: params, });
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function updateSiteStatus(id: any) {
    try {
        const response = await createAxiosPrivate().patch(`${ADMIN_API_URL.updateSiteStatus}?siteId=${id}`);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function deleteSite(id: any) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteSite}?siteId=${id}`);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function addSite(payload: any) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addSite, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function editSite(payload: any) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editSite, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function getOneSite(id: any) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.getSiteDetails}?siteId=${id}`);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}


// Guard Type
export async function getGuardTypeList(params: any) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.guardTypeList, { params: params, });
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export interface AddGuardTypePayload {
    title: string;
}

export async function addGuardTypeApi(payload: AddGuardTypePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addGuardType, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export interface EditGuardTypePayload {
    _id: string;
    title: string;
}

export async function editGuardTypeApi(payload: EditGuardTypePayload) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editGuardType, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export interface DeleteGuardTypePayload {
  _id: string;
  title: string;
}

export async function deleteGuardTypeApi(payload: DeleteGuardTypePayload) {
    try {
        const response = await createAxiosPrivate().delete(ADMIN_API_URL.deleteGuardType, {
             data: { _id: payload._id } // This sends body with DELETE
        });
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export interface UpdateGuardTypeStatusPayload {
  _id: string;
  title: string;
  isActive: number;
}

export async function updateGuardTypeStatusApi(payload: UpdateGuardTypeStatusPayload) {
    try {
        const response = await createAxiosPrivate().patch(
            `${ADMIN_API_URL.updateGuardTypeStatus}?guardTypeId=${payload._id}`
        );
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}


// Guard Module
export async function getGuardList(params: any) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.guardList, { params: params, });
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}


export interface AddGuardPayload {
  name: string;
  email: string;
  mobile: string;
  password: string;
  gender: string;
  dateOfBirth: string;
  height: string;
  weight: string;
  language: string;
  guard: string;
  guardType: string;
  joinDate: string;
  street: string;
  city: string;
  state: string;
  country: string;
  zipcode: string;
  address: string;
  notes: string;
  guardDocument: any[]; // you can replace `any` with a specific file/document type
  location: {
    type: "Point";
    coordinates: [number, number];
  };
  countryId: string;
  stateId: string;
  cityId: string;
}

export async function addGuardApi(payload: AddGuardPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addGuard, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function editGuardApi(payload: any) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.editGuard, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function deleteGuardApi(_id: string) {
    try {
        const response = await createAxiosPrivate().delete(ADMIN_API_URL.deleteGuard, {
            data: { _id } // ✅ This sends body with DELETE
        });
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

export async function updateGuardStatusApi(guardId: string) {
    try {
        const response = await createAxiosPrivate().patch(
            `${ADMIN_API_URL.updateGuardStatus}?guardId=${guardId}`
        );
        return response.data;
    } catch (error: any) {
        return {
            error: error.response?.data || "Unknown error",
            status: 2
        };
    }
}


export async function getGuardByIdApi(guardId: string) {
    try {
        const response = await createAxiosPrivate().get(
            `${ADMIN_API_URL.guardByIdApi}?guardId=${guardId}`
        );
        return response.data;
    } catch (error: any) {
        return {
            error: error.response?.data || "Unknown error",
            status: 2
        };
    }
}

// country
export async function countriesList(params: any) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.countriesList, { params: params, });
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

// State
export async function stateList(id: any) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.stateList}?country_id=${id}`);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

// city
export async function citiesList(id: any) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.citiesList}?state_id=${id}`);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2
        }));
    }
}

