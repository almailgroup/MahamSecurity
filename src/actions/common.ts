'use server'

import { cookies } from "next/headers"

interface CommonErrorPayload {
    status?: number
    response?: { data: { error: any } }
    message?: string
}

export async function deleteCookies(key?: string) {
    if (key == "admin") {
        cookies().delete('security-admin')
    } else if (key == "company") {
        cookies().delete('security-cmp')
    } else if (key == "site") {
        cookies().delete('security-site')
    } else {
        cookies().delete('security')
    }
    cookies().delete('forgot-data')
}