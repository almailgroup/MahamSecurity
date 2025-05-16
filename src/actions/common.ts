'use server'

import { cookies } from "next/headers"

interface CommonErrorPayload {
    status?: number
    response?: { data: { error: any } }
    message?: string
}

export async function deleteCookies() {
    cookies().delete('security')
    cookies().delete('forgot-data')

}