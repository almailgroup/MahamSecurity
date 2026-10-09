"use client";

import { Button } from "@/components/ui/button";
import { useState, useMemo, useEffect } from "react";
import { useQuery } from "react-query";
import { ArrowLeft, Mail, Phone, MapPin, Building2, User, CheckCircle, Calendar, Activity, Globe, QrCode } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { handleApiError } from "@/lib/validation";
import { citiesList, countriesList, stateList } from "@/actions/authAction";
import { getOneSite } from "@/actions/siteAction";
import Loading from "../loader";
import Error404Container from "@/components/Other/Error/Error404";
import moment from "moment";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import SiteQRSection from "./SiteQRSection";
import { useAuthStore } from "@/hooks/useAuthStore";
import { AuthStoreProps } from "@/context/createAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const ViewSite = ({ t, webUser }: { t: (key: string) => string; webUser: string }) => {
    const { navigateTo } = useAppNavigation();
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData }: AuthStoreProps = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    // Company always manages QR; Supervisor needs site_qr; Admin panel can view/download only
    const canManageQR =
        adminData?.userType === UserType.COMPANY ||
        (adminData?.userType === UserType.COMPANY_ROLE && permissions.includes("site_qr"));
    const canViewQR =
        canManageQR ||
        adminData?.userType === UserType.ADMIN ||
        adminData?.userType === UserType.SUB_ADMIN;
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const siteId: any = searchParams.get("id");
    const companyId = searchParams.get("companyId");
    const [countryId, setCountryId] = useState<any>();
    const [stateId, setStateId] = useState<any>();
    const [showError404, setShowError404] = useState(false);

    useEffect(() => {
        if (!siteId) {
            router.push("/site/list");
        }
    }, [siteId, router]);

    // Get site details
    const { data: siteData, isFetching: siteFetching } = useQuery(
        useMemo(() => ["get-site-details", siteId], [siteId]),
        async () => {
            const response = await getOneSite(siteId);
            if (response?.status == 2) {
                handleApiError(response);
            }
            if (response?.errorCode == 400 || response?.errorCode == 404) {
                setShowError404(true);
            }
            return response?.data;
        },
        {
            enabled: !!siteId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    // country list
    const { data: countriesData } = useQuery(
        useMemo(() => ["list-countries"], []),
        async () => {
            const response = await countriesList({ params: { isAll: 1 } });
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    // state list
    const { data: statesData } = useQuery(
        useMemo(() => ["list-states", countryId], [countryId]),
        async () => {
            if (countryId) {
                const response = await stateList(countryId);
                return response?.data;
            }
        },
        {
            enabled: !!countryId,
            refetchOnWindowFocus: false,
        }
    );

    // city list
    const { data: citiesData } = useQuery(
        useMemo(() => ["list-cities", stateId], [stateId]),
        async () => {
            if (stateId) {
                const response = await citiesList(stateId);
                return response?.data;
            }
            return [];
        },
        {
            enabled: !!stateId,
            refetchOnWindowFocus: false,
        }
    );

    // Helper functions to get names by ID
    const getCountryName = (countryId: string) => {
        const country = countriesData?.find((c: any) => c._id === countryId);
        return country?.name || "";
    };

    const getStateName = (stateId: string) => {
        const state = statesData?.find((s: any) => s._id === stateId);
        return state?.name || "";
    };

    const getCityName = (cityId: string) => {
        const city = citiesData?.find((c: any) => c._id === cityId);
        return city?.name || "";
    };

    // Set country and state IDs when site data loads
    useEffect(() => {
        if (siteData) {
            if (siteData.countryId) {
                setCountryId(siteData.countryId);
            }
            if (siteData.stateId) {
                setStateId(siteData.stateId);
            }
        }
    }, [siteData]);

    if (showError404 || (!siteId && !siteFetching)) {
        return <Error404Container />;
    }

    if (siteFetching) {
        return <Loading />;
    }

    const site = siteData;
    const address = site?.address || {};

    const FormField = ({
        icon: Icon,
        label,
        value,
        className = "",
        truncate = false,
    }: {
        icon?: React.ComponentType<{ className?: string }>;
        label: string;
        value: React.ReactNode;
        className?: string;
        truncate?: boolean;
    }) => (
        <div
            className={`bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200 min-w-0 ${className}`}
        >
            <div className="flex items-center gap-3 mb-3">
                {Icon && <Icon className="w-5 h-5 text-blue-600 shrink-0" />}
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                    {label}
                </label>
            </div>
            {typeof value === "string" && truncate ? (
                <TableTruncatedCell value={value} className="font-medium text-lg" />
            ) : (
                <div className="font-medium text-lg leading-relaxed">
                    {value || <span className="text-gray-400 italic">Not specified</span>}
                </div>
            )}
        </div>
    );

    return (
        <Card className="mb-6">
            <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                <div className="flex justify-end items-center gap-2">
                    <Button
                        className={"ps-2"}
                        size={"sm"}
                        onClick={() => navigateTo(`${webUser === "admin" ? `site/list?id=${companyId}` : "site/list"}`)}
                    >
                        <ArrowLeft className="me-1" /> {t("general_module.back")}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="dialog-body">
                    <div className="space-y-4 px-6 py-4">
                        <div className="min-h-screen bg-background p-6 rounded-xl">
                            <div className="max-w-6xl mx-auto">
                                {/* Header */}
                                <div className="text-center mb-8">
                                    <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-4 overflow-hidden">
                                        {site?.profileImage ? (
                                            <img
                                                src={`${BASE_URL || "your-base-url"}/${site.profileImage}`}
                                                alt="Site Profile"
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <Building2 className="w-8 h-8 text-white" />
                                        )}
                                    </div>
                                    <div className="w-full max-w-2xl mx-auto px-4 mb-2">
                                        <TableTruncatedCell
                                            value={site?.name || t("site.site_details")}
                                            className="text-3xl font-bold text-center"
                                        />
                                    </div>
                                    <div className="flex justify-center items-center gap-4 mt-2">
                                        <div className="flex items-center gap-2 px-3 py-1 bg-green-100 dark:bg-green-900/30 rounded-full">
                                            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                                            <span className="text-sm font-medium text-green-700 dark:text-green-400">
                                                {t("site.active")}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Main Content */}
                                <div className="grid gap-6">
                                    {/* Basic Information Section */}
                                    <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                                        <div className="bg-muted/30 border-b border-border px-6 py-4">
                                            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                                <User className="w-5 h-5" />
                                                {t("site.basic_information")}
                                            </h2>
                                        </div>
                                        <div className="p-6">
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                                <FormField icon={Building2} label={t("general_module.name") || "Name"} value={site?.name} truncate />
                                                <FormField icon={Mail} label={t("company_module.email") || "Email"} value={site?.email} truncate />
                                                <FormField icon={Phone} label={t("site.mobile")} value={site?.mobile} />
                                                <FormField icon={Calendar} label={t("common.created")} value={moment(site?.createdAt).format("DD/MM/YYYY")} />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Location Information Section */}
                                    <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                                        <div className="bg-muted/30 border-b border-border px-6 py-4">
                                            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                                <MapPin className="w-5 h-5" />
                                                {t("site.location_information")}
                                            </h2>
                                        </div>
                                        <div className="p-6">
                                            <div className="grid gap-6">
                                                <FormField
                                                    icon={MapPin}
                                                    label={t("site.full_address")}
                                                    value={address?.fullAddress}
                                                />

                                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                                    <FormField
                                                        icon={Globe}
                                                        label={t("site.country")}
                                                        value={getCountryName(site?.countryId) || address?.country}
                                                    />
                                                    <FormField
                                                        icon={MapPin}
                                                        label={t("site.state")}
                                                        value={getStateName(site?.stateId) || address?.state}
                                                    />
                                                    <FormField
                                                        icon={MapPin}
                                                        label={t("site.city")}
                                                        value={getCityName(site?.cityId) || address?.city}
                                                    />
                                                    <FormField
                                                        icon={MapPin}
                                                        label={t("site.allowed_radius")}
                                                        value={
                                                            site?.allowedRadius != null &&
                                                            site?.allowedRadius !== undefined &&
                                                            Number.isFinite(Number(site.allowedRadius))
                                                                ? `${Number(site.allowedRadius).toLocaleString(undefined, {
                                                                      maximumFractionDigits: 6,
                                                                  })} ${t("site.kilometers_abbr")}`
                                                                : undefined
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* QR Code Section — requires site_qr for supervisors */}
                                    {canViewQR && (
                                    <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                                        <SiteQRSection
                                            siteId={siteId}
                                            qrKey={site?.qrKey}
                                            qrGeneratedAt={site?.qrGeneratedAt}
                                            t={t}
                                            timezone={companyTimezone}
                                            canManageQR={canManageQR}
                                        />
                                    </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};

export default ViewSite;
