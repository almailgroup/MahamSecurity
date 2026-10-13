"use client";

import { FC, useMemo, useState } from "react";
import moment from "moment";
import DOMPurify from "dompurify";
import { ExternalLink, FileText } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { languages } from "@/i18n/settings";
import { cn } from "@/lib/utils";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";

const IMAGE_BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

export type SendEmailViewData = {
  _id?: string;
  contents?: Record<string, { subject?: string; description?: string }> | Map<string, any>;
  subject?: string;
  description?: string;
  message?: string;
  attachments?: { path?: string; fileName?: string; mimeType?: string; size?: number }[];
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

const resolveAttachmentUrl = (path?: string) => {
  const raw = String(path || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (!IMAGE_BASE_URL) return raw;
  return `${IMAGE_BASE_URL.replace(/\/$/, "")}/${raw.replace(/^\//, "")}`;
};

const ViewRow = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex min-w-0 gap-2">
    <div className="text-sm font-medium w-1/2 shrink-0 pe-2 text-muted">{label}</div>
    <div className="w-1/2 min-w-0 text-sm text-foreground break-words">{children}</div>
  </div>
);

const SendEmailViewModal: FC<Props> = ({ open, close, data, t }) => {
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("send_email.view_email")}</DialogTitle>
        </DialogHeader>

        <div className="dialog-body">
          <div className="space-y-4 px-6 py-4 min-w-0 overflow-hidden">
            <ViewRow label={t("announcement.source") || t("send_email.send_to")}>
              {targetLabel}
            </ViewRow>

            <ViewRow label={selectedLabel}>
              <TableTruncatedCell value={selectedNames || undefined} fallback="-" />
            </ViewRow>

            <ViewRow label={t("send_email.recipients")}>
              <div className="space-y-1.5 min-w-0">
                <div>
                  {data.recipientCount
                    ? `${data.recipientCount} ${t("send_email.recipients_count_label")}`
                    : "-"}
                </div>
                {recipientNames.length > 0 ? (
                  <div className="max-h-28 overflow-y-auto rounded-md border border-border px-2 py-1.5 text-xs leading-5 custom-scrollbar">
                    {recipientNames.join(", ")}
                  </div>
                ) : null}
              </div>
            </ViewRow>

            <ViewRow label={t("send_email.attachments")}>
              {attachments.length > 0 ? (
                <ul className="space-y-1.5">
                  {attachments.map((att, idx) => {
                    const url = resolveAttachmentUrl(att.path);
                    const label = att.fileName || att.path || `Attachment ${idx + 1}`;
                    if (!url) {
                      return (
                        <li key={`${label}-${idx}`} className="text-sm break-all">
                          {label}
                        </li>
                      );
                    }
                    return (
                      <li key={`${label}-${idx}`}>
                        <button
                          type="button"
                          onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
                          className="inline-flex max-w-full items-center gap-1.5 text-sm text-foreground hover:underline text-start"
                          title={t("send_email.view_attachment") || "View attachment"}
                        >
                          <FileText className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{label}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                "-"
              )}
            </ViewRow>

            <ViewRow label={t("send_email.sent_at")}>
              {data.createdAt ? moment(data.createdAt).format("DD MMM YYYY, hh:mm A") : "-"}
            </ViewRow>

            <div className="space-y-3 pt-2 border-t border-border">
              <div className="text-sm font-medium text-muted">
                {t("send_email.content_by_language")}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {languages.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setActiveLang(lang)}
                    className={cn(
                      "text-xs uppercase tracking-wide px-2.5 py-1 rounded-md transition-colors",
                      activeLang === lang
                        ? "bg-muted text-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    )}
                  >
                    {lang}
                  </button>
                ))}
              </div>

              <ViewRow label={t("send_email.subject")}>{activeSubject}</ViewRow>

              <ViewRow label={t("send_email.description")}>
                {sanitizedDescription ? (
                  <div
                    className="prose prose-sm dark:prose-invert max-w-none break-words"
                    dangerouslySetInnerHTML={{ __html: sanitizedDescription }}
                  />
                ) : (
                  "-"
                )}
              </ViewRow>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SendEmailViewModal;
