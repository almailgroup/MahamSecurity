"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { ExportFormat } from "@/actions/clientCommon";

export interface DataResponse {
  data?: any;
  meta?: any;
  error?: any;
  message?: string;
  status: 1 | 2;
}

export interface MissedSelfieListParams {
  page?: number;
  limit?: number;
  siteId?: string;
  guardId?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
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

export async function getMissedSelfieRemindersApi(params?: MissedSelfieListParams) {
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

export async function exportMissedSelfieRemindersApi(
  params: MissedSelfieListParams,
  exportType: ExportFormat
) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.exportMissedSelfieReminders, {
      params: { ...params, exportType },
      responseType: "arraybuffer",
    });
    return response.data;
  } catch (error: any) {
    return {
      error: error?.response?.data,
      status: 2,
      errorCode: error?.response?.status,
    };
  }
}
