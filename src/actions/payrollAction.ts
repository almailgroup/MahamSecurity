"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

export interface DataResponse {
  data?: any;
  meta?: any;
  error?: any;
  message?: string;
  status: 1;
}

interface payrollListPayload {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: string;
  guardId?: string;
  /** UserType.GUARD (5) or UserType.SITE_SUPERVISOR (8); omit for all */
  assigneeUserType?: number | string;
}

export async function getPayrollList(params: payrollListPayload) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.payrollList, { params: params });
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
export interface Attachment {
  name: string;
  path: string;
  type: string;
  fileSize: number;
  thumbnail: string | null;
  _id?: string;
}

export interface payrollAddPayload {
  guardId: string;
  basicWage: number;
  grossWage: number;
  netWage: number;
  hourlyWage: number;
  overTimeWage: number;
  //   taxDeductions: number;
  //   taxDeductionsType: number;
  //   pfContribution: number;
  //   pfContributionType: number;
  //   bonus: number;
  accountNumber: string;
  accountHolderName: string;
  bankName: string;
  swiftCode: string;
  effectedDate: string;
  attachments?: Attachment[];
  removeDocument: string[];
  _id?: string;
}

export async function addPayrollApi(payload: payrollAddPayload) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.addPayroll, payload);
    const responseDataObject: DataResponse = response.data;
    return responseDataObject;
  } catch (error: any) {
    return {
      error: error.response?.data,
      status: 2,
      errorCode: error.response?.status,
    };
  }
}

interface AttachmentEdit {
  name: string;
  path: string;
  type: string;
  fileSize: number;
  thumbnail: string | null;
  _id?: string;
}

export interface payrollEditPayload {
  site?: string;
  title?: string;
  description?: string;
  payrollSettingId?: string;
  guardId?: string;
  basicWage?: number;
  grossWage?: number;
  netWage?: number;
  hourlyWage?: number;
  overTimeWage?: number;
  // taxDeductions?: number;
  // taxDeductionsType?: number;
  pfContribution?: number;
  pfContributionType?: number;
  bonus?: number;
  accountNumber?: string;
  accountHolderName?: string;
  bankName?: string;
  swiftCode?: string;
  effectedDate?: string;
  attachments?: AttachmentEdit[];
  removeDocument: string[];
  _id?: string;
}

export async function editPayrollApi(payload: payrollEditPayload) {
  try {
    const response = await createAxiosPrivate().put(ADMIN_API_URL.editPayroll, payload);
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

export async function getOnePayroll(id: string) {
  try {
    const response = await createAxiosPrivate().get(`${ADMIN_API_URL.payrollByIdApi}?payrollSettingId=${id}`);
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

export interface SalaryHistoryEmployee {
  _id: string;
  name?: string;
  email?: string;
  mobile?: string;
  profileImage?: string;
}

export interface SalaryHistoryRecord {
  _id: string;
  payrollSettingId?: string;
  basicWage: number;
  grossWage: number;
  netWage: number;
  effectedDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
  isCurrent: boolean;
}

export interface SalaryHistoryPayload {
  page?: number;
  limit?: number;
  guardId: string;
  companyId?: string;
}

export async function getPayrollSalaryHistory(params: SalaryHistoryPayload) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.payrollSalaryHistory, {
      params,
    });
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

export interface MonthlySummaryPayload {
  month: any;
  year: number;
  guardId: string;
}

export async function getMonthlySummary(params: MonthlySummaryPayload) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.monthlySummary, { params });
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

export const releaseSalary = async (payload: any) => {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.releaseSalary, payload);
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
};

export const downloadSalarySlip = async (params: { guardId: string; month: number; year: number }) => {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.downloadSalarySlip, {
      params,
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
};

interface GuardBankDetails {
  guardId: string;
  accountNumber: string;
  accountHolderName: string;
  bankName: string;
  swiftCode?: string;
}

export interface UpdateMultipleBankDetailsPayload {
  guards: GuardBankDetails[];
  month: number;
  year: number;
}

export async function updateMultipleBankDetails(payload: UpdateMultipleBankDetailsPayload) {
  try {
    const response = await createAxiosPrivate().put(ADMIN_API_URL.updateMultipleBankDetails, payload);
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
interface DashboardSummuryPayload {
  month: number;
  year: number;
  assigneeUserType?: number;
}

export async function dashboardSummuryPayload(params: DashboardSummuryPayload) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.dashboardSummury, { params: params });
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

interface MonthlyPayrollStatusPayload {
  year: number;
  assigneeUserType?: number;
}

export async function monthlyPayrollStatus(params: MonthlyPayrollStatusPayload) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.monthlyPayrollStatus, { params: params });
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

interface payrollGuardListPayload {
  page?: number;
  limit?: number;
  search?: string;
  month?: number;
  year?: number;
  assigneeUserType?: number;
}

// Instruction
export async function payrollGuardList(params: payrollGuardListPayload) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.payrollGuardList, { params: params });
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

export async function getPayrollSettingDateLimit(guardId: string) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.payrollSettingDateLimit}/${guardId}`);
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

interface ReleaseSalaryPayload {
  guardIds: string[];
  month: number;
  year: number;
  assigneeUserType?: number;
}

export const releaseSalaryInBulk = async (payload: ReleaseSalaryPayload) => {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.releaseSalaryInBulk, payload);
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
};

export const getIncompleteTasksForSalaryRelease = async (payload: {
  guardIds: string[];
  month: number;
  year: number;
}) => {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.incompleteTaskPenalties, {
      params: {
        month: payload.month,
        year: payload.year,
        guardIds: payload.guardIds.join(","),
      },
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
};

export const decideIncompleteTaskPenalties = async (payload: {
  month: number;
  year: number;
  decisions: Array<{
    scheduledTaskId: string;
    applyPenalty: boolean;
    penaltyAmount?: number | null;
    comments?: string | null;
  }>;
}) => {
  try {
    const response = await createAxiosPrivate().post(
      ADMIN_API_URL.decideIncompleteTaskPenalties,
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
};

export const sendPayslipByEmail = async (payload: ReleaseSalaryPayload) => {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.sendPayslipByEmail, payload);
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
};

export interface GuardPaymentItem {
  id: string;
  bonus?: number;
  bonusNote?: string;
  penaltyDeductions?: number;
}
export interface updateBonusOvertimePayload {
  month: number;
  year: number;
  guards: GuardPaymentItem[];
}

export async function updateBonusOvertime(payload: updateBonusOvertimePayload) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.updateBonusOvertime, payload);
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

export interface updateSalaryPayload {
  month: number;
  year: number;
  assigneeUserType?: number;
}

export async function updateSalary(payload: updateSalaryPayload) {
  try {
    const response = await createAxiosPrivate().post(ADMIN_API_URL.calculateSalary, payload);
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

export interface BulkMonthlySummaryPayload {
  month: number;
  year: number;
  page: number;
  limit: number;
  search?: string;
  guardTypeId?: string;
  assigneeUserType?: number;
}

export async function bulkMonthlySummary(params: BulkMonthlySummaryPayload) {
  try {
    const response = await createAxiosPrivate().get(ADMIN_API_URL.bulkMonthlySummary, { params });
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
