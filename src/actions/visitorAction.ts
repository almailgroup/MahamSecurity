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

export interface VisitorDocument {
  fileId?: string;
  fileUrl?: string;
  fileType?: string;
  fileSize?: number;
}

export interface Vehicle {
  vehicleNo: string;
  vehicleImage?: {
    fileUrl: string;
    fileType: string;
    fileSize: number;
  };
}

export interface visitor {
  _id: string;
  guard: Guard;
  site: Site;
  name: string;
  mobile: string;
  email?: string;
  checkIn: string;
  checkOut?: string;
  purpose: number;
  notes?: string;
  isDeleted: number;
  createdAt: string;
  updatedAt: string;
  visitorPassId?: string;
  civilId?: string;
  passportNumber?: string;
  civilIdImages?: VisitorDocument[];
  passportImages?: VisitorDocument[];
  civilIdImagesData?: VisitorDocument[];
  passportImagesData?: VisitorDocument[];
  hasVehicle?: boolean;
  vehicles?: Vehicle[];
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
    const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.deleteVisitor}/${id}`);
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

export async function getVisitorScanHistory(id: string) {
  try {
    const response = await createAxiosPrivate().get(`${ADMIN_API_URL.visitorScanHistory}/${id}`);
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

export async function getPublicVisitorPass(id: string) {
  try {
    const response = await createAxiosPrivate().get(`${ADMIN_API_URL.visitorPublicPass}/${id}`);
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

export async function getVisitorDetails(id: string) {
  try {
    const response = await createAxiosPrivate().get(`${ADMIN_API_URL.visitorDetails}/${id}`);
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

export async function exportVisitorApi(params: any, exportType: number) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.exportVisitors, {
      params: { ...params, exportType },
      responseType: "arraybuffer",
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
