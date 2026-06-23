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

export interface UserData {
    _id: string;
    name: string;
    profileImage: string;
    userType: number;
}

export interface CreateTicketPayload {
    subject: string;
    message: string;
    msgType: number;
    mediaMessage?: string[] | null;
    assignToRoleId?: string;
}

export interface TicketDetailsPayload {
    _id: string;
    userId: string;
    userType: number;
    subject: string;
    message: string;
    mediaMessage: string[];
    status: number;
    ticketNo: string;
    msgType: number;
    createdAt: string;
    ticketId: string;
    userData: UserData;
    reviewStatus?: number;
    assignType?: number;
    assignToRoleId?: string;
    assignToSiteId?: string;
    assignToUserIds?: string[];
    assignmentNotes?: string;
    isEscalated?: boolean;
    isResolved?: boolean;
    canApprove?: boolean;
    assignedTo?: string;
    assignToRoleData?: { roleName?: string };
    assignToSiteData?: { name?: string };
    assignToUserData?: { name?: string }[];
}

export interface CompanyRoleOption {
    _id: string;
    roleName: string;
}

export interface ApproveTicketPayload {
    ticketId: string;
    assignType?: number;
    assignTo?: string;
    assignToUserIds?: string[];
    assignmentNotes?: string;
}

export interface AssignTicketPayload {
    ticketId: string;
    assignType: number;
    assignTo?: string;
    assignToUserIds?: string[];
    assignmentNotes?: string;
}

export async function createSupportTicket(payload: CreateTicketPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.createSupportTicket, payload);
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

export interface sendMessagePayload {
    ticketId: string;
    message: string;
    msgType: number;
    mediaMessage?: string[] | null;
}

export async function sendMessage(payload: sendMessagePayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.sendMessage, payload);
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

export async function ticketDetails(id: string) {
    try {
        const response = await createAxiosPrivate().get(`${ADMIN_API_URL.ticketDetails}?id=${id}`);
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

interface TicketListPayload {
    page?: number;
    limit?: number;
    status?: string;
    userType?: string;
    search?: string;
    reviewStatus?: string;
}

export async function supportTicketList(params: TicketListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.supportTicketList, { params: params });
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

interface ChatListPayload {
    page?: number;
    limit?: number;
    ticketId?: string;
}

export async function supportChatList(params: ChatListPayload) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.supportChatList, { params: params });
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

export async function closeTicketApi(id: string) {
    try {
        const response = await createAxiosPrivate().delete(`${ADMIN_API_URL.closeTicket}?ticketId=${id}`);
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

export async function fetchSupportTicketRoles() {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.supportTicketRolesList);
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

export async function fetchSupportTicketRoleUsers(roleId: string) {
    try {
        const response = await createAxiosPrivate().get(
            `${ADMIN_API_URL.supportTicketRoleUsersList}?roleId=${roleId}`
        );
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

export async function fetchGuardDefaultSite(ticketId: string) {
    try {
        const response = await createAxiosPrivate().get(
            `${ADMIN_API_URL.guardDefaultSite}?ticketId=${ticketId}`
        );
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

export async function approveSupportTicket(payload: ApproveTicketPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.approveSupportTicket, payload);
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

export async function assignSupportTicket(payload: AssignTicketPayload) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.assignSupportTicket, payload);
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

export async function fetchEscalationHistory(ticketId: string) {
    try {
        const response = await createAxiosPrivate().get(
            `${ADMIN_API_URL.supportTicketEscalationHistory}?ticketId=${ticketId}`
        );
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
