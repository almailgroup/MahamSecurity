'use server'

import { cookies } from "next/headers"

interface CommonErrorPayload {
    status?: number
    response?: { data: { error: any } }
    message?: string
}

export async function handleErrorCommonApiSideError(error: CommonErrorPayload): Promise<any> {
    if (error?.response?.data?.error) {
        let errorResponse = { error: error?.response?.data?.error, status: 2 }
        // throw errorResponse
        return errorResponse
    } else {
        return { error: error.message }
    }
}

export async function deleteCookies() {
    cookies().delete('security')
    cookies().delete('forgot-data')

}