"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type { DataResponse } from "@/actions/attendanceAction";
import { ExportFormat, PenaltyStatus } from "@/actions/clientCommon";

export interface PenaltyPayload {
  _id?: string;
  guardId: string;
  /** UserType.GUARD (5) or UserType.SITE_SUPERVISOR (8) */
  assigneeUserType?: number;
  siteManagementId?: string;
  siteId?: string;
  comments?: string;
  penaltyAmount: number;
  penaltyOptionId: string;
  inspectionId?: string | null;
  scheduledTaskId?: string | null;
  date?: string;
  attachments?: {
    name: string;
    path: string;
    size?: number | null;
    type?: string | null;
    thumbnail?: string | null;
  }[];
}

export interface ReviewPenaltyPayload {
  status: PenaltyStatus.APPROVED | PenaltyStatus.REJECTED;
  companyPenaltyAmount?: number | null;
  rejectReason?: string | null;
}

export interface RevokePenaltyPayload {
  revokeReason?: string | null;
  attendanceAction?: "approve" | "keep_previous" | null;
}

export interface PenaltyListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  guardId?: string;
  siteId?: string;
  siteSupervisorId?: string;
  fromDate?: string;
  toDate?: string;
  /** UserType.GUARD (5) or UserType.SITE_SUPERVISOR (8); omit for all */
  assigneeUserType?: number | string;
  /** `standard` (default) | `selfie` — scopes Penalties vs Selfie tabs */
  source?: "standard" | "selfie";
}

export async function createPenaltyApi(payload: PenaltyPayload) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.createPenalty, payload);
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
    const response = await createAxiosPrivate().get(ADMIN_API_URL.getPenalties, { params });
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

export async function exportPenaltiesApi(
  params: PenaltyListParams,
  exportType: ExportFormat
) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.exportPenalties, {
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

export async function getPenaltyByIdApi(id: string) {
  try {
    const response = await createAxiosPrivate().get(`${ADMIN_API_URL.getPenaltyById}/${id}`);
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

export async function getPenaltySalaryLimitApi(guardId: string, date?: string) {
  try {
    const response = await createAxiosPrivate().get(
      `${ADMIN_API_URL.getPenaltySalaryLimit}/${guardId}`,
      { params: date ? { date } : undefined }
    );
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
    const response = await createAxiosPrivate().patch(
      `${ADMIN_API_URL.reviewPenalty}/${id}/review`,
      payload
    );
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

export async function revokePenaltyApi(id: string, payload: RevokePenaltyPayload = {}) {
  try {
    const response = await createAxiosPrivate().patch(
      `${ADMIN_API_URL.reviewPenalty}/${id}/revoke`,
      payload
    );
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
