"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
  data?: any;
  meta?: any;
  error?: any;
  message?: string;
  status: 1;
}

export async function getSendEmailList(params: {
  page?: number;
  limit?: number;
  search?: string;
  targetType?: string;
  fromDate?: string;
  toDate?: string;
}) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.sendEmailList, {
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

export async function sendEmailApi(payload: {
  contents: Record<string, { subject: string; description: string }>;
  targetType: "company" | "site" | "guard";
  targetOwner?: boolean;
  roleIds?: string[];
  siteIds?: string[];
  guardIds?: string[];
  attachments?: { path: string; fileName: string; mimeType?: string; size?: number }[];
}) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.sendEmailSend, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return {
      error: error.response?.data,
      status: 2,
      errorCode: error.response?.status,
    };
  }
}

/** Reuses send-notification roles/sites APIs (same dropdown data). */
export async function getSendEmailRoles() {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.sendNotificationRoles);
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

/** Reuses send-notification roles/sites APIs (same dropdown data). */
export async function getSendEmailSites() {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.sendNotificationSites);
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
