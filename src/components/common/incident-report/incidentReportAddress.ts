export interface IncidentReportAddressObject {
    fullAddress?: string;
    country?: string;
}

export const resolveIncidentReportAddressText = (
    address?: string | IncidentReportAddressObject | null,
    fallback = ""
): string => {
    if (!address) {
        return fallback;
    }

    if (typeof address === "string") {
        return address;
    }

    if (typeof address === "object" && address.fullAddress) {
        return address.fullAddress;
    }

    return fallback;
};
