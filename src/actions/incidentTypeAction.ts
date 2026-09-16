"use server";

import { createAxiosPrivate } from "@/security/useAxios";
import { ADMIN_API_URL } from "@/security/axios";
import type { DataResponse } from "@/actions/attendanceAction";

export interface IncidentTypePayload {
  _id?: string;
  title: {
    en: string;
    hi: string;
    ar: string;
    ur: string;
  };
}

const asError = (error: any) =>
  JSON.parse(
    JSON.stringify({
      error: error.response?.data,
      status: 2,
      errorCode: error.response?.status,
    })
  );

export async function getIncidentTypesApi(params?: {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: string | number;
}) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.getIncidentTypes, { params });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function getActiveIncidentTypesApi() {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.getActiveIncidentTypes);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function createIncidentTypeApi(payload: IncidentTypePayload) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.createIncidentType, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function updateIncidentTypeApi(payload: IncidentTypePayload) {
  try {
    const response = await createAxiosPrivate().put(ADMIN_API_URL.updateIncidentType, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function updateIncidentTypeStatusApi(typeId: string) {
  try {
    const response = await createAxiosPrivate().patch(
      `${ADMIN_API_URL.updateIncidentTypeStatus}?typeId=${typeId}`
    );
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}
