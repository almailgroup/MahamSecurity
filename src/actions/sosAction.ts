"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { DataResponse } from "./notificationAction";

export interface SosListPayload {
  page?: number;
  limit?: number;
}

export async function sosHistoryList(payload: SosListPayload) {
  try {
    const params = {
      page: payload.page,
      limit: payload.limit,
    };
    const response = await createAxiosPrivate().get(ADMIN_API_URL.sosHistoryList, { params });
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
