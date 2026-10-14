"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
  data?: any;
  meta?: any;
  error?: any;
  message?: string;
  status: 1 | 2;
}

export interface PeerVerificationListParams {
  page?: number;
  limit?: number;
  siteId?: string;
  search?: string;
  status?: number | string;
  fromDate?: string;
  toDate?: string;
}

const asError = (error: any): DataResponse =>
  JSON.parse(
    JSON.stringify({
      error: error.response?.data,
      status: 2,
      errorCode: error.response?.status,
    })
  );

export async function getPeerVerificationsApi(params?: PeerVerificationListParams) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.peerVerifications, { params });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function getPeerVerificationSitesApi() {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.peerVerificationSites);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function getCheckedInGuardsApi(siteId: string) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.peerVerificationCheckedInGuards, {
      params: { siteId },
    });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function getPeerVerificationColleaguesApi(
  guardId: string,
  peerVerificationId?: string,
  siteId?: string
) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.peerVerificationColleagues, {
      params: {
        guardId,
        ...(peerVerificationId ? { peerVerificationId } : {}),
        ...(siteId ? { siteId } : {}),
      },
    });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function assignPeerVerificationApi(payload: {
  siteId: string;
  guardId: string;
  colleagueIds: string[];
  deadlineMinutes?: number;
}) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.peerVerifications, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function reassignPeerVerificationApi(
  id: string,
  payload: { colleagueIds: string[]; deadlineMinutes?: number }
) {
  try {
    const response = await createAxiosPrivate().post(`${ADMIN_API_URL.peerVerifications}/${id}/reassign`, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function closePeerVerificationApi(id: string, reviewNote?: string) {
  try {
    const response = await createAxiosPrivate().post(`${ADMIN_API_URL.peerVerifications}/${id}/close`, {
      reviewNote,
    });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}
