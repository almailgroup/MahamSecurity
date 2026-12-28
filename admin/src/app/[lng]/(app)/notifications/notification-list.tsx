"use client";

import { ArrowRight, Bell, BellOff, CheckCheck, Check, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { useShellState } from "@/components/shell/shell-state";
import { PageSizeSelect, useListUrl } from "@/components/team/list-controls";
import { LocalDateTime } from "@/components/team/local-date-time";
import { useTeamAction } from "@/components/team/use-team-action";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { cn } from "@/lib/cn";
import { kindWords, type AppNotification } from "@/lib/notifications/notifications";
import { pageCount, type PageMeta } from "@/lib/team/list-params";
import { goToSignIn } from "@/lib/use-server-form";
import {
  deleteAllNotifications,
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/server/actions/notifications";
import { isolate } from "@/lib/comms/bidi";

export type ShownNotification = AppNotification & {
  /** The page it opens, or null. */
  href: string | null;
  /** It has a page, but this person may not open it. */
  blocked: boolean;
  /** The Company and Site panels' own headline for the kind (C6); Admin uses its kind words. */
  label?: string;
};

export function NotificationList({ rows, meta, page, limit }: { rows: ShownNotification[]; meta: PageMeta; page: number; limit: number }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { counts, updateCounts } = useShellState();
  const unread = counts.notifications ?? 0;
  const list = useListUrl({ limit, page });
  const action = useTeamAction();
  const [, startOpening] = useTransition();
  const [asking, setAsking] = useState<{ kind: "one"; row: ShownNotification } | { kind: "all" } | null>(null);

  // Read, deleted or new on another tab or device: show the list as it is now.
  useRealtimeEvent("notification", () => router.refresh());

  const lowerBell = (by: number | "all") =>
    updateCounts({ notifications: by === "all" ? 0 : Math.max(0, unread - by) });

  const open = (row: ShownNotification) => {
    if (!row.href) return;
    const href = row.href;
    startOpening(async () => {
      if (!row.isRead) {
        const result = await markNotificationRead({ id: row.id });
        if (result.ok) lowerBell(1);
        else if (result.error.kind === "signedOut") return goToSignIn(locale);
      }
      router.push(href);
    });
  };

  const headline = (row: ShownNotification) => {
    if (row.label) return row.label;
    const word = kindWords[row.type];
    if (row.type === 48 && row.title) return row.title;
    return word ? t(`notifications.kinds.${word}` as MessageKey) : t("notifications.kinds.generic");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="text-body text-fg">
          {unread > 0 ? t("notifications.unread", { count: unread }) : meta.total > 0 ? t("notifications.allRead") : null}
        </p>
        {meta.total > 0 ? (
          <ButtonRow>
            <Button
              variant="secondary"
              size="md"
              icon={CheckCheck}
              busy={action.busy === "read-all"}
              onClick={() => action.run("read-all", () => markAllNotificationsRead(), () => lowerBell("all"))}
            >
              {t("notifications.readAll")}
            </Button>
            <Button variant="ghost" size="md" icon={Trash2} className="text-danger-fg" onClick={() => setAsking({ kind: "all" })}>
              {t("notifications.deleteAll")}
            </Button>
          </ButtonRow>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={BellOff}>{t("notifications.empty")}</EmptyState>
      ) : (
        <ul aria-busy={list.pending || undefined} className={cn("flex flex-col gap-3", list.pending && "opacity-70")}>
          {rows.map((row) => (
            <li
              key={row.id}
              className={cn(
                "flex flex-col gap-3 rounded-card border bg-surface p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5",
                row.isRead ? "border-outline" : "border-s-8 border-brand/60 border-y-outline border-e-outline",
              )}
            >
              <div className="flex min-w-0 gap-3">
                <span className={cn("mt-0.5 flex size-10 flex-none items-center justify-center rounded-pill", row.isRead ? "bg-surface-muted text-fg" : "bg-brand text-on-brand")}>
                  <Bell aria-hidden="true" className="size-5" />
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span dir="auto" className="text-body font-semibold break-words text-fg">
                      {headline(row)}
                    </span>
                    {row.isRead ? null : <StatusBadge tone="info">{t("notifications.new")}</StatusBadge>}
                  </p>
                  {row.title && row.type !== 48 ? (
                    <p dir="auto" className="text-label font-medium break-words text-fg">
                      {row.title}
                    </p>
                  ) : null}
                  {row.text ? (
                    <p dir="auto" className="text-label break-words whitespace-pre-wrap text-fg">
                      {row.text}
                    </p>
                  ) : null}
                  <p className="text-caption text-fg-muted">
                    {row.sender ? (
                      <>
                        <bdi>{row.sender}</bdi>
                        {" · "}
                      </>
                    ) : null}
                    <LocalDateTime value={row.createdAt} />
                  </p>
                  {!row.href ? (
                    <p className="text-caption text-fg-muted">{row.blocked ? t("notifications.blocked") : t("notifications.nothingToOpen")}</p>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-none flex-col gap-3 sm:items-end">
                <ButtonRow align="end">
                  {row.href ? (
                    <Button variant="secondary" size="md" icon={ArrowRight} flipIconInRtl onClick={() => open(row)} aria-label={`${t("notifications.open")}: ${headline(row)}`}>
                      {t("notifications.open")}
                    </Button>
                  ) : null}
                  {!row.isRead ? (
                    <Button
                      variant="ghost"
                      size="md"
                      icon={Check}
                      busy={action.busy === `read-${row.id}`}
                      onClick={() => action.run(`read-${row.id}`, () => markNotificationRead({ id: row.id }), () => lowerBell(1))}
                    >
                      {t("notifications.markRead")}
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="md"
                    icon={Trash2}
                    className="text-danger-fg"
                    aria-label={`${t("notifications.delete")}: ${headline(row)}`}
                    onClick={() => setAsking({ kind: "one", row })}
                  >
                    {t("notifications.delete")}
                  </Button>
                </ButtonRow>
              </div>
            </li>
          ))}
        </ul>
      )}

      {meta.total > 10 ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <Pagination page={page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />
          <div className="sm:w-48">
            <PageSizeSelect label={t("notifications.pageSize")} value={limit} onChange={(value) => list.go({ limit: value })} />
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={asking !== null}
        title={asking?.kind === "all" ? t("notifications.deleteAllDialog.title") : t("notifications.deleteDialog.title", { name: asking?.kind === "one" ? isolate(headline(asking.row), locale) : "" })}
        message={asking?.kind === "all" ? t("notifications.deleteAllDialog.message", { count: meta.total }) : t("notifications.deleteDialog.message")}
        confirmLabel={asking?.kind === "all" ? t("notifications.deleteAllDialog.confirm") : t("notifications.deleteDialog.confirm")}
        cancelLabel={t("notifications.deleteDialog.cancel")}
        busy={action.busy !== null}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          if (!asking) return;
          if (asking.kind === "all") {
            action.run("delete-all", () => deleteAllNotifications(), () => {
              setAsking(null);
              lowerBell("all");
            }, () => setAsking(null));
            return;
          }
          const row = asking.row;
          action.run(`delete-${row.id}`, () => deleteNotification({ id: row.id }), () => {
            setAsking(null);
            if (!row.isRead) lowerBell(1);
          }, () => setAsking(null));
        }}
      />
    </div>
  );
}
