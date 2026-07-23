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

export interface NotificationPayload {
  _id: string;
  userId: string;
  senderId: string;
  message: string;
  taskId: string;
  notificationType: string;
  userType: string | Date;
  senderType: string | Date;
  location: number;
  isRead: number;
  sender: string;
}

export interface PushNotification {
  pushToken: string;
  deviceId: string;
}

export async function subscribeToken(payload: PushNotification) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.notificationPushToken, payload);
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

export interface NotificationListPayload {
  page?: number;
  limit?: number;
  notificationType?: number;
}

export async function notificationList(payload: NotificationListPayload) {
  try {
    const params: Record<string, any> = {
      page: payload.page,
      limit: payload.limit,
    };
    if (payload.notificationType !== undefined) {
      params.notificationType = payload.notificationType;
    }
    const response = await createAxiosPrivate().get(ADMIN_API_URL.notificationList, { params });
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

export async function readNotification(notificationId: string) {
  try {
    const response = await createAxiosPrivate().put(`${ADMIN_API_URL.readNotification}?notificationId=${notificationId}`);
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

export async function readAllNotification() {
  try {
    const response = await createAxiosPrivate().put(ADMIN_API_URL.readAllNotification);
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

export async function deleteNotification(notificationId: string) {
  try {
    const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteNotification}?notificationId=${notificationId}`);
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

export async function deleteAllNotification() {
  try {
    const response = await createAxiosPrivate().delete(ADMIN_API_URL.deleteAllNotification);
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
