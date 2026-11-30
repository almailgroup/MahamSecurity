"use client";

import { FC, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { languages } from "@/i18n/settings";
import { cn } from "@/lib/utils";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { IncidentReportViewAttachments } from "@/components/common/incident-report/incidentReportDocuments";

export type SendNotificationViewData = {
  _id?: string;
  contents?: Record<string, { title?: string; description?: string }> | Map<string, any>;
  title?: string;
  description?: string;
  message?: string;
  targetType?: "company" | "site" | string;
  selectedTargets?: { id?: string; name?: string }[];
  recipientCount?: number;
  recipients?: { _id?: string; name?: string; email?: string }[];
  createdAt?: string;
};

interface Props {
  open: boolean;
  close: () => void;
  data: SendNotificationViewData | null;
  t: (key: string, options?: Record<string, unknown>) => string;
  timezone?: string;
}

const normalizeContents = (
  contents: SendNotificationViewData["contents"]
): Record<string, { title?: string; description?: string }> => {
  if (!contents) return {};
  if (contents instanceof Map) return Object.fromEntries(contents.entries());
  if (typeof contents === "object") return contents as Record<string, { title?: string; description?: string }>;
  return {};
};

const imageDocumentsFromHtml = (html: string) => {
  const urls = new Set<string>();
  const srcPattern = /<img[^>]+src=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = srcPattern.exec(html))) {
    if (match[1]) urls.add(match[1]);
  }
  const plain = html.replace(/<[^>]+>/g, " ");
  for (const url of plain.match(/https?:\/\/[^\s"'<>]+?\.(?:png|jpe?g|gif|webp)/gi) || []) {
    urls.add(url);
  }
  return Array.from(urls).map((url) => ({
    fileUrl: url,
    name: decodeURIComponent(url.split("/").pop()?.split("?")[0] || "image"),
    fileType: "image/webp",
  }));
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

const SendNotificationViewModal: FC<Props> = ({ open, close, data, t, timezone }) => {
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
            ? t("announcement.target_company") || t("send_notification.company")
            : "-";

  const selectedLabel =
    data.targetType === "site_management"
      ? t("announcement.target_site_management") || "Site Management"
      : data.targetType === "site_supervisor" || data.targetType === "site"
        ? t("announcement.target_site_supervisor") || "Site Supervisor"
        : data.targetType === "guard"
          ? t("announcement.target_guard") || "Employee"
          : t("send_notification.roles");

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

  const activeTitle = contents?.[activeLang]?.title || "-";
  const englishMessage = activeLang === "en" ? data.message || "-" : "-";
  const activeDescription = contents?.[activeLang]?.description || englishMessage;
  const imageDocuments = imageDocumentsFromHtml(activeDescription === "-" ? "" : activeDescription);

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("send_notification.view_notification")}</DialogTitle>
        </DialogHeader>

        <div className="dialog-body">
          <div className="max-h-[min(70vh,40rem)] space-y-5 overflow-y-auto px-6 py-5">
            <div className="space-y-3">
            <ViewRow label={t("announcement.source") || t("send_notification.send_to")}>{targetLabel}</ViewRow>

            <ViewRow label={selectedLabel}>{selectedNames || "-"}</ViewRow>

            <ViewRow label={t("send_notification.recipients")}>
              {recipientNames.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-sm font-medium">
                    {data.recipientCount
                      ? `${data.recipientCount} ${t("send_notification.recipients_count_label")}`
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
                `${data.recipientCount} ${t("send_notification.recipients_count_label")}`
              ) : (
                "-"
              )}
            </ViewRow>

            <ViewRow label={t("send_notification.sent_at")}>
              {data.createdAt
                ? formatDateInTimezone(data.createdAt, timezone, "DD MMM YYYY, hh:mm A")
                : "-"}
            </ViewRow>

            </div>

            <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
              <div className="text-sm font-medium text-foreground">
                {t("send_notification.content_by_language")}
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
                  {t("send_notification.title")}
                </div>
                <div className="text-sm font-medium text-foreground break-words">{activeTitle}</div>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t("send_notification.description")}
                </div>
                <div className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-background px-3 py-2.5 text-sm font-normal leading-6 break-words custom-scrollbar">
                  {activeDescription}
                </div>
              </div>

              {imageDocuments.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-bold text-foreground">
                    {t("incident_report.documents_attachments") || t("send_notification.attachments")}
                  </p>
                  <IncidentReportViewAttachments documents={imageDocuments} t={t} inline />
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SendNotificationViewModal;
