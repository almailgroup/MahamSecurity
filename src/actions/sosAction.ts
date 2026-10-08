"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { DataResponse } from "./notificationAction";

export interface SosListPayload {
  page?: number;
  limit?: number;
  startDate?: string;
  endDate?: string;
}

export interface SendSosAlertPayload {
  address: string;
  country: string;
  city?: string;
  state?: string;
  street?: string;
  zipcode?: string;
  coordinates?: number[];
  message?: string;
}

export async function sendSosAlert(payload: SendSosAlertPayload) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.sosSendAlert, {
      ...payload,
    });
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

export async function sosHistoryList(payload: SosListPayload) {
  try {
    const params = {
      page: payload.page,
      limit: payload.limit,
      startDate: payload.startDate,
      endDate: payload.endDate,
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

export interface SosResponsePayload {
  sosId: string;
  message: string;
}

export async function addSosResponse(payload: SosResponsePayload) {
  try {
    const response = await createAxiosPrivate().post(
      ADMIN_API_URL.sosResponse,
      { ...payload }
    );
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

export async function getSosDetails(sosId: string) {
  try {
    const response = await createAxiosPrivate().get(`${ADMIN_API_URL.sosDetails}/${sosId}`);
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

export async function exportSosHistory(params: any, exportType: number) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.sosExport, {
      params: { ...params, exportType },
      responseType: "arraybuffer",
    });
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
