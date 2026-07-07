"use server";

import { createAxiosPrivate } from "@/security/useAxios";
import type { DataResponse } from "@/actions/attendanceAction";

export interface PenaltyPayload {
  _id?: string;
  guardId: string;
  comments: string;
  penaltyAmount: number;
  inspectionId?: string | null;
  date?: string;
}

import { PenaltyStatus } from "@/actions/clientCommon";

export interface ReviewPenaltyPayload {
  status: PenaltyStatus.APPROVED | PenaltyStatus.REJECTED;
  companyPenaltyAmount?: number | null;
  rejectReason?: string | null;
}

export interface PenaltyListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  guardId?: string;
  fromDate?: string;
  toDate?: string;
}

export async function createPenaltyApi(payload: PenaltyPayload) {
  try {
    const response = await createAxiosPrivate().post("/penalties", payload);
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

export async function getPenaltiesApi(params: PenaltyListParams) {
  try {
    const response = await createAxiosPrivate().get("/penalties", { params });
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

export async function getPenaltyByIdApi(id: string) {
  try {
    const response = await createAxiosPrivate().get(`/penalties/${id}`);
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

export async function reviewPenaltyApi(id: string, payload: ReviewPenaltyPayload) {
  try {
    const response = await createAxiosPrivate().patch(`/penalties/${id}/review`, payload);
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
