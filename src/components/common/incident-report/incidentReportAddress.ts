export interface IncidentReportAddressObject {
    fullAddress?: string;
    displayAddress?: string;
    country?: string;
    latitude?: string | number;
    longitude?: string | number;
}

export interface IncidentReportAddressPayload {
    fullAddress: string;
    displayAddress: string;
    country: string;
    latitude: string;
    longitude: string;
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

export const resolveIncidentReportAddressCoordinates = (
    address?: string | IncidentReportAddressObject | null,
    latitude?: string | number | null,
    longitude?: string | number | null
) => {
    if (typeof address === "object" && address) {
        return {
            latitude: address.latitude != null ? String(address.latitude) : "",
            longitude: address.longitude != null ? String(address.longitude) : "",
            country: address.country || "",
        };
    }

    return {
        latitude: latitude != null ? String(latitude) : "",
        longitude: longitude != null ? String(longitude) : "",
        country: "",
    };
};

export const buildIncidentReportAddressPayload = ({
    fullAddress,
    latitude = "",
    longitude = "",
    existingAddress,
}: {
    fullAddress: string;
    latitude?: string;
    longitude?: string;
    existingAddress?: string | IncidentReportAddressObject | null;
}): IncidentReportAddressPayload => {
    const trimmedAddress = fullAddress.trim();
    const existingCountry =
        typeof existingAddress === "object" && existingAddress?.country ? existingAddress.country : "";

    return {
        fullAddress: trimmedAddress,
        displayAddress: trimmedAddress,
        country: existingCountry,
        latitude: latitude.trim(),
        longitude: longitude.trim(),
    };
};

export const resolveSiteCompanyId = (
    adminData: any,
    siteDetails?: { companyId?: string; company?: { _id?: string; companyId?: string } } | null,
    editData?: { companyId?: string; company?: { _id?: string; companyId?: string } } | null
): string =>
    siteDetails?.companyId ||
    siteDetails?.company?._id ||
    siteDetails?.company?.companyId ||
    adminData?.companyId ||
    adminData?.company?._id ||
    adminData?.company?.companyId ||
    editData?.companyId ||
    editData?.company?._id ||
    editData?.company?.companyId ||
    "";
