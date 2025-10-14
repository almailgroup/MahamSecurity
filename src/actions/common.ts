"use server";

import { cookies } from "next/headers";

interface CommonErrorPayload {
    status?: number;
    response?: { data: { error: any } };
    message?: string;
}

export async function deleteCookies(key?: string) {
    if (key == "admin") {
        cookies().delete("security-admin");
        cookies().delete("forgot-data-admin");
    } else if (key == "company") {
        cookies().delete("security-cmp");
        cookies().delete("forgot-data-cmp");
    } else if (key == "site") {
        cookies().delete("security-site");
        cookies().delete("forgot-data-site");
    } else {
        cookies().delete("security");
        cookies().delete("forgot-data");
    }
}
