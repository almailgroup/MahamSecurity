"use server"

import { ADMIN_API_URL, AUTH_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

import { string } from "zod";


export interface visitor {
  _id: string;
  guard: string;
  site: string;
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
    data?: any
    meta?: any
    error?: any
    message?: string
    status: number;
}

export interface visitorPayload {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: string;
    siteId?: string;
    guardId?: string;
    fromDate?: string;
    toDate?: string;
}


export async function listvisitor(params: visitorPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.visitorLog, { params: params, });

        const responseDataObject: DataResponse = response.data
        return responseDataObject
    } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status
        }));
    }
}

export async function deleteVisitor(id: string) {
  try {
    const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteVisitor}?visitorId=${id}`);

    const responseDataObject: DataResponse = response.data
    return responseDataObject
  } catch (error: any) {
        return JSON.parse(JSON.stringify({
            error: error.response?.data,
            status: 2,
            errorCode: error.response?.status
        }));
    }
}

export const visitorDetails = async (id: string) => {
  try {
    const response = await createAxiosPrivate().get(`${ADMIN_API_URL.visitorDetails}/${id}`);
    const responseDataObject: DataResponse = response.data;
    return responseDataObject;
  } catch (error: any) {
    return JSON.parse(JSON.stringify({
      error: error.response?.data,
      status: 2,
      errorCode: error.response?.status,
    }));
  }
};
