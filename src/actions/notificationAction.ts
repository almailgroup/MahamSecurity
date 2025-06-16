"use server"

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
  data?: any
  meta?: any
  error?: any
  message?: string
  status: 1
}

export interface PushNotification {
  pushToken: string
}

export async function subscribeToken(payload: PushNotification) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.notificationPushToken, payload);
    const responseDataObject: DataResponse = response.data
    return responseDataObject
  } catch (error: any) {
    return JSON.parse(JSON.stringify({
      error: error.response?.data,
      status: 2,
      errorCode: error.response?.status
    }));
  }
}