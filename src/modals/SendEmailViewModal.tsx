"use client";

import { FC, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { languages } from "@/i18n/settings";
import { cn } from "@/lib/utils";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { IncidentReportViewAttachments } from "@/components/common/incident-report/incidentReportDocuments";

export type SendEmailViewData = {
  _id?: string;
  contents?: Record<string, { subject?: string; description?: string }> | Map<string, any>;
  subject?: string;
  description?: string;
  message?: string;
  attachments?: {
    path?: string;
    fileName?: string;
    mimeType?: string;
    size?: number;
    thumbnail?: string | null;
  }[];
  targetType?: "company" | "site" | "guard" | string;
  targetOwner?: boolean;
  selectedTargets?: { id?: string; name?: string }[];
  recipientCount?: number;
  recipients?: { _id?: string; name?: string; email?: string }[];
  sentCount?: number;
  skippedCount?: number;
  failedCount?: number;
  createdAt?: string;
};

interface Props {
  open: boolean;
  close: () => void;
  data: SendEmailViewData | null;
  t: (key: string, options?: Record<string, unknown>) => string;
  timezone?: string;
}

const normalizeContents = (
  contents: SendEmailViewData["contents"]
): Record<string, { subject?: string; description?: string }> => {
  if (!contents) return {};
  if (contents instanceof Map) return Object.fromEntries(contents.entries());
  if (typeof contents === "object")
    return contents as Record<string, { subject?: string; description?: string }>;
  return {};
};

const ViewRow = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="grid grid-cols-1 gap-1 sm:grid-cols-[10.5rem_minmax(0,1fr)] sm:gap-x-4 sm:items-start">
    <div className="text-sm text-muted-foreground">{label}</div>
    <div className="min-w-0 text-sm font-medium text-foreground break-words">{children}</div>
  </div>
);

const SendEmailViewModal: FC<Props> = ({ open, close, data, t, timezone }) => {
  const [activeLang, setActiveLang] = useState("en");
  useHeadlessDialogEscapeClose(open && !!data, close);

  const contents = useMemo(() => normalizeContents(data?.contents), [data?.contents]);

  if (!data) return null;

  const targetLabel =
    data.targetType === "site_management"
      ? t("announcement.target_site_management") || "Site Management"
      : data.targetType === "site_supervisor" || data.targetType === "site"
        ? t("announcement.target_site_supervisor") ||
          t("announcement.target_site") ||
          "Site Supervisor"
        : data.targetType === "guard"
          ? t("announcement.target_guard") || "Employee"
          : data.targetType === "company"
            ? t("announcement.target_company") || t("send_email.company")
            : "-";

  const selectedLabel =
    data.targetType === "site_management"
      ? t("announcement.target_site_management") || "Site Management"
      : data.targetType === "site_supervisor" || data.targetType === "site"
        ? t("announcement.target_site_supervisor") || "Site Supervisor"
        : data.targetType === "guard"
          ? t("announcement.target_guard") || "Employee"
          : t("announcement.select_company_roles") || t("send_email.roles");

  const selectedNames = (data.selectedTargets || [])
    .map((item) => {
      if (item?.id === "__company_owner__") {
        return t("announcement.send_to_company_owner") || item?.name;
      }
      if (item?.id === "__all_guards__") {
        return t("announcement.target_guard") || item?.name || "Employee";
      }
      if (item?.id === "__all_sites__") {
        if (data.targetType === "site_management") {
          return t("announcement.target_site_management") || item?.name || "Site Management";
        }
        return (
          t("announcement.target_site_supervisor") ||
          t("announcement.target_site") ||
          item?.name ||
          "Site Supervisor"
        );
      }
      return item?.name;
    })
    .filter(Boolean)
    .join(", ");

  const recipientNames = (data.recipients || [])
    .map((r) => String(r?.name || r?.email || "").trim())
    .filter(Boolean);

  const attachments = (data.attachments || []).filter((a) => a?.path || a?.fileName);

  const activeSubject = contents?.[activeLang]?.subject || (activeLang === "en" ? data.subject || "-" : "-");
  const activeDescriptionHtml =
    contents?.[activeLang]?.description ||
    (activeLang === "en" ? data.message || data.description || "" : "");
  const sanitizedDescription = DOMPurify.sanitize(activeDescriptionHtml || "");

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("send_email.view_email")}</DialogTitle>
        </DialogHeader>

        <div className="dialog-body">
          <div className="max-h-[min(70vh,40rem)] space-y-5 overflow-y-auto px-6 py-5">
            <div className="space-y-3">
            <ViewRow label={t("announcement.source") || t("send_email.send_to")}>
              {targetLabel}
            </ViewRow>

            <ViewRow label={selectedLabel}>{selectedNames || "-"}</ViewRow>

            <ViewRow label={t("send_email.recipients")}>
              {recipientNames.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-sm font-medium">
                    {data.recipientCount
                      ? `${data.recipientCount} ${t("send_email.recipients_count_label")}`
                      : recipientNames.length}
                  </div>
                  <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto custom-scrollbar">
                    {recipientNames.map((name) => (
                      <span
                        key={name}
                        className="rounded-md border border-border bg-muted/40 px-2 py-1 text-xs font-normal leading-4"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              ) : data.recipientCount ? (
                `${data.recipientCount} ${t("send_email.recipients_count_label")}`
              ) : (
                "-"
              )}
            </ViewRow>

            {attachments.length > 0 ? (
              <div className="space-y-2">
                <p className="text-sm font-bold text-foreground">
                  {t("incident_report.documents_attachments") || t("send_email.attachments")}
                </p>
                <IncidentReportViewAttachments
                  documents={attachments.map((att) => ({
                    fileUrl: att.path,
                    path: att.path,
                    name: att.fileName || att.path,
                    fileType: att.mimeType,
                    thumbnail: att.thumbnail || "",
                  }))}
                  t={t}
                  inline
                />
              </div>
            ) : (
              <ViewRow label={t("send_email.attachments")}>-</ViewRow>
            )}

            <ViewRow label={t("send_email.sent_at")}>
              {data.createdAt
                ? formatDateInTimezone(data.createdAt, timezone, "DD MMM YYYY, hh:mm A")
                : "-"}
            </ViewRow>

            </div>

            <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
              <div className="text-sm font-medium text-foreground">
                {t("send_email.content_by_language")}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {languages.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setActiveLang(lang)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide transition-colors",
                      activeLang === lang
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {lang}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t("send_email.subject")}
                </div>
                <div className="text-sm font-medium text-foreground break-words">{activeSubject}</div>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t("send_email.description")}
                </div>
                {sanitizedDescription ? (
                  <div
                    className="max-h-48 overflow-y-auto rounded-lg border border-border bg-background px-3 py-2.5 text-sm font-normal leading-6 break-words custom-scrollbar [&_p]:my-1"
                    dangerouslySetInnerHTML={{ __html: sanitizedDescription }}
                  />
                ) : (
                  <div className="text-sm text-muted-foreground">-</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SendEmailViewModal;
