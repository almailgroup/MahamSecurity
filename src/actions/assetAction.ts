"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type { DataResponse } from "@/actions/attendanceAction";

export interface AssetPhoto {
  name: string;
  fileUrl: string;
  fileType?: string | null;
  fileSize?: number | null;
  thumbnail?: string | null;
}

export interface AssetPayload {
  name: string;
  assetTag: string;
  serialNumber?: string | null;
  category: string;
  condition?: number | null;
  description?: string | null;
  photos?: AssetPhoto[];
}

export interface AssetCategoryPayload {
  _id?: string;
  title: string;
}

export interface AssetListParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string | number;
  status?: string | number;
  condition?: string | number;
  isActive?: string | number;
  siteId?: string;
  supervisorId?: string;
  guardId?: string;
}

export interface CreateAssignmentPayload {
  level?: number;
  toUserId: string;
  toSiteId?: string | null;
  assetIds: string[];
  notes?: string | null;
  conditionAtAssign?: number | null;
}

export interface AssignmentActionPayload {
  notes?: string | null;
  lineIds?: string[];
  conditionAtReturn?: number | null;
  damageNotes?: string | null;
  lostNotes?: string | null;
}

export interface ReassignGuardPayload {
  fromGuardId: string;
  toGuardId: string;
  notes?: string | null;
}

const asError = (error: any) =>
  JSON.parse(
    JSON.stringify({
      error: error.response?.data,
      status: 2,
      errorCode: error.response?.status,
    })
  );

export async function createAssetApi(payload: AssetPayload) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.createAsset, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function getAssetsApi(params: AssetListParams) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.getAssets, { params });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function getAssetByIdApi(id: string) {
  try {
    const response = await createAxiosPrivate().get(`${ADMIN_API_URL.getAssetById}/${id}`);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function updateAssetApi(id: string, payload: Partial<AssetPayload>) {
  try {
    const response = await createAxiosPrivate().put(`${ADMIN_API_URL.updateAsset}/${id}`, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function updateAssetStatusApi(id: string, isActive: number) {
  try {
    const response = await createAxiosPrivate().patch(`${ADMIN_API_URL.updateAssetStatus}/${id}/status`, {
      isActive,
    });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function deleteAssetApi(id: string) {
  try {
    const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteAsset}/${id}`);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function getAssetHoldersApi(params: { kind: "supervisor" | "guard"; search?: string; siteId?: string }) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.getAssetHolders, { params });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function createAssetAssignmentApi(payload: CreateAssignmentPayload) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.createAssetAssignment, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function handoverAssetAssignmentApi(batchId: string, payload?: AssignmentActionPayload) {
  try {
    const response = await createAxiosPrivate().post(
      `${ADMIN_API_URL.assetAssignmentAction}/${batchId}/handover`,
      payload || {}
    );
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function returnAssetAssignmentApi(batchId: string, payload?: AssignmentActionPayload) {
  try {
    const response = await createAxiosPrivate().post(
      `${ADMIN_API_URL.assetAssignmentAction}/${batchId}/return`,
      payload || {}
    );
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function cancelAssetAssignmentApi(batchId: string, payload?: AssignmentActionPayload) {
  try {
    const response = await createAxiosPrivate().post(
      `${ADMIN_API_URL.assetAssignmentAction}/${batchId}/cancel`,
      payload || {}
    );
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function getAssetCategoriesApi(params?: {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: string | number;
}) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.getAssetCategories, { params });
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function createAssetCategoryApi(payload: AssetCategoryPayload) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.createAssetCategory, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function updateAssetCategoryApi(payload: AssetCategoryPayload) {
  try {
    const response = await createAxiosPrivate().put(ADMIN_API_URL.updateAssetCategory, payload);
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function updateAssetCategoryStatusApi(categoryId: string) {
  try {
    const response = await createAxiosPrivate().patch(
      `${ADMIN_API_URL.updateAssetCategoryStatus}?categoryId=${categoryId}`
    );
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}

export async function reassignAssetGuardApi(id: string, payload: ReassignGuardPayload) {
  try {
    const response = await createAxiosPrivate().post(
      `${ADMIN_API_URL.reassignAssetGuard}/${id}/reassign-guard`,
      payload
    );
    return response.data as DataResponse;
  } catch (error: any) {
    return asError(error);
  }
}
