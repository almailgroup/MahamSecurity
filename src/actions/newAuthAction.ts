"use server"

import { AUTH_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { cookies } from "next/headers";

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

export async function newLogin(payload: LoginPayload) {
    try {
        const response = await createAxiosPrivate().post(AUTH_API_URL.login, payload)
        const responseDataObject: DataResponse = response.data
        cookies().set('security', JSON.stringify({ accessToken: responseDataObject?.data?.accessToken, refreshToken: responseDataObject?.data?.refreshToken }))
        return responseDataObject
    } catch (error: any) {
        const responseErrorObject: DataResponse = error.response;
        throw responseErrorObject;
    }
}