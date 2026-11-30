import type { IncidentReportLocation } from "@/actions/incidentReportTypes";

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

export const buildIncidentReportLocationPayload = (
    latitude = "",
    longitude = ""
): IncidentReportLocation | undefined => {
    const latStr = latitude.trim();
    const lngStr = longitude.trim();

    if (!latStr || !lngStr) {
        return undefined;
    }

    const lat = Number(latStr.replace(",", "."));
    const lng = Number(lngStr.replace(",", "."));

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return undefined;
    }

    return {
        type: "Point",
        coordinates: [lng, lat],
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
    siteDetails?: Record<string, unknown> | null,
    editData?: { companyId?: string; company?: { _id?: string; companyId?: string } } | null,
    profileData?: Record<string, unknown> | null
): string => {
    const fromCompanyField = (company: unknown): string => {
        if (!company) {
            return "";
        }

        if (typeof company === "string") {
            return company;
        }

        if (typeof company === "object") {
            const companyRecord = company as { _id?: string; companyId?: string; id?: string };
            return companyRecord._id || companyRecord.companyId || companyRecord.id || "";
        }

        return "";
    };

    return (
        fromCompanyField(siteDetails?.companyId) ||
        fromCompanyField(siteDetails?.company) ||
        fromCompanyField(profileData?.companyId) ||
        fromCompanyField(profileData?.company) ||
        (typeof profileData?.parentId === "string" ? profileData.parentId : "") ||
        (typeof profileData?.parentCompanyId === "string" ? profileData.parentCompanyId : "") ||
        fromCompanyField(profileData?.createdBy) ||
        fromCompanyField(adminData?.companyId) ||
        fromCompanyField(adminData?.company) ||
        (editData?.companyId || "") ||
        editData?.company?._id ||
        editData?.company?.companyId ||
        ""
    );
};

export const resolveSiteCompanyName = (
    adminData: any,
    siteDetails?: Record<string, unknown> | null,
    profileData?: Record<string, unknown> | null,
    editData?: {
        company?: {
            name?: string;
            companyName?: string;
            companyDetails?: { companyName?: string };
        };
    } | null
): string => {
    const fromCompanyField = (company: unknown): string => {
        if (!company || typeof company !== "object") {
            return "";
        }

        const companyRecord = company as {
            name?: string;
            companyName?: string;
            companyDetails?: { companyName?: string };
        };

        return (
            companyRecord.companyDetails?.companyName ||
            companyRecord.companyName ||
            companyRecord.name ||
            ""
        );
    };

    const fromRecord = (record?: Record<string, unknown> | null): string => {
        if (!record) {
            return "";
        }

        return (
            fromCompanyField(record.company) ||
            (record.companyDetails as { companyName?: string } | undefined)?.companyName ||
            (record.companyName as string | undefined) ||
            ""
        );
    };

    return (
        fromRecord(siteDetails) ||
        fromRecord(profileData) ||
        fromRecord(adminData) ||
        fromCompanyField(editData?.company) ||
        ""
    );
};
