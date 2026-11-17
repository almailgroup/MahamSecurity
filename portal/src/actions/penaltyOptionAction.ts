"use server";

import { createAxiosPrivate } from "@/security/useAxios";
import { ADMIN_API_URL } from "@/security/axios";
import type { DataResponse } from "@/actions/attendanceAction";

export interface PenaltyOptionPayload {
  _id?: string;
  title: {
    en: string;
    hi: string;
    ar: string;
    ur: string;
  };
  amount?: number | null;
}

const asError = (error: any) =>
  JSON.parse(
    JSON.stringify({
      error: error.response?.data,
      status: 2,
      errorCode: error.response?.status,
    })
  );

export async function getPenaltyOptionsApi(params?: {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: string | number;
}) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.getPenaltyOptions, { params });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function getActivePenaltyOptionsApi(isPermission = false) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.getActivePenaltyOptions, {
      params: isPermission ? { isPermission: true } : undefined,
    });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function createPenaltyOptionApi(payload: PenaltyOptionPayload) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.createPenaltyOption, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function updatePenaltyOptionApi(payload: PenaltyOptionPayload) {
  try {
    const response = await createAxiosPrivate().put(ADMIN_API_URL.updatePenaltyOption, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function updatePenaltyOptionStatusApi(optionId: string) {
  try {
    const response = await createAxiosPrivate().patch(
      `${ADMIN_API_URL.updatePenaltyOptionStatus}?optionId=${optionId}`
    );
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}
