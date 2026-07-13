"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserType } from "@/actions/clientCommon";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { IncidentReportViewAttachments } from "@/components/common/incident-report/incidentReportDocuments";
import { useParams } from "next/navigation";

interface NewsViewModalProps {
    open: boolean;
    close: () => void;
    news: any | null;
    t: (key: string) => string;
}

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
        <p className="text-sm text-muted-foreground">{value}</p>
    </div>
);

export const NewsViewModal = ({
    open,
    close,
    news,
    t,
}: NewsViewModalProps) => {
    const params = useParams() as { lng?: string };
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone || "";
    const activeLng = params?.lng && ["en", "hi", "ar", "ur"].includes(params.lng) ? params.lng : "en";

    if (!open || !news) return null;

    const sourceMap: Record<number | string, string> = {
        [UserType.COMPANY]: t("news.target_company") || "Company",
        [UserType.SITES]: t("news.target_site") || "Site",
        [UserType.GUARD]: t("news.target_guard") || "Guard",
        company: t("news.target_company") || "Company",
        site: t("news.target_site") || "Site",
        guard: t("news.target_guard") || "Guard",
    };

    const resolvedSource = sourceMap[news.targetType] || "-";

    const resolvedRole = (() => {
        if (news.isAll == 1) return t("news.all") || "All";
        if (news.roleCodes && news.roleCodes.length > 0) return news.roleCodes.join(", ");
        if (news.roleCode) return news.roleCode;
        return "-";
    })();

    const createdAt = news.createdAt || news.date || news.updatedAt || "";

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-lg">
                <DialogHeader className="px-5 pt-5 pb-4 border-b border-border flex-shrink-0">
                    <DialogTitle className="text-base font-semibold">
                        {t("news.news_details") || "News Details"}
                    </DialogTitle>
                </DialogHeader>

                <div className="overflow-y-auto flex-1 px-5 pb-5 pt-4 custom-scrollbar">
                    <div className="space-y-5">

                        {/* Source */}
                        <DetailField
                            label={t("news.source") || "Source"}
                            value={resolvedSource}
                        />

                        {/* Role */}
                        {(news.targetType === "company" || news.targetType === UserType.COMPANY) && (
                            <DetailField
                                label={t("news.role") || "Role"}
                                value={resolvedRole}
                            />
                        )}

                        {/* Title */}
                        <DetailField
                            label={t("news.title") || "Title"}
                            value={getLocalizedText(news.title, activeLng)}
                        />

                        {/* Description */}
                        <div className="space-y-1">
                            <p className="text-sm font-bold text-foreground mb-0.5">{t("news.description") || "Description"}</p>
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
                                dangerouslySetInnerHTML={{ __html: getLocalizedText(news.description, activeLng) }}
                            />
                        </div>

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
                        {news.documents && news.documents.length > 0 && (
                            <div className="space-y-2">
                                <p className="text-sm font-bold text-foreground">
                                    {t("incident_report.documents_attachments") || "Documents/Attachments"}
                                </p>
                                <IncidentReportViewAttachments documents={news.documents} t={t} inline />
                            </div>
                        )}

                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};
