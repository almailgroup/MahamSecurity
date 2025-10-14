"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

interface Site {
  _id: string;
  name: string;
}

interface Guard {
  _id: string;
  name: string;
}

export interface visitor {
  _id: string;
  guard: Guard;
  site: Site;
  name: string;
  mobile: string;
  checkIn: string;
  checkOut?: string;
  vehicleNo?: string;
  purpose: number;
  notes?: string;
  isDeleted: number;
  createdAt: string;
  updatedAt: string;
}

export interface DataResponse {
  data?: any;
  meta?: any;
  error?: any;
  message?: string;
  status: number;
}

export interface visitorPayload {
  page?: number;
  limit?: number;
  search?: string;
  siteId?: string;
  guardId?: string;
  fromDate?: Date | string;
  toDate?: Date | string;
}

export async function listvisitor(params: visitorPayload) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.visitorLog, { params: params });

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

export async function deleteVisitor(id: string) {
  try {
    const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteVisitor}?visitorId=${id}`);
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
