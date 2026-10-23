"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface GraceConfigItem {
  _id: string;
  companyId: string;
  scopeType: "COMPANY" | "SITE" | "GROUP" | "GUARD";
  /** UserType.GUARD (5) or UserType.SITE_SUPERVISOR (8) — separate company/site tracks */
  assigneeUserType?: number;
  guardId?: { _id: string; name: string; email?: string; mobile?: string } | null;
  guardGroupId?: { _id: string; name: string; description?: string } | null;
  siteManagmentId?: { _id: string; name: string; email?: string; mobile?: string } | null;
  lateCheckInTime: number;
  earlyCheckOutTime: number;
  createdAt: string;
  updatedAt: string;
}

export interface GuardGroupItem {
  _id: string;
  companyId: string;
  /** UserType.GUARD (5) or UserType.SITE_SUPERVISOR (8) */
  assigneeUserType?: number;
  name: string;
  description?: string;
  memberCount: number;
  guardIds?: string[];
  graceConfig?: GraceConfigItem | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedGracePreview {
  lateCheckInTime: number;
  earlyCheckOutTime: number;
  sourceType: "GUARD" | "GROUP" | "SITE" | "COMPANY" | "DEFAULT";
  sourceId: string | null;
  inherited: boolean;
  policyVersion: number;
  resolvedAt: string;
  sourceName?: string;
  guardName?: string;
  siteName?: string;
  groupName?: string;
  siteSource?: "SCHEDULE" | "PROFILE" | "NONE";
}

export interface CompanyGraceBaseline {
  configId: string | null;
  lateCheckInTime: number;
  earlyCheckOutTime: number;
  sourceType: "COMPANY" | "DEFAULT" | string;
  assigneeUserType?: number;
}

export interface GroupAssignment {
  guardId: string;
  groupId: string;
  groupName: string;
}

export async function getGraceConfigs(params?: Record<string, any>) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.graceConfig, {
      params,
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

export async function createGraceConfig(payload: {
  scopeType: "COMPANY" | "SITE" | "GROUP" | "GUARD";
  lateCheckInTime: number;
  earlyCheckOutTime: number;
  guardId?: string | null;
  guardGroupId?: string | null;
  siteManagmentId?: string | null;
  /** UserType.GUARD (5) or UserType.SITE_SUPERVISOR (8) */
  assigneeUserType?: number;
}) {
  try {
    const response = await createAxiosPrivate().post(
      ADMIN_API_URL.graceConfig,
      payload
    );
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

export async function updateGraceConfig(
  id: string,
  payload: {
    lateCheckInTime: number;
    earlyCheckOutTime: number;
  }
) {
  try {
    const response = await createAxiosPrivate().put(
      `${ADMIN_API_URL.graceConfig}/${id}`,
      payload
    );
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

export async function deleteGraceConfig(id: string) {
  try {
    const response = await createAxiosPrivate().delete(
      `${ADMIN_API_URL.graceConfig}/${id}`
    );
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

export async function getCompanyGraceBaseline(params?: { assigneeUserType?: number }) {
  try {
    const response = await createAxiosPrivate().get(`${ADMIN_API_URL.graceConfig}/baseline`, {
      params,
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

export async function previewGracePolicy(guardId: string) {
  try {
    const response = await createAxiosPrivate().get(
      `${ADMIN_API_URL.resolveGraceConfig}/${guardId}`
    );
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

export async function getGroupAssignments() {
  try {
    const response = await createAxiosPrivate().get(`${ADMIN_API_URL.guardGroups}/assignments`);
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

export async function getGuardGroups(params?: Record<string, any>) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.guardGroups, {
      params,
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

export async function createGuardGroup(payload: {
  name: string;
  description?: string;
  assigneeUserType?: number;
}) {
  try {
    const response = await createAxiosPrivate().post(
      ADMIN_API_URL.guardGroups,
      payload
    );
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

export async function getGuardGroupById(id: string) {
  try {
    const response = await createAxiosPrivate().get(
      `${ADMIN_API_URL.guardGroups}/${id}`
    );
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

export async function updateGuardGroup(
  id: string,
  payload: { name?: string; description?: string }
) {
  try {
    const response = await createAxiosPrivate().put(
      `${ADMIN_API_URL.guardGroups}/${id}`,
      payload
    );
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

export async function deleteGuardGroup(id: string) {
  try {
    const response = await createAxiosPrivate().delete(
      `${ADMIN_API_URL.guardGroups}/${id}`
    );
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

export async function updateGroupMembers(id: string, guardIds: string[]) {
  try {
    const response = await createAxiosPrivate().put(
      `${ADMIN_API_URL.guardGroups}/${id}/members`,
      { guardIds }
    );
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

export async function addGroupMember(id: string, guardId: string) {
  try {
    const response = await createAxiosPrivate().post(
      `${ADMIN_API_URL.guardGroups}/${id}/members`,
      { guardId }
    );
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

export async function removeGroupMember(id: string, guardId: string) {
  try {
    const response = await createAxiosPrivate().delete(
      `${ADMIN_API_URL.guardGroups}/${id}/members/${guardId}`
    );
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
