"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
  data?: any;
  meta?: any;
  error?: any;
  message?: string;
  status: 1 | 2;
}

export async function sendSelfieReminderApi(guardId: string) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.sendSelfieReminder, {
      guardId,
    });
    return response.data as DataResponse;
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

export async function getMissedSelfieRemindersApi(params?: {
  page?: number;
  limit?: number;
  siteId?: string;
  guardId?: string;
  search?: string;
}) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.missedSelfieReminders, {
      params,
    });
    return response.data as DataResponse;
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
