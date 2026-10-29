"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { ExportFormat } from "@/actions/clientCommon";
import {
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
  SelfieReminderTargetType,
} from "@/helpers/selfieReminderTypes";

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
  listType?: "sent" | "responded" | "missed" | "resolved" | "dayFinal" | "all";
  /** Penalties workforce tab: filter assignee as Guard or Site Supervisor */
  assigneeUserType?: number;
}

export async function getCheckedInGuardsForSelfieReminderApi() {
  try {
    const response = await createAxiosPrivate().get(
      ADMIN_API_URL.selfieReminderCheckedInGuards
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

export async function sendSelfieReminderApi(
  payload: { guardId: string } | {
    targetType: SelfieReminderTargetType;
    targetId?: string;
    siteIds?: string[];
    guardIds?: string[];
    groupIds?: string[];
  }
) {
  try {
    const body =
      "guardId" in payload
        ? { guardId: payload.guardId }
        : {
            targetType: payload.targetType,
            targetId: payload.targetId,
            siteIds: payload.siteIds,
            guardIds: payload.guardIds,
            groupIds: payload.groupIds,
          };
    const response = await createAxiosPrivate().post(ADMIN_API_URL.sendSelfieReminder, body);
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

export async function reviewSelfieReminderApi(
  reminderId: string,
  payload: {
    decision: SelfieReminderReviewDecision;
    reviewAction?: SelfieReminderReviewAction | null;
    reviewNotes?: string;
    penaltyOptionId?: string;
    penaltyAmount?: number;
  }
) {
  try {
    const response = await createAxiosPrivate().post(
      `${ADMIN_API_URL.reviewSelfieReminder}/${reminderId}/review`,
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

export async function getSelfieReminderActionHistoryApi(reminderId: string) {
  try {
    const response = await createAxiosPrivate().get(
      `${ADMIN_API_URL.reviewSelfieReminder}/${reminderId}/action-history`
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

export async function revokeSelfieReminderApi(
  reminderId: string,
  payload: {
    revokeReason?: string | null;
    attendanceAction?: "approve" | "keep_previous" | null;
  }
) {
  try {
    const response = await createAxiosPrivate().post(
      `${ADMIN_API_URL.revokeSelfieReminder}/${reminderId}/revoke`,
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
