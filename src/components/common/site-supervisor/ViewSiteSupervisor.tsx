"use client";

import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import {
    ArrowLeft,
    Mail,
    Phone,
    MapPin,
    Building2,
    User,
    Calendar,
    Globe,
    CreditCard,
    FileText,
    Hash,
    CalendarOff,
    BookOpen,
    Eye,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { handleApiError } from "@/lib/validation";
import { getOneSiteSupervisor } from "@/actions/siteSupervisorAction";
import { getGuardLeaveBalances } from "@/actions/guardLeavePolicyAction";
import { GuardLeaveBalanceModal } from "@/modals/GuardLeaveBalanceModal";
import Loading from "../loader";
import Error404Container from "@/components/Other/Error/Error404";
import moment from "moment";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { WEEK_OFF_DAYS } from "@/lib/weekOffDays";
import IconPdf from "@/components/icons/IconPdf";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const formatDate = (value?: string | null) => (value ? moment(value).format("DD/MM/YYYY") : undefined);

const FormField = ({
    icon: Icon,
    label,
    value,
    className = "",
    truncate = false,
    actionButton,
}: {
    icon?: React.ComponentType<{ className?: string }>;
    label: string;
    value: React.ReactNode;
    className?: string;
    truncate?: boolean;
    actionButton?: React.ReactNode;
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
        {actionButton ? <div className="mt-3">{actionButton}</div> : null}
    </div>
);

const Section = ({
    icon: Icon,
    title,
    children,
}: {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    children: React.ReactNode;
}) => (
    <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
        <div className="bg-muted/30 border-b border-border px-6 py-4">
            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                <Icon className="w-5 h-5" />
                {title}
            </h2>
        </div>
        <div className="p-6">{children}</div>
    </div>
);

const ViewSiteSupervisor = ({ t }: { t: (key: string) => string }) => {
    const { navigateTo } = useAppNavigation();
    const router = useRouter();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const siteSupervisorId = searchParams.get("id");
    const [showError404, setShowError404] = useState(false);
    const [leaveBalanceModalOpen, setLeaveBalanceModalOpen] = useState(false);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState("");

    useEffect(() => {
        if (!siteSupervisorId) {
            router.push("/site-supervisor/list");
        }
    }, [siteSupervisorId, router]);

    const { data, isFetching } = useQuery(
        useMemo(() => ["get-site-supervisor-details", siteSupervisorId], [siteSupervisorId]),
        async () => {
            const response = await getOneSiteSupervisor(siteSupervisorId as string);
            if (response?.status == 2) {
                handleApiError(response);
            }
            if (response?.errorCode == 400 || response?.errorCode == 404) {
                setShowError404(true);
            }
            return response?.data;
        },
        {
            enabled: !!siteSupervisorId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const { data: leavePolicyBalanceData } = useQuery(
        useMemo(() => ["site-supervisor-leave-balances", siteSupervisorId], [siteSupervisorId]),
        async () => {
            const response = await getGuardLeaveBalances(siteSupervisorId as string);
            if (response?.status === 2) {
                return null;
            }
            return response?.data ?? null;
        },
        {
            enabled: !!siteSupervisorId,
            refetchOnWindowFocus: false,
        }
    );

    if (showError404 || (!siteSupervisorId && !isFetching)) {
        return <Error404Container />;
    }

    if (isFetching) {
        return <Loading />;
    }

    const supervisor = data?.supervisor ?? {};
    const address = data?.address ?? {};
    const presentAddress = supervisor.presentAddress ?? {};
    const permanentLocation = data?.permanentAddressLocation ?? {};
    const presentLocation = data?.presentAddressLocation ?? {};
    const isActive = data?.isActive === 1;
    const sites: { _id: string; name: string; isActive?: number }[] = data?.sites ?? [];
    const documents: {
        _id: string;
        name?: string;
        fileUrl: string;
        fileType?: string;
        thumbnail?: string | null;
    }[] = data?.documents ?? [];
    const weekOffLabels = WEEK_OFF_DAYS.filter((day) => (supervisor.weekOffDays ?? []).includes(day.value))
        .map((day) => t(day.labelKey))
        .join(", ");
    const genderLabel = supervisor.gender ? t(`guard_module.${supervisor.gender}`) : undefined;
    const leavePolicyName =
        leavePolicyBalanceData?.assignment?.policyName?.trim() ||
        data?.leavePolicy?.policyName ||
        undefined;

    return (
        <Card className="mb-6">
            <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                <div className="flex justify-end items-center gap-2">
                    <Button className={"ps-2"} size={"sm"} onClick={() => navigateTo("site-supervisor/list")}>
                        <ArrowLeft className="me-1" /> {t("general_module.back")}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="dialog-body">
                    <div className="space-y-4 px-6 py-4">
                        <div className="min-h-screen bg-background p-6 rounded-xl">
                            <div className="max-w-6xl mx-auto">
                                <div className="text-center mb-8">
                                    <div
                                        className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-4 overflow-hidden cursor-pointer"
                                        onClick={() => {
                                            if (data?.profileImage && BASE_URL) {
                                                setImagePreviewLink(`${BASE_URL}/${data.profileImage}`);
                                                setImagePreviewModal(true);
                                            }
                                        }}
                                    >
                                        {data?.profileImage ? (
                                            <img
                                                src={
                                                    s3PublicUrl(buildS3ThumbnailKey(data.profileImage)) ||
                                                    `${BASE_URL}/${data.profileImage}`
                                                }
                                                alt="Site Supervisor Profile"
                                                className="w-full h-full object-cover"
                                                onError={(e) => {
                                                    const el = e.target as HTMLImageElement;
                                                    const original = `${BASE_URL}/${data.profileImage}`;
                                                    if (el.src !== original) el.src = original;
                                                }}
                                            />
                                        ) : (
                                            <User className="w-8 h-8 text-white" />
                                        )}
                                    </div>
                                    <div className="w-full max-w-2xl mx-auto px-4 mb-2">
                                        <TableTruncatedCell
                                            value={data?.name || t("site.site_supervisor_details")}
                                            className="text-3xl font-bold text-center"
                                        />
                                    </div>
                                    <div className="flex justify-center items-center gap-4 mt-2">
                                        {isActive ? (
                                            <div className="flex items-center gap-2 px-3 py-1 bg-green-100 dark:bg-green-900/30 rounded-full">
                                                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                                                <span className="text-sm font-medium text-green-700 dark:text-green-400">
                                                    {t("site.active")}
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-2 px-3 py-1 bg-red-100 dark:bg-red-900/30 rounded-full">
                                                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                                <span className="text-sm font-medium text-red-700 dark:text-red-400">
                                                    {t("site.inactive")}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="grid gap-6">
                                    <Section icon={User} title={t("site.basic_information")}>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                            <FormField icon={User} label={t("guard_module.name")} value={data?.name} truncate />
                                            <FormField icon={Hash} label={t("site.site_supervisor_id")} value={supervisor.supervisorNumber} />
                                            <FormField icon={Mail} label={t("site.email")} value={data?.email} truncate />
                                            <FormField icon={Phone} label={t("site.mobile")} value={data?.mobile} />
                                            <FormField icon={User} label={t("guard_module.gender")} value={genderLabel} />
                                            <FormField icon={Calendar} label={t("guard_module.date_of_birth")} value={formatDate(supervisor.dateOfBirth)} />
                                            <FormField icon={User} label={t("guard_module.height")} value={supervisor.height} />
                                            <FormField icon={User} label={t("guard_module.weight")} value={supervisor.weight} />
                                            <FormField icon={Calendar} label={t("guard_module.join_date")} value={formatDate(supervisor.joinDate)} />
                                            <FormField icon={Globe} label={t("guard_module.nationality")} value={data?.nationalityDisplay} />
                                            <FormField
                                                icon={CalendarOff}
                                                label={t("guard_module.leave_policy")}
                                                value={leavePolicyName}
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
                                            <FormField icon={Calendar} label={t("common.created")} value={formatDate(data?.createdAt)} />
                                            <FormField
                                                icon={CalendarOff}
                                                label={t("guard_module.weekoff_dates")}
                                                value={weekOffLabels}
                                                className="md:col-span-2 lg:col-span-4"
                                            />
                                        </div>
                                    </Section>

                                    <Section icon={Building2} title={t("site.assigned_sites")}>
                                        {sites.length > 0 ? (
                                            <div className="flex flex-wrap gap-2">
                                                {sites.map((site) => (
                                                    <span
                                                        key={site._id}
                                                        className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-muted/40 text-sm font-medium"
                                                    >
                                                        <Building2 className="w-4 h-4 text-blue-600" />
                                                        {site.name}
                                                        {site.isActive !== 1 && (
                                                            <span className="text-xs text-red-600">({t("site.inactive")})</span>
                                                        )}
                                                    </span>
                                                ))}
                                            </div>
                                        ) : (
                                            <span className="text-gray-400 italic">Not specified</span>
                                        )}
                                    </Section>

                                    <Section icon={CreditCard} title={t("guard_module.guard_personal__info")}>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                            <FormField icon={CreditCard} label={t("guard_module.civil_id")} value={supervisor.civilId} />
                                            <FormField icon={Calendar} label={t("guard_module.civil_id_expiry")} value={formatDate(supervisor.civilIdExpiryDate)} />
                                            <FormField icon={CreditCard} label={t("guard_module.passport_number")} value={supervisor.passportNumber} />
                                            <FormField icon={Calendar} label={t("guard_module.passport_expiry")} value={formatDate(supervisor.passportExpiryDate)} />
                                            <FormField icon={CreditCard} label={t("guard_module.driving_licence")} value={supervisor.drivingLicence} />
                                            <FormField
                                                icon={Calendar}
                                                label={t("guard_module.driving_licence_expiry")}
                                                value={formatDate(supervisor.drivingLicenceExpiryDate)}
                                            />
                                            <FormField icon={BookOpen} label={t("guard_module.qualification")} value={supervisor.qualification} />
                                            <FormField
                                                icon={BookOpen}
                                                label={t("guard_module.experience")}
                                                value={supervisor.experience != null ? String(supervisor.experience) : undefined}
                                            />
                                        </div>
                                    </Section>

                                    <Section icon={MapPin} title={t("site.location_information")}>
                                        <div className="grid gap-6">
                                            <FormField icon={MapPin} label={t("guard_module.permanent_address")} value={address?.fullAddress} />
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                <FormField icon={Globe} label={t("site.country")} value={permanentLocation.country || address?.country} />
                                                <FormField icon={MapPin} label={t("site.state")} value={permanentLocation.state || address?.state} />
                                                <FormField icon={MapPin} label={t("site.city")} value={permanentLocation.city || address?.city} />
                                            </div>
                                            <FormField icon={MapPin} label={t("guard_module.present_address")} value={presentAddress?.fullAddress} />
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                <FormField icon={Globe} label={t("site.country")} value={presentLocation.country || presentAddress?.country} />
                                                <FormField icon={MapPin} label={t("site.state")} value={presentLocation.state || presentAddress?.state} />
                                                <FormField icon={MapPin} label={t("site.city")} value={presentLocation.city || presentAddress?.city} />
                                            </div>
                                        </div>
                                    </Section>

                                    <Section icon={FileText} title={t("guard_module.notes")}>
                                        <div className="font-medium leading-relaxed whitespace-pre-wrap">
                                            {supervisor.notes || <span className="text-gray-400 italic">{t("guard_module.no_addtional_notes")}</span>}
                                        </div>
                                    </Section>

                                    <Section icon={FileText} title={t("site.site_supervisor_document")}>
                                        {documents.length > 0 ? (
                                            <div className="flex flex-wrap gap-3">
                                                {documents.map((doc) => {
                                                    const originalUrl = `${BASE_URL}/${doc.fileUrl}`;
                                                    const isPdf =
                                                        doc.fileType === "application/pdf" ||
                                                        /\.pdf$/i.test(doc.fileUrl || "") ||
                                                        /\.pdf$/i.test(doc.name || "");
                                                    const isImage =
                                                        !isPdf &&
                                                        (/^image\//i.test(doc.fileType || "") ||
                                                            /\.(jpe?g|png|gif|bmp|webp)$/i.test(
                                                                doc.fileUrl || ""
                                                            ));
                                                    // Grid shows thumbnail; click opens original
                                                    const thumbUrl =
                                                        (doc.thumbnail
                                                            ? `${BASE_URL}/${doc.thumbnail}`
                                                            : null) ||
                                                        (isImage
                                                            ? s3PublicUrl(buildS3ThumbnailKey(doc.fileUrl))
                                                            : null) ||
                                                        originalUrl;

                                                    if (isPdf) {
                                                        return (
                                                            <a
                                                                key={doc._id}
                                                                href={originalUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="relative w-24 h-24 border border-input rounded-xl overflow-hidden flex items-center justify-center hover:border-primary transition-colors"
                                                                title={doc.name}
                                                            >
                                                                <IconPdf />
                                                            </a>
                                                        );
                                                    }

                                                    if (!isImage) {
                                                        return (
                                                            <a
                                                                key={doc._id}
                                                                href={originalUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="relative w-24 h-24 border border-input rounded-xl overflow-hidden flex items-center justify-center text-xs text-muted-foreground hover:border-primary transition-colors"
                                                                title={doc.name}
                                                            >
                                                                {doc.name || "File"}
                                                            </a>
                                                        );
                                                    }

                                                    return (
                                                        <button
                                                            type="button"
                                                            key={doc._id}
                                                            title={doc.name || t("common.preview") || "Preview"}
                                                            className="group relative w-24 h-24 border border-input rounded-xl overflow-hidden flex items-center justify-center hover:border-primary transition-colors"
                                                            onClick={() => {
                                                                setImagePreviewLink(originalUrl);
                                                                setImagePreviewModal(true);
                                                            }}
                                                        >
                                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                                            <img
                                                                src={thumbUrl}
                                                                alt={doc.name || "document"}
                                                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                                data-fallback={originalUrl}
                                                                onError={(e) => {
                                                                    const fallback =
                                                                        e.currentTarget.dataset.fallback;
                                                                    if (
                                                                        fallback &&
                                                                        e.currentTarget.src !== fallback
                                                                    ) {
                                                                        e.currentTarget.src = fallback;
                                                                    }
                                                                }}
                                                            />
                                                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition duration-300 group-hover:bg-black/20">
                                                                <div className="rounded-full bg-white p-1.5 opacity-0 shadow-lg transition-opacity duration-300 group-hover:opacity-100">
                                                                    <Eye className="h-4 w-4 text-gray-700" />
                                                                </div>
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <span className="text-gray-400 italic">Not specified</span>
                                        )}
                                    </Section>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <GuardLeaveBalanceModal
                    isOpen={leaveBalanceModalOpen}
                    onClose={() => setLeaveBalanceModalOpen(false)}
                    leaveBalances={leavePolicyBalanceData?.leaveBalances || []}
                    t={t}
                    policyName={leavePolicyName}
                />
            </CardContent>
            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={() => {
                        setImagePreviewLink("");
                        setImagePreviewModal(false);
                    }}
                    imagePreview={imagePreviewLink}
                />
            )}
        </Card>
    );
};

export default ViewSiteSupervisor;
