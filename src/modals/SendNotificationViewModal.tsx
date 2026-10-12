"use client";

import { FC, useMemo, useState } from "react";
import moment from "moment";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { languages } from "@/i18n/settings";
import { cn } from "@/lib/utils";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";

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
}

const normalizeContents = (
  contents: SendNotificationViewData["contents"]
): Record<string, { title?: string; description?: string }> => {
  if (!contents) return {};
  if (contents instanceof Map) return Object.fromEntries(contents.entries());
  if (typeof contents === "object") return contents as Record<string, { title?: string; description?: string }>;
  return {};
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

const SendNotificationViewModal: FC<Props> = ({ open, close, data, t }) => {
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
  const activeDescription =
    contents?.[activeLang]?.description ||
    (activeLang === "en" ? data.message || "-" : "-");

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("send_notification.view_notification")}</DialogTitle>
        </DialogHeader>

        <div className="dialog-body">
          <div className="space-y-4 px-6 py-4 min-w-0 overflow-hidden">
            <ViewRow label={t("announcement.source") || t("send_notification.send_to")}>{targetLabel}</ViewRow>

            <ViewRow label={selectedLabel}>
              <TableTruncatedCell value={selectedNames || undefined} fallback="-" />
            </ViewRow>

            <ViewRow label={t("send_notification.recipients")}>
              <div className="space-y-1.5 min-w-0">
                <div>
                  {data.recipientCount
                    ? `${data.recipientCount} ${t("send_notification.recipients_count_label")}`
                    : "-"}
                </div>
                {recipientNames.length > 0 ? (
                  <div className="max-h-28 overflow-y-auto rounded-md border border-border px-2 py-1.5 text-xs leading-5 custom-scrollbar">
                    {recipientNames.join(", ")}
                  </div>
                ) : null}
              </div>
            </ViewRow>

            <ViewRow label={t("send_notification.sent_at")}>
              {data.createdAt ? moment(data.createdAt).format("DD MMM YYYY, hh:mm A") : "-"}
            </ViewRow>

            <div className="space-y-3 pt-2 border-t border-border">
              <div className="text-sm font-medium text-muted">
                {t("send_notification.content_by_language")}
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

              <ViewRow label={t("send_notification.title")}>{activeTitle}</ViewRow>

              <ViewRow label={t("send_notification.description")}>
                <span className="whitespace-pre-wrap">{activeDescription}</span>
              </ViewRow>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SendNotificationViewModal;
