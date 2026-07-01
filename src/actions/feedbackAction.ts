"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface AddFeedbackPayload {
    createdByType: number;
    topic: number;
    rating: number;
    description: string;
}

export async function addFeedback(payload: AddFeedbackPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addFeedback, payload);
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

export interface GetFeedbacksParams {
    page?: number;
    limit?: number;
    search?: string;
    userType?: number | string;
    companyId?: string;
    topic?: number;
    rating?: number;
}

export async function getFeedbacksApi(params: GetFeedbacksParams) {
    try {
        const queryParams = { ...params };

        // If requesting Company feedback (3), also include Supervisor (4)
        if (queryParams.userType === 3) {
            queryParams.userType = "3,4";
        }
        // If requesting Admin feedback (1), also include SubAdmin (2)
        else if (queryParams.userType === 1) {
            queryParams.userType = "1,2";
        }

        const response = await createAxiosPrivate().get(ADMIN_API_URL.getFeedbacks, { params: queryParams });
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
