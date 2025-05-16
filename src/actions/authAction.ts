import { ADMIN_API_URL, AUTH_API_URL, axiosPrivate } from "@/security/axios"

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
        const response = await axiosPrivate.post(AUTH_API_URL.login, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

export async function logout() {
    try {
        const response = await axiosPrivate.patch(AUTH_API_URL.logout)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

interface ChangePasswordPayload {
    currentPassword: string,
    newPassword: string,
}

export async function changePassword(payload: ChangePasswordPayload) {
    try {
        const response = await axiosPrivate.post(AUTH_API_URL.changePassword, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

interface UpdateProfilePayload {
    email: string,
    mobile: number,
    name: string,
}

export async function updateProfile(payload: UpdateProfilePayload) {
    try {
        const response = await axiosPrivate.put(AUTH_API_URL.updateProfile, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

export async function getProfile() {
    try {
        const response = await axiosPrivate.get(AUTH_API_URL.profile)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

interface Google2faCheckLoginPayload {
    email: string,
    otp: string,
}

export async function google2faCheckLogin(payload: Google2faCheckLoginPayload) {
    try {
        const response = await axiosPrivate.post(AUTH_API_URL.google2faCheckLoginTime, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

interface generateGoogle2faLoginPayload {
    email: string,
}

export async function generateGoogle2faLogin(payload: generateGoogle2faLoginPayload) {
    try {
        const response = await axiosPrivate.put(AUTH_API_URL.generateGoogle2faLogin, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

interface google2faCheckPayload {
    email: string,
    otp: string,
}

export async function google2faCheck(payload: google2faCheckPayload) {
    try {
        const response = await axiosPrivate.put(AUTH_API_URL.google2faCheck, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

export async function forgotPassword(payload: any) {
    try {
        const response = await axiosPrivate.post(AUTH_API_URL.forgotPassword, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

export async function verifyOtp(payload: any) {
    try {
        const response = await axiosPrivate.post(AUTH_API_URL.verifyOtp, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response.data;
        throw responseErrorObject;
    }
}

export async function resetPassword(payload: any) {
    try {
        const response = await axiosPrivate.post(AUTH_API_URL.resetPassword, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

export async function resendOtp(payload: any) {
    try {
        const response = await axiosPrivate.post(AUTH_API_URL.resendOtp, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}


export async function permissionList() {
    try {
        const response = await axiosPrivate.get(ADMIN_API_URL.permissionList);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

export async function roleDetails(id: string) {
    try {
        const response = await axiosPrivate.get(`${ADMIN_API_URL.roleDetail}?id=${id}`);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

export async function getRole() {
    try {
        const response = await axiosPrivate.get(ADMIN_API_URL.roleDetail);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

export const updateCredential = async ({ type }: { type: Number }) => {
    try {
        const response = await axiosPrivate.post(AUTH_API_URL.sendOtpForOldCredential, {
            type
        })
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

export async function changeCredential(payload: any) {
    try {
        const response = await axiosPrivate.post(AUTH_API_URL.changeCredential, payload)
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}


// company module
export async function getCompany(params: any) {
  
  try {
    const response = await axiosPrivate.get(ADMIN_API_URL.companyList, {
      params,
    });

    console.log("Company Data Received:", response.data);
    return response.data;
  } catch (error: any) {
    console.log("Error in getCompany:", error);
    const responseErrorObject = error.response?.data || { error: "Unexpected error" };
    throw responseErrorObject;
  }
}


export async function addCompanyApi(payload: any) {
    try {
        
        const response = await axiosPrivate.post(ADMIN_API_URL.addCompany, payload);
     
        
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}


export async function editCompanyApi(payload: any) {
    try {
        const response = await axiosPrivate.put(ADMIN_API_URL.editCompany, payload);
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

export async function deleteCompanyApi(userId: string) {
    try {
        const response = await axiosPrivate.delete(ADMIN_API_URL.deleteCompany,  {
      params: { userId }
    });
        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}


export async function getPackageApi() {
    try {
        const response = await axiosPrivate.get(ADMIN_API_URL.getPackage);
        const responseDataObject: DataResponse = response.data
        
        return responseDataObject.data.packages;
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}

