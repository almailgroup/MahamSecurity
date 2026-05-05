"use client";

import { Button } from "@/components/ui/button";
import { useState, useMemo, useEffect } from "react";
import { useQuery } from "react-query";
import { ArrowLeft, Mail, Phone, MapPin, Building2, User, CheckCircle, Calendar, Activity } from "lucide-react";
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
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const ViewSite = ({ t, webUser }: { t: (key: string) => string; webUser: string }) => {
    const { navigateTo } = useAppNavigation();
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData }: AuthStoreProps = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    // Company can always manage QR; Supervisor needs site_qr permission
    const canManageQR =
        adminData?.userType === UserType.COMPANY ||
        (adminData?.userType === UserType.SUPERVISOR && permissions.includes("site_qr"));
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

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/40 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
            <div className="container mx-auto py-8 px-4 space-y-8">
                <div className="flex items-center justify-end">
                    <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                        {/* <CardTitle>{t("site.edit_site")}</CardTitle> */}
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
                </div>

                {/* Hero Header Card with Gradient Background */}
                <Card className="relative overflow-hidden border-0 shadow-2xl bg-gradient-to-br from-white via-blue-50/50 to-indigo-100/50 dark:from-slate-800 dark:via-slate-700 dark:to-slate-800">
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-transparent to-indigo-600/10"></div>
                    <CardHeader className="relative pb-8 pt-8">
                        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
                            <div className="relative group">
                                <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl blur opacity-75 group-hover:opacity-100 transition-opacity"></div>
                                <div className="relative w-20 h-20 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-xl">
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
                            </div>
                            <div className="flex-1 space-y-2">
                                <CardTitle className="text-4xl font-bold bg-gradient-to-r from-slate-800 to-slate-600 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                                    {site?.name || t("site.site_details")}
                                </CardTitle>
                                {/* <p className="text-lg text-slate-600 dark:text-slate-400 flex items-center gap-2">
                                    <Star className="w-4 h-4 text-yellow-500" />
                                    {t("site.site_information")}
                                </p> */}
                                <div className="flex items-center gap-4 pt-2">
                                    <div className="flex items-center gap-2 px-3 py-1 bg-green-100 dark:bg-green-900/30 rounded-full">
                                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                                        <span className="text-sm font-medium text-green-700 dark:text-green-400">
                                            {t("site.active")}
                                        </span>
                                    </div>
                                    {/* <div className="flex items-center gap-2 px-3 py-1 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                                        <Globe className="w-3 h-3 text-blue-600" />
                                        <span className="text-sm font-medium text-blue-700 dark:text-blue-400">
                                            {t("site.main_site")}
                                        </span>
                                    </div> */}
                                </div>
                            </div>
                        </div>
                    </CardHeader>
                </Card>

                {/* Main Content Grid with Enhanced Cards */}
                <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
                    {/* Basic Information - Enhanced */}
                    <Card className="xl:col-span-3 group hover:shadow-2xl transition-all duration-500 border-0 shadow-lg bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm">
                        <CardHeader className="pb-6">
                            <CardTitle className="flex items-center gap-3 text-2xl">
                                <div className="p-2 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg">
                                    <User className="w-6 h-6 text-white" />
                                </div>
                                {t("site.basic_information")}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-8">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                {/* Site Name */}
                                <div className="space-y-3 group/item">
                                    <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                                        {t("site.site_name")}
                                    </label>
                                    <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-slate-50 to-blue-50/50 dark:from-slate-700 dark:to-slate-600 p-4 border border-slate-200/50 dark:border-slate-600/50 group-hover/item:shadow-md transition-all duration-300">
                                        <div className="flex items-center gap-4">
                                            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                                                <Building2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                            </div>
                                            <span className="font-semibold text-lg text-slate-700 dark:text-slate-200">
                                                {site?.name || "-"}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Email */}
                                <div className="space-y-3 group/item">
                                    <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                                        {t("site.email")}
                                    </label>
                                    <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-slate-50 to-green-50/50 dark:from-slate-700 dark:to-slate-600 p-4 border border-slate-200/50 dark:border-slate-600/50 group-hover/item:shadow-md transition-all duration-300">
                                        <div className="flex items-center gap-4">
                                            <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                                                <Mail className="w-5 h-5 text-green-600 dark:text-green-400" />
                                            </div>
                                            <span className="font-semibold text-lg text-slate-700 dark:text-slate-200">
                                                {site?.email || "-"}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Mobile */}
                                <div className="lg:col-span-2 space-y-3 group/item">
                                    <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                                        {t("site.mobile")}
                                    </label>
                                    <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-slate-50 to-orange-50/50 dark:from-slate-700 dark:to-slate-600 p-4 border border-slate-200/50 dark:border-slate-600/50 group-hover/item:shadow-md transition-all duration-300">
                                        <div className="flex items-center gap-4">
                                            <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-lg">
                                                <Phone className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                                            </div>
                                            <span className="font-semibold text-lg text-slate-700 dark:text-slate-200">
                                                {site?.mobile || "-"}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Enhanced Quick Stats Sidebar */}
                    <Card className="group hover:shadow-2xl transition-all duration-500 border-0 shadow-lg bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm">
                        <CardHeader className="pb-6">
                            <CardTitle className="text-xl flex items-center gap-2">
                                <Activity className="w-5 h-5 text-indigo-600" />
                                {t("site.quick_info")}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {/* Status Card */}
                            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-50 to-emerald-100 dark:from-green-900/20 dark:to-emerald-900/20 p-6 border border-green-200/50 dark:border-green-700/50 group-hover:scale-105 transition-transform duration-300">
                                <div className="absolute top-0 right-0 w-24 h-24 bg-green-500/10 rounded-full -translate-y-8 translate-x-8"></div>
                                <div className="relative">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className="relative">
                                                <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                                                <div className="absolute inset-0 w-3 h-3 bg-green-500 rounded-full animate-ping opacity-75"></div>
                                            </div>
                                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                                                {t("site.status")}
                                            </span>
                                        </div>
                                        <CheckCircle className="w-5 h-5 text-green-600" />
                                    </div>
                                    <div className="text-2xl font-bold text-green-700 dark:text-green-400">
                                        {t("site.active")}
                                    </div>
                                </div>
                            </div>

                            {/* Type Card */}
                            {/* <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-blue-900/20 dark:to-indigo-900/20 p-6 border border-blue-200/50 dark:border-blue-700/50 group-hover:scale-105 transition-transform duration-300">
                                <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/10 rounded-full -translate-y-8 translate-x-8"></div>
                                <div className="relative">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <Globe className="w-4 h-4 text-blue-600" />
                                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                                                {t("site.type")}
                                            </span>
                                        </div>
                                        <Star className="w-5 h-5 text-blue-600" />
                                    </div>
                                    <div className="text-2xl font-bold text-blue-700 dark:text-blue-400">
                                        {t("site.main_site")}
                                    </div>
                                </div>
                            </div> */}

                            {/* Additional Stats */}
                            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-700/50">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-slate-500" />
                                        <span className="text-sm font-medium">{t("common.created")}</span>
                                    </div>
                                    <span className="text-sm text-slate-600 dark:text-slate-400">
                                        {moment(site.createdAt).format("DD/MM/YYYY")}
                                    </span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Enhanced Location Information */}
                <Card className="group hover:shadow-2xl transition-all duration-500 border-0 shadow-lg bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm">
                    <CardHeader className="pb-6">
                        <CardTitle className="flex items-center gap-3 text-2xl">
                            <div className="p-2 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-lg">
                                <MapPin className="w-6 h-6 text-white" />
                            </div>
                            {t("site.location_information")}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-8">
                        {/* Full Address - Featured */}
                        <div className="space-y-4">
                            <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                                {t("site.full_address")}
                            </label>
                            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/30 dark:from-slate-700 dark:to-slate-600 p-6 border border-slate-200/50 dark:border-slate-600/50 group-hover:shadow-lg transition-all duration-300">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-500/5 to-indigo-500/5 rounded-full -translate-y-16 translate-x-16"></div>
                                <div className="relative flex items-start gap-4">
                                    <div className="p-3 bg-gradient-to-r from-blue-100 to-indigo-100 dark:from-blue-900/30 dark:to-indigo-900/30 rounded-xl">
                                        <MapPin className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                                    </div>
                                    <div className="flex-1">
                                        <span className="text-lg font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                                            {address?.fullAddress || "-"}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Location Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
                            {/* Country */}
                            <div className="space-y-3 group/item">
                                <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                                    {t("site.country")}
                                </label>
                                <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-slate-50 to-purple-50/50 dark:from-slate-700 dark:to-slate-600 p-4 border border-slate-200/50 dark:border-slate-600/50 group-hover/item:shadow-md group-hover/item:scale-105 transition-all duration-300">
                                    <span className="font-semibold text-lg text-slate-700 dark:text-slate-200">
                                        {getCountryName(site?.countryId) || address?.country || "-"}
                                    </span>
                                </div>
                            </div>

                            {/* State */}
                            <div className="space-y-3 group/item">
                                <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                                    {t("site.state")}
                                </label>
                                <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-slate-50 to-pink-50/50 dark:from-slate-700 dark:to-slate-600 p-4 border border-slate-200/50 dark:border-slate-600/50 group-hover/item:shadow-md group-hover/item:scale-105 transition-all duration-300">
                                    <span className="font-semibold text-lg text-slate-700 dark:text-slate-200">
                                        {getStateName(site?.stateId) || address?.state || "-"}
                                    </span>
                                </div>
                            </div>

                            {/* City */}
                            <div className="space-y-3 group/item">
                                <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                                    {t("site.city")}
                                </label>
                                <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-slate-50 to-cyan-50/50 dark:from-slate-700 dark:to-slate-600 p-4 border border-slate-200/50 dark:border-slate-600/50 group-hover/item:shadow-md group-hover/item:scale-105 transition-all duration-300">
                                    <span className="font-semibold text-lg text-slate-700 dark:text-slate-200">
                                        {getCityName(site?.cityId) || address?.city || "-"}
                                    </span>
                                </div>
                            </div>

                            {/* Allowed radius */}
                            <div className="space-y-3 group/item">
                                <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                                    {t("site.allowed_radius")}
                                </label>
                                <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-slate-50 to-amber-50/50 dark:from-slate-700 dark:to-slate-600 p-4 border border-slate-200/50 dark:border-slate-600/50 group-hover/item:shadow-md group-hover/item:scale-105 transition-all duration-300">
                                    <span className="font-semibold text-lg text-slate-700 dark:text-slate-200">
                                        {site?.allowedRadius != null &&
                                        site?.allowedRadius !== undefined &&
                                        Number.isFinite(Number(site.allowedRadius))
                                            ? `${Number(site.allowedRadius).toLocaleString(undefined, {
                                                  maximumFractionDigits: 6,
                                              })} ${t("site.kilometers_abbr")}`
                                            : "—"}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* QR Code Section */}
                <Card className="group hover:shadow-2xl transition-all duration-500 border-0 shadow-lg bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm">
                    <CardContent className="pt-6">
                        <SiteQRSection
                            siteId={siteId}
                            qrKey={site?.qrKey}
                            qrGeneratedAt={site?.qrGeneratedAt}
                            t={t}
                            timezone={companyTimezone}
                            canManageQR={canManageQR}
                        />
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default ViewSite;
