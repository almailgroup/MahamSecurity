"use client";
import { Button } from "@/components/ui/button";
import { useState, useMemo } from "react";
import { useQuery } from "react-query";
import { Calendar, Mail, ArrowLeft } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getGuardByIdApi } from "@/actions/authAction";
import { getGuardLeaveBalances } from "@/actions/guardLeavePolicyAction";
import Image from "next/image";
import { handleApiError } from "@/lib/validation";
import React from "react";
import Loading from "../loader";
import { User, Phone, MapPin, Globe, FileText, Users, Ruler, Weight, EyeIcon, History, Wallet } from "lucide-react";
import ImagePreviewModal from "../ImagePreviewModal";
import moment from "moment";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { sanitizeWeekOffDays, WEEK_OFF_DAYS } from "@/lib/weekOffDays";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { cn } from "@/lib/utils";
import { GuardLeaveBalanceModal } from "@/modals/GuardLeaveBalanceModal";
import { GuardScheduleHistoryModal } from "@/modals/GuardScheduleHistoryModal";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const ViewGuard = ({ t, webUser }: { t: (key: string) => string; webUser?: string }) => {
    const { navigateTo } = useAppNavigation();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const guardId: any = searchParams.get("id");
    const companyId = searchParams.get("companyId");
    const skipPermissionCheck = searchParams.get("isPermission") === "true";
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("");
    const [leaveBalanceModalOpen, setLeaveBalanceModalOpen] = useState(false);
    const [scheduleHistoryOpen, setScheduleHistoryOpen] = useState(false);

    const isSiteManagement = adminData?.userType === UserType.SITE_MANAGEMENT;

    const canViewSalaryHistory =
        [UserType.ADMIN, UserType.COMPANY].includes(adminData?.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData?.userType) &&
            permissions.includes("payroll_setting_history_list")) ||
        ([UserType.SUB_ADMIN].includes(adminData?.userType) &&
            permissions.includes("employee_salary_history_view"));

    // Handle image preview
    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    // Handle image modal close
    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    const { data: guardData, isLoading: isGuardDetailLoading } = useQuery(
        useMemo(() => ["get-guard-details", guardId, skipPermissionCheck], [guardId, skipPermissionCheck]),
        async () => {
            const response = await getGuardByIdApi(guardId, skipPermissionCheck);
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled: !!guardId,
            refetchOnWindowFocus: false,
        }
    );

    const { data: guardLeavePolicyData } = useQuery(
        useMemo(
            () => ["guard-leave-policy-assignment", guardId, skipPermissionCheck],
            [guardId, skipPermissionCheck]
        ),
        async () => {
            const response = await getGuardLeaveBalances(guardId, skipPermissionCheck);
            if (response?.status === 2) {
                return null;
            }
            return response?.data ?? null;
        },
        {
            enabled: !!guardId,
            refetchOnWindowFocus: false,
        }
    );

    const FormField = ({
        icon: Icon,
        label,
        value,
        className = "",
        preserveCase = false,
        truncate = false,
        actionButton,
    }: {
        icon?: React.ComponentType<{ className?: string }>;
        label: string;
        value: string | undefined;
        className?: string;
        preserveCase?: boolean;
        truncate?: boolean;
        actionButton?: React.ReactNode;
    }) => (
        <div
            className={`bg-card  rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200 min-w-0 ${className}`}
        >
            <div className="flex items-center gap-3 mb-3">
                {Icon && <Icon className="w-5 h-5 text-blue-600 shrink-0" />}
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                    {label}
                </label>
            </div>
            {value ? (
                <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0 pr-2">
                        {truncate ? (
                            <TableTruncatedCell
                                value={value}
                                className={cn(
                                    "font-medium text-lg",
                                    preserveCase ? "normal-case" : "capitalize"
                                )}
                            />
                        ) : (
                            <p className={`font-medium text-lg leading-relaxed ${preserveCase ? "normal-case" : "capitalize"} truncate`}>
                                {value}
                            </p>
                        )}
                    </div>
                    {actionButton && <div className="shrink-0">{actionButton}</div>}
                </div>
            ) : (
                <span className="text-gray-400 italic normal-case">Not specified</span>
            )}
        </div>
    );

    const weekOffDaysLabel = useMemo(() => {
        const selectedDays = sanitizeWeekOffDays(guardData?.guard?.weekOffDays ?? []);
        if (selectedDays.length === 0) {
            return undefined;
        }

        return selectedDays
            .map((day) => {
                const dayMeta = WEEK_OFF_DAYS.find((entry) => entry.value === day);
                return dayMeta ? t(dayMeta.labelKey) : String(day);
            })
            .join(", ");
    }, [guardData?.guard?.weekOffDays, t]);

    const leavePolicyName = useMemo(() => {
        const assignmentPolicyName = guardLeavePolicyData?.assignment?.policyName?.trim();
        const guardPolicyName = guardData?.leavePolicyDetails?.policyName?.trim();
        return assignmentPolicyName || guardPolicyName || t("guard_module.leave_policy_not_assigned");
    }, [
        guardLeavePolicyData?.assignment?.policyName,
        guardData?.leavePolicyDetails?.policyName,
        t,
    ]);

    // Check if guard documents exist and have items
    const hasGuardDocuments =
        guardData?.guardDocuments && Array.isArray(guardData.guardDocuments) && guardData.guardDocuments.length > 0;

    const additionalNotes = guardData?.guard?.notes?.trim();
    const hasAdditionalNotes =
        Boolean(additionalNotes) && additionalNotes !== t("guard_module.no_addtional_notes");

    return (
        <>
            {isGuardDetailLoading ? (
                <Loading />
            ) : (
                <Card className="mb-6">
                    <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                        <div className="flex justify-end items-center gap-2">
                            {canViewSalaryHistory && guardId && (
                                <Button
                                    size={"sm"}
                                    variant="outline"
                                    onClick={() =>
                                        navigateTo(
                                            `payroll/salary-history?guardId=${guardId}${
                                                companyId &&
                                                companyId !== "null" &&
                                                companyId !== "undefined"
                                                    ? `&companyId=${companyId}`
                                                    : ""
                                            }`
                                        )
                                    }
                                    className="gap-1.5"
                                >
                                    <Wallet className="size-4" />
                                    {t("payroll.salary_history.title")}
                                </Button>
                            )}
                            <Button
                                className={"ps-2"}
                                size={"sm"}
                                onClick={() =>
                                    navigateTo(`${webUser === "admin" ? `guard/list?id=${companyId}` : "guard/list"}`)
                                }
                            >
                                <ArrowLeft className="me-1" /> {t("general_module.back")}
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                        <div className="dialog-body">
                            <div className="space-y-4 px-6 py-4">
                                {/* Two fields per row */}
                                <div className="min-h-screen bg-background p-6 rounded-xl">
                                    <div className="max-w-6xl mx-auto">
                                         {/* Header */}
                                         <div className="text-center mb-10 flex flex-col items-center justify-center">
                                             <div className="relative group mb-4">
                                                 {/* Decorative background ring/glow */}
                                                 <div className="absolute inset-0 bg-blue-600/20 rounded-full blur-md group-hover:bg-blue-600/30 transition-all duration-300"></div>
                                                 
                                                 <div 
                                                     className="relative w-28 h-28 rounded-full overflow-hidden border-4 border-white dark:border-zinc-900 shadow-xl bg-muted flex items-center justify-center cursor-pointer"
                                                     onClick={() => {
                                                         if (guardData?.profileImage && BASE_URL) {
                                                             // Preview modal: original image
                                                             handleClickImage(`${BASE_URL}/${guardData.profileImage}`);
                                                         }
                                                     }}
                                                 >
                                                     {guardData?.profileImage && BASE_URL ? (
                                                         <>
                                                             <Image
                                                                 src={
                                                                     s3PublicUrl(buildS3ThumbnailKey(guardData.profileImage)) ||
                                                                     `${BASE_URL}/${guardData.profileImage}`
                                                                 }
                                                                 alt="Employee Profile"
                                                                 width={112}
                                                                 height={112}
                                                                 unoptimized
                                                                 className="w-full h-full object-cover object-center transform group-hover:scale-105 transition-transform duration-300"
                                                                 onError={(e) => {
                                                                     // Fallback to original if thumbnail missing
                                                                     const el = e.target as HTMLImageElement;
                                                                     const original = `${BASE_URL}/${guardData.profileImage}`;
                                                                     if (el.src !== original) {
                                                                         el.src = original;
                                                                     }
                                                                 }}
                                                             />
                                                             <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition duration-300 flex items-center justify-center rounded-full">
                                                                 <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                                     <div className="bg-white rounded-full p-2 shadow-lg">
                                                                         <EyeIcon className="h-5 w-5 text-gray-600" />
                                                                     </div>
                                                                 </div>
                                                             </div>
                                                         </>
                                                     ) : (
                                                         <div className="w-full h-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center">
                                                             <User className="w-12 h-12 text-white/90" />
                                                         </div>
                                                     )}
                                                 </div>
                                             </div>
                                             <div className="w-full max-w-2xl px-4">
                                                 <h1
                                                     className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground text-center truncate"
                                                     title={guardData?.name || t("guard_module.guard_profile")}
                                                 >
                                                     {guardData?.name || t("guard_module.guard_profile")}
                                                 </h1>
                                             </div>
                                             <p className="text-sm font-medium text-muted-foreground mt-2 max-w-md bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 px-4 py-1.5 rounded-full inline-block">
                                                 {t("guard_module.guard_profile")}
                                             </p>
                                         </div>

                                        {/* Main Content */}
                                        <div className="grid gap-6">
                                            {/* Personal Information Section */}
                                            <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                                                <div className="bg-muted/30 border-b border-border px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                                        <User className="w-5 h-5" />
                                                        {t("guard_module.guard_personal__info")}
                                                    </h2>
                                                </div>
                                                <div className="p-6">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                                        <FormField
                                                            icon={User}
                                                            label={t("guard_module.name")}
                                                            value={guardData?.name}
                                                            truncate
                                                        />
                                                        <FormField
                                                            icon={Mail}
                                                            label={t("guard_module.email")}
                                                            value={guardData?.email}
                                                            preserveCase
                                                            truncate
                                                        />
                                                        <FormField
                                                            icon={Users}
                                                            label={t("guard_module.guard_number")}
                                                            value={guardData?.guard?.guardNumber}
                                                        />
                                                        <FormField
                                                            icon={Phone}
                                                            label={t("guard_module.mobile")}
                                                            value={guardData?.mobile}
                                                        />
                                                        <FormField
                                                            icon={Users}
                                                            label={t("guard_module.gender")}
                                                            value={guardData?.guard?.gender}
                                                        />
                                                        <FormField
                                                            icon={Calendar}
                                                            label={t("guard_module.date_of_birth")}
                                                            value={formatDateInTimezone(
                                                                guardData?.guard?.dateOfBirth,
                                                                adminData?.attendanceTimezone,
                                                                "DD/MM/YYYY"
                                                            )}
                                                        />
                                                        <FormField
                                                            icon={Calendar}
                                                            label={t("guard_module.join_date")}
                                                            value={formatDateInTimezone(
                                                                guardData?.guard?.joinDate,
                                                                adminData?.attendanceTimezone,
                                                                "DD/MM/YYYY"
                                                            )}
                                                        />
                                                        <FormField
                                                            icon={Calendar}
                                                            label={t("guard_module.weekoff_dates")}
                                                            value={weekOffDaysLabel}
                                                        />
                                                        <FormField
                                                            icon={Calendar}
                                                            label={t("guard_module.leave_policy")}
                                                            value={leavePolicyName}
                                                            preserveCase
                                                            actionButton={
                                                                <Button 
                                                                    variant="outline" 
                                                                    size="sm" 
                                                                    onClick={() => setLeaveBalanceModalOpen(true)}
                                                                >
                                                                    {t("guard_module.view_leave_balance") || "View Leave Balance"}
                                                                </Button>
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Identity & documents Section */}
                                            <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                                                <div className="bg-muted/30 border-b border-border px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                                        <FileText className="w-5 h-5" />
                                                        {t("guard_module.identity_details")}
                                                    </h2>
                                                </div>
                                                <div className="p-6">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                                        <FormField
                                                            icon={Globe}
                                                            label={t("guard_module.nationality")}
                                                            value={guardData?.guard?.nationalityDisplay}
                                                        />
                                                        <FormField
                                                            icon={FileText}
                                                            label={t("guard_module.civil_id")}
                                                            value={guardData?.guard?.civilId}
                                                        />
                                                        <FormField
                                                            icon={Calendar}
                                                            label={t("guard_module.civil_id_expiry")}
                                                            value={formatDateInTimezone(
                                                                guardData?.guard?.civilIdExpiryDate,
                                                                adminData?.attendanceTimezone,
                                                                "DD/MM/YYYY"
                                                            )}
                                                        />
                                                        <FormField
                                                            icon={FileText}
                                                            label={t("guard_module.passport_number")}
                                                            value={guardData?.guard?.passportNumber}
                                                        />
                                                        <FormField
                                                            icon={Calendar}
                                                            label={t("guard_module.passport_expiry")}
                                                            value={formatDateInTimezone(
                                                                guardData?.guard?.passportExpiryDate,
                                                                adminData?.attendanceTimezone,
                                                                "DD/MM/YYYY"
                                                            )}
                                                        />
                                                        <FormField
                                                            icon={FileText}
                                                            label={t("guard_module.driving_licence")}
                                                            value={guardData?.guard?.drivingLicence}
                                                        />
                                                        <FormField
                                                            icon={Calendar}
                                                            label={t("guard_module.driving_licence_expiry")}
                                                            value={formatDateInTimezone(
                                                                guardData?.guard?.drivingLicenceExpiryDate,
                                                                adminData?.attendanceTimezone,
                                                                "DD/MM/YYYY"
                                                            )}
                                                        />
                                                        <FormField
                                                            icon={FileText}
                                                            label={t("guard_module.qualification")}
                                                            value={guardData?.guard?.qualification}
                                                        />
                                                        <FormField
                                                            icon={FileText}
                                                            label={t("guard_module.experience")}
                                                            value={
                                                                guardData?.guard?.experience !== undefined &&
                                                                guardData?.guard?.experience !== null
                                                                    ? String(guardData.guard.experience)
                                                                    : undefined
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Physical Details Section */}
                                            <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                                                <div className="bg-muted/30 border-b border-border px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                                        <Ruler className="w-5 h-5" />
                                                        {t("guard_module.physical_detail")}
                                                    </h2>
                                                </div>
                                                <div className="p-6">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                        <FormField
                                                            icon={Ruler}
                                                            label={t("guard_module.height")}
                                                            value={guardData?.guard?.height}
                                                        />
                                                        <FormField
                                                            icon={Weight}
                                                            label={t("guard_module.weight")}
                                                            value={guardData?.guard?.weight}
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Professional Information Section */}
                                            <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                                                <div className="bg-muted/30 border-b border-border px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                                        <Users className="w-5 h-5" />
                                                        {t("guard_module.guard_professional_info")}
                                                    </h2>
                                                </div>
                                                <div className="p-6">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                        <FormField
                                                            icon={Users}
                                                            label={t("guard_module.select_guard_type")}
                                                            value={guardData?.guardType?.title}
                                                        />
                                                        <FormField
                                                            icon={MapPin}
                                                            label={t("guard_module.select_site")}
                                                            value={
                                                                guardData?.siteDetails?.name ||
                                                                guardData?.guard?.siteManagementId
                                                            }
                                                            truncate
                                                            actionButton={
                                                                !isSiteManagement ? (
                                                                    <Button
                                                                        variant="outline"
                                                                        size="sm"
                                                                        onClick={() => setScheduleHistoryOpen(true)}
                                                                        className="gap-1.5"
                                                                    >
                                                                        <History className="w-4 h-4" />
                                                                        {t("guard_module.site_history") || "History"}
                                                                    </Button>
                                                                ) : undefined
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Location Information Section */}
                                            <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                                                <div className="bg-muted/30 border-b border-border px-6 py-4">
                                                    <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                                        <MapPin className="w-5 h-5" />
                                                        {t("guard_module.guard_location_info")}
                                                    </h2>
                                                </div>
                                                <div className="p-6">
                                                    <div className="grid gap-6">
                                                        <div>
                                                            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide mb-4">
                                                                {t("guard_module.permanent_address")}
                                                            </h3>
                                                            <div className="grid gap-6">
                                                                <FormField
                                                                    icon={MapPin}
                                                                    label={t("guard_module.permanent_address")}
                                                                    value={guardData?.address?.fullAddress}
                                                                />
                                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                                    <FormField
                                                                        icon={Globe}
                                                                        label={t("guard_module.country")}
                                                                        value={guardData?.address?.country}
                                                                    />
                                                                    <FormField
                                                                        icon={MapPin}
                                                                        label={t("guard_module.state")}
                                                                        value={guardData?.address?.state}
                                                                    />
                                                                    <FormField
                                                                        icon={MapPin}
                                                                        label={t("guard_module.city")}
                                                                        value={guardData?.address?.city}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div>
                                                            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide mb-4">
                                                                {t("guard_module.present_address")}
                                                            </h3>
                                                            <div className="grid gap-6">
                                                                <FormField
                                                                    icon={MapPin}
                                                                    label={t("guard_module.present_address")}
                                                                    value={guardData?.guard?.presentAddress?.fullAddress}
                                                                    className="md:col-span-2"
                                                                />
                                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                                    <FormField
                                                                        icon={Globe}
                                                                        label={t("guard_module.country")}
                                                                        value={guardData?.guard?.presentAddress?.country}
                                                                    />
                                                                    <FormField
                                                                        icon={MapPin}
                                                                        label={t("guard_module.state")}
                                                                        value={guardData?.guard?.presentAddress?.state}
                                                                    />
                                                                    <FormField
                                                                        icon={MapPin}
                                                                        label={t("guard_module.city")}
                                                                        value={guardData?.guard?.presentAddress?.city}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Additional Notes Section */}
                                            {hasAdditionalNotes && (
                                                <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                                                    <div className="bg-muted/30 border-b border-border px-6 py-4">
                                                        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                                            <FileText className="w-5 h-5" />
                                                            {t("guard_module.addtional_notes")}
                                                        </h2>
                                                    </div>
                                                    <div className="p-6">
                                                        <div className="bg-transparent rounded-xl p-6 border border-border">
                                                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide mb-3 flex items-center gap-2">
                                                                <FileText className="w-4 h-4" />
                                                                {t("guard_module.notes")}
                                                            </label>
                                                            <p className="leading-relaxed text-base">{additionalNotes}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Guard Documents/Images Section - Only show if documents exist */}
                                            {hasGuardDocuments && (
                                                <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                                                    <div className="bg-muted/30 border-b border-border px-6 py-4">
                                                        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                                            {t("guard_module.guard_doc_images")}
                                                        </h2>
                                                    </div>
                                                    <div className="p-6">
                                                        <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-7 gap-2">
                                                            {guardData.guardDocuments.map((file: any, idx: number) => {
                                                                const fileUrl = `${BASE_URL}/${file.fileUrl}`;
                                                                const isImage = /\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(file.fileUrl);
                                                                const isPdfOrDoc = /\.(pdf|doc|docx)$/i.test(file.fileUrl);
                                                                const thumbUrl =
                                                                    (file.thumbnail
                                                                        ? `${BASE_URL}/${file.thumbnail}`
                                                                        : null) ||
                                                                    (isImage
                                                                        ? s3PublicUrl(buildS3ThumbnailKey(file.fileUrl))
                                                                        : null) ||
                                                                    fileUrl;

                                                                const handleClick = () => {
                                                                    if (isImage) {
                                                                        handleClickImage(fileUrl);
                                                                    } else if (isPdfOrDoc) {
                                                                        window.open(fileUrl, "_blank");
                                                                    }
                                                                };

                                                                return (
                                                                    <div key={idx} className="group relative cursor-pointer">
                                                                        <div
                                                                            className="aspect-square bg-transparent rounded-xl border-2 border-border hover:border-indigo-500 transition-colors duration-300 shadow-sm hover:shadow-lg overflow-hidden flex items-center justify-center"
                                                                            onClick={handleClick}
                                                                        >
                                                                            {isImage ? (
                                                                                <Image
                                                                                    src={thumbUrl || fileUrl}
                                                                                    alt={`Employee document ${idx + 1}`}
                                                                                    width={200}
                                                                                    height={200}
                                                                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                                                    onError={(e) => {
                                                                                        if (e.currentTarget.src !== fileUrl) {
                                                                                            e.currentTarget.src = fileUrl;
                                                                                            return;
                                                                                        }
                                                                                        e.currentTarget.src =
                                                                                            "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23f3f4f6'/%3E%3Ctext x='50' y='50' font-family='Arial' font-size='12' fill='%23666' text-anchor='middle' dy='0.3em'%3EImage%3C/text%3E%3C/svg%3E";
                                                                                    }}
                                                                                />
                                                                            ) : (
                                                                                <div className="flex flex-col items-center justify-center text-gray-500 px-2 text-center select-none">
                                                                                    <div className="mb-1">
                                                                                        {isPdfOrDoc ? (
                                                                                            // PDF Icon
                                                                                            <svg
                                                                                                xmlns="http://www.w3.org/2000/svg"
                                                                                                className="h-10 w-10 text-red-500"
                                                                                                fill="none"
                                                                                                viewBox="0 0 24 24"
                                                                                                stroke="currentColor"
                                                                                            >
                                                                                                <path
                                                                                                    strokeLinecap="round"
                                                                                                    strokeLinejoin="round"
                                                                                                    strokeWidth={2}
                                                                                                    d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h9l7 7v9a2 2 0 01-2 2z"
                                                                                                />
                                                                                            </svg>
                                                                                        ) : (
                                                                                            // DOC Icon
                                                                                            <svg
                                                                                                xmlns="http://www.w3.org/2000/svg"
                                                                                                className="h-10 w-10 text-blue-500"
                                                                                                fill="none"
                                                                                                viewBox="0 0 24 24"
                                                                                                stroke="currentColor"
                                                                                            >
                                                                                                <path
                                                                                                    strokeLinecap="round"
                                                                                                    strokeLinejoin="round"
                                                                                                    strokeWidth={2}
                                                                                                    d="M7 7h10M7 11h10M7 15h7"
                                                                                                />
                                                                                            </svg>
                                                                                        )}
                                                                                    </div>
                                                                                    <span className="text-sm font-semibold">
                                                                                        {isPdfOrDoc ? "PDF Document" : "DOC File"}
                                                                                    </span>
                                                                                    <span className="text-xs text-gray-400 break-all">
                                                                                        {file.fileName || `Document ${idx + 1}`}
                                                                                    </span>
                                                                                </div>
                                                                            )}

                                                                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition duration-300 flex items-center justify-center">
                                                                                <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                                                                    <div className="bg-white rounded-full p-2 shadow-lg">
                                                                                        <EyeIcon className="h-5 w-5 text-gray-600" />
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        </div>

                                                                        <p className="mt-2 text-center text-xs text-gray-500 font-semibold select-none">
                                                                            {t("guard_module.document")} {idx + 1}
                                                                        </p>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        {imagePreviewModal && (
                            <ImagePreviewModal
                                modalOpen={imagePreviewModal}
                                modelClose={handleImageModalClose}
                                imagePreview={imagePreviewLink}
                            />
                        )}
                        <GuardLeaveBalanceModal 
                            isOpen={leaveBalanceModalOpen}
                            onClose={() => setLeaveBalanceModalOpen(false)}
                            leaveBalances={guardLeavePolicyData?.leaveBalances || []}
                            t={t}
                            policyName={leavePolicyName}
                        />

                        <GuardScheduleHistoryModal
                            isOpen={scheduleHistoryOpen}
                            onClose={() => setScheduleHistoryOpen(false)}
                            guardId={guardId}
                            guardName={guardData?.name}
                            timezone={adminData?.attendanceTimezone}
                            t={t}
                        />
                    </CardContent>
                </Card>
            )}
        </>
    );
};

export default ViewGuard;
