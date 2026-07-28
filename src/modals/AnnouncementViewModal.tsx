"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserType } from "@/actions/clientCommon";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { IncidentReportViewAttachments } from "@/components/common/incident-report/incidentReportDocuments";
import { useParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "react-query";
import { roleTemplateList } from "@/actions/roleAction";

interface AnnouncementViewModalProps {
    open: boolean;
    close: () => void;
    announcement: any | null;
    t: (key: string) => string;
    showAllLanguages?: boolean;
}

const LANG_LABELS: Record<string, string> = {
    en: "English",
    hi: "Hindi",
    ar: "Arabic",
    ur: "Urdu",
};

const renderAllLanguagesText = (val: any): React.ReactNode => {
    if (!val) return "-";
    if (typeof val === "string") return val.trim() || "-";
    if (typeof val === "object") {
        const entries = Object.entries(val).filter(
            ([k, v]) => ["en", "hi", "ar", "ur"].includes(k) && typeof v === "string" && (v as string).trim() !== ""
        );
        if (entries.length === 0) return "-";
        if (entries.length === 1) return (entries[0][1] as string).trim();
        return (
            <div className="space-y-2">
                {entries.map(([langKey, text]) => (
                    <div key={langKey} className="flex flex-col gap-0.5">
                        <span className="text-xs font-semibold text-primary uppercase">
                            {LANG_LABELS[langKey] || langKey}:
                        </span>
                        <span>{text as string}</span>
                    </div>
                ))}
            </div>
        );
    }
    return "-";
};

const renderAllLanguagesHtml = (val: any): React.ReactNode => {
    if (!val) return "-";
    if (typeof val === "string") {
        return (
            <div
                className="prose prose-sm max-w-none dark:prose-invert
                    prose-p:my-1 prose-headings:my-1 prose-ul:my-1 prose-ol:my-1
                    [&_*]:text-foreground [&_p]:text-foreground [&_span]:text-foreground
                    [&_strong]:text-foreground [&_b]:text-foreground
                    [&_em]:text-foreground [&_i]:text-foreground
                    [&_u]:text-foreground [&_s]:text-foreground
                    [&_ul]:text-foreground [&_ol]:text-foreground [&_li]:text-foreground
                    [&_h1]:text-foreground [&_h2]:text-foreground [&_h3]:text-foreground
                    [&_blockquote]:text-foreground [&_a]:text-primary
                    text-sm leading-relaxed"
                dangerouslySetInnerHTML={{ __html: val }}
            />
        );
    }
    if (typeof val === "object") {
        const entries = Object.entries(val).filter(
            ([k, v]) => ["en", "hi", "ar", "ur"].includes(k) && typeof v === "string" && (v as string).trim() !== ""
        );
        if (entries.length === 0) return "-";
        return (
            <div className="space-y-3">
                {entries.map(([langKey, htmlContent]) => (
                    <div key={langKey} className="space-y-1 border-b border-border/40 last:border-0 pb-2 last:pb-0">
                        {entries.length > 1 && (
                            <span className="text-xs font-semibold text-primary uppercase block">
                                {LANG_LABELS[langKey] || langKey}:
                            </span>
                        )}
                        <div
                            className="prose prose-sm max-w-none dark:prose-invert
                                prose-p:my-1 prose-headings:my-1 prose-ul:my-1 prose-ol:my-1
                                [&_*]:text-foreground [&_p]:text-foreground [&_span]:text-foreground
                                [&_strong]:text-foreground [&_b]:text-foreground
                                [&_em]:text-foreground [&_i]:text-foreground
                                [&_u]:text-foreground [&_s]:text-foreground
                                [&_ul]:text-foreground [&_ol]:text-foreground [&_li]:text-foreground
                                [&_h1]:text-foreground [&_h2]:text-foreground [&_h3]:text-foreground
                                [&_blockquote]:text-foreground [&_a]:text-primary
                                text-sm leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: htmlContent as string }}
                        />
                    </div>
                ))}
            </div>
        );
    }
    return "-";
};

const getLocalizedText = (val: any, lng?: string): string => {
    if (!val) return "-";
    if (typeof val === "string") return val.trim() || "-";
    if (typeof val === "object") {
        const normalizedLng = lng && ["en", "hi", "ar", "ur"].includes(lng) ? lng : "en";
        return (
            val[normalizedLng]?.trim() ||
            val.en?.trim() ||
            val.hi?.trim() ||
            val.ar?.trim() ||
            val.ur?.trim() ||
            "-"
        );
    }
    return "-";
};

const DetailField = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <div>
        <p className="text-sm font-bold text-foreground mb-0.5">{label}</p>
        <div className="text-sm text-muted-foreground">{value}</div>
    </div>
);

export const AnnouncementViewModal = ({
    open,
    close,
    announcement,
    t,
    showAllLanguages = false,
}: AnnouncementViewModalProps) => {
    const params = useParams() as { lng?: string };
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone || "";
    const activeLng = params?.lng && ["en", "hi", "ar", "ur"].includes(params.lng) ? params.lng : "en";

    const { data: rolesResponse } = useQuery(
        ["role-templates"],
        async () => {
            const response = await roleTemplateList();
            if (response?.status === 2) return [];
            return response?.data || [];
        },
        { enabled: open, refetchOnWindowFocus: false }
    );
    const roles = rolesResponse || [];

    if (!open || !announcement) return null;

    const sourceMap: Record<number | string, string> = {
        [UserType.COMPANY]: t("announcement.target_company") || "Company",
        [UserType.SITES]: t("announcement.target_site") || "Site",
        [UserType.GUARD]: t("announcement.target_guard") || "Guard",
        company: t("announcement.target_company") || "Company",
        site: t("announcement.target_site") || "Site",
        guard: t("announcement.target_guard") || "Guard",
    };

    const resolvedSource = sourceMap[announcement.targetType] || "-";

    const resolvedRole = (() => {
        if (announcement.isAll == 1) return t("announcement.all") || "All";
        if (announcement.roleCodes && announcement.roleCodes.length > 0) {
            const names = announcement.roleCodes.map((code: string) => {
                const role = roles.find((r: any) => r.roleCode === code);
                return role?.roleCodesWithDefaultName || role?.defaultName || code.toUpperCase();
            });
            return names.join(", ");
        }
        if (announcement.roleCode) {
            const role = roles.find((r: any) => r.roleCode === announcement.roleCode);
            return role?.roleCodesWithDefaultName || role?.defaultName || announcement.roleCode.toUpperCase();
        }
        return "-";
    })();
    const isActive = announcement.status === 1;

    const createdAt = announcement.createdAt || announcement.date || announcement.updatedAt || "";

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-lg">
                <DialogHeader className="px-5 pt-5 pb-4 border-b border-border flex-shrink-0">
                    <DialogTitle className="text-base font-semibold">
                        {t("announcement.announcement_details") || "Announcement Details"}
                    </DialogTitle>
                </DialogHeader>

                <div className="overflow-y-auto flex-1 px-5 pb-5 pt-4 custom-scrollbar">
                    <div className="space-y-5">

                        {/* Title */}
                        <DetailField
                            label={t("announcement.title") || "Title"}
                            value={
                                showAllLanguages
                                    ? renderAllLanguagesText(announcement.title)
                                    : getLocalizedText(announcement.title, activeLng)
                            }
                        />

                        {/* Description */}
                        <div className="space-y-1">
                            <p className="text-sm font-bold text-foreground mb-0.5">{t("announcement.description") || "Description"}</p>
                            {showAllLanguages ? (
                                renderAllLanguagesHtml(announcement.description)
                            ) : (
                                <div
                                    className="prose prose-sm max-w-none dark:prose-invert
                                        prose-p:my-1 prose-headings:my-1 prose-ul:my-1 prose-ol:my-1
                                        [&_*]:text-foreground [&_p]:text-foreground [&_span]:text-foreground
                                        [&_strong]:text-foreground [&_b]:text-foreground
                                        [&_em]:text-foreground [&_i]:text-foreground
                                        [&_u]:text-foreground [&_s]:text-foreground
                                        [&_ul]:text-foreground [&_ol]:text-foreground [&_li]:text-foreground
                                        [&_h1]:text-foreground [&_h2]:text-foreground [&_h3]:text-foreground
                                        [&_blockquote]:text-foreground [&_a]:text-primary
                                        text-sm leading-relaxed"
                                    dangerouslySetInnerHTML={{ __html: getLocalizedText(announcement.description, activeLng) }}
                                />
                            )}
                        </div>

                        <DetailField
                            label={t("announcement.role") || "Role"}
                            value={getLocalizedText(announcement.roleCodes?.join(", ") || "-")}
                        />
                        <DetailField
                            label={t("announcement.status") || "Status"}
                            value={
                                isActive ? (
                                    <Badge variant="lightSuccess">
                                        {t("common.actived")}
                                    </Badge>
                                ) : (
                                    <Badge variant="lightDanger">
                                        {t("common.inactived")}
                                    </Badge>
                                )
                            }
                        />

                        {/* Date Created */}
                        <DetailField
                            label={t("common.created_at") || "Date Created"}
                            value={
                                createdAt
                                    ? formatDateInTimezone(createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                                    : "-"
                            }
                        />

                        {/* Attachments */}
                        {announcement.document && announcement.document.length > 0 && (
                            <div className="space-y-2">
                                <p className="text-sm font-bold text-foreground">
                                    {t("incident_report.documents_attachments") || "Documents/Attachments"}
                                </p>
                                <IncidentReportViewAttachments documents={announcement.document} t={t} inline />
                            </div>
                        )}

                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};
