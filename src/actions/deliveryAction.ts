"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import { DeliveryFile } from "@/actions/deliveryTypes";

const asError = (error: any) => ({
    error: error.response?.data,
    status: 2,
    errorCode: error.response?.status,
});

export async function listDeliveries(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string | number;
    deliveryType?: string;
    siteManagementId?: string;
    fromDate?: string;
    toDate?: string;
}) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.deliveryList, { params });
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}

export async function getDeliveryDetails(deliveryId: string) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.deliveryDetails, {
            params: { deliveryId },
        });
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}

export async function listDeliveryTypes(params?: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: string | number;
}) {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.deliveryTypes, { params });
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}

export async function createDeliveryType(payload: { title: { en: string; hi: string; ar: string; ur: string } }) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.deliveryTypes, payload);
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}

export async function updateDeliveryType(payload: {
    _id: string;
    title: { en: string; hi: string; ar: string; ur: string };
}) {
    try {
        const response = await createAxiosPrivate().put(ADMIN_API_URL.deliveryTypes, payload);
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}

export async function updateDeliveryTypeStatus(typeId: string) {
    try {
        const response = await createAxiosPrivate().patch(
            `${ADMIN_API_URL.deliveryTypeStatus}?typeId=${typeId}`
        );
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}

export async function createDelivery(payload: {
    deliveryType?: string;
    comment?: string;
    expectedAt?: string | null;
    documents?: DeliveryFile[];
}) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.deliveryCreate, payload);
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}

export async function acceptDelivery(payload: { deliveryId: string; comment?: string }) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.deliveryAccept, payload);
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}

export async function markDeliveryReceived(payload: {
    deliveryId: string;
    comment: string;
    documents: DeliveryFile[];
}) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.deliveryReceived, payload);
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}

export async function reviewDelivery(payload: {
    deliveryId: string;
    action: "approve";
    comment: string;
}) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.deliveryReview, payload);
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}

export async function closeDelivery(payload: { deliveryId: string; comment?: string }) {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.deliveryClose, payload);
        return response.data;
    } catch (error: any) {
        return asError(error);
    }
}
