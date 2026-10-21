import { getLocalizedText } from "@/utils/multiLangUtils";

export const deliveryErrorMessage = (response: any, fallback: string) => {
    const error = response?.error;
    if (!error) return fallback;
    if (typeof error === "string") return error;
    if (typeof error.error === "string") return error.error;
    if (typeof error.message === "string") return error.message;
    if (error.error && typeof error.error === "object") {
        const first = Object.values(error.error).find((value) => typeof value === "string");
        if (typeof first === "string") return first;
    }
    const first = Object.values(error).find((value) => typeof value === "string");
    return typeof first === "string" ? first : fallback;
};

export const personName = (value: unknown) => {
    if (!value) return "";
    if (typeof value === "string") return "";
    if (typeof value === "object" && value && "name" in value) {
        return String((value as { name?: string }).name || "");
    }
    return "";
};

export const deliveryTypeTitle = (value: unknown, lng?: string) => {
    if (!value || typeof value !== "object" || !("title" in value)) return "";
    const text = getLocalizedText((value as { title?: unknown }).title, lng);
    return text === "-" ? "" : text;
};

export const deliveryTypeId = (value: unknown) => {
    if (!value) return "";
    if (typeof value === "string") return value;
    if (typeof value === "object" && value && "_id" in value) {
        return String((value as { _id?: string })._id || "");
    }
    return "";
};

export const personId = (value: unknown) => {
    if (!value) return "";
    if (typeof value === "string") return value;
    if (typeof value === "object" && value && "_id" in value) {
        return String((value as { _id?: string })._id || "");
    }
    return "";
};
