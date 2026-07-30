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

export async function getSendNotificationList(params: {
  page?: number;
  limit?: number;
  search?: string;
  targetType?: string;
  fromDate?: string;
  toDate?: string;
}) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.sendNotificationList, {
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

export async function sendNotificationApi(payload: {
  contents: Record<string, { title: string; description: string }>;
  targetType: "company" | "site" | "guard";
  targetOwner?: boolean;
  roleIds?: string[];
  siteIds?: string[];
  guardIds?: string[];
}) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.sendNotificationSend, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return {
      error: error.response?.data,
      status: 2,
      errorCode: error.response?.status,
    };
  }
}

export async function resendSendNotificationApi(notificationId: string) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.sendNotificationResend, {
      notificationId,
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

export async function getSendNotificationRoles() {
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

export async function getSendNotificationSites() {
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
