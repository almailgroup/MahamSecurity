"use client";

import { useMemo } from "react";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { actionLabel, statusLabel } from "./assetPresentation";

export interface AssetHistoryEntry {
  _id?: string;
  action: string;
  actorName?: string | null;
  fromGuardName?: string | null;
  fromSupervisorName?: string | null;
  fromSiteName?: string | null;
  toGuardName?: string | null;
  toSupervisorName?: string | null;
  toSiteName?: string | null;
  fromStatus?: number | null;
  toStatus?: number | null;
  notes?: string | null;
  createdAt: string;
}

type Props = {
  entries: AssetHistoryEntry[];
  t: (key: string, options?: any) => string;
  className?: string;
};

const partyName = (guard?: string | null, supervisor?: string | null, site?: string | null) =>
  guard || supervisor || site || "";

const dotColor = (action: string): string => {
  switch (action) {
    case "CREATED":
    case "ACTIVATED":
      return "border-green-600 bg-green-100 dark:bg-green-700/30";
    case "ASSIGN":
    case "HANDOVER":
    case "REASSIGN":
      return "border-blue-500 bg-blue-100 dark:bg-blue-700/30";
    case "RETURN":
    case "CANCEL":
      return "border-orange-600 bg-orange-100 dark:bg-orange-700/30";
    case "DEACTIVATED":
    case "DELETED":
      return "border-red-600 bg-red-100 dark:bg-red-700/30";
    default:
      return "border-primary bg-primary/10";
  }
};

const AssetHistoryTimeline = ({ entries, t, className }: Props) => {
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const companyTimezone = adminData?.attendanceTimezone || "UTC";

  const sorted = useMemo(
    () =>
      [...(entries || [])].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
    [entries]
  );

  if (!sorted.length) {
    return <p className="py-8 text-center text-sm text-muted-foreground">{t("asset.no_history")}</p>;
  }

  return (
    <div className={className || "max-h-[min(420px,60vh)] overflow-y-auto pe-1"}>
      {sorted.map((entry, index) => {
        const fromName = partyName(entry.fromGuardName, entry.fromSupervisorName, entry.fromSiteName);
        const toName = partyName(entry.toGuardName, entry.toSupervisorName, entry.toSiteName);
        const movement = fromName && toName ? `${fromName} → ${toName}` : toName || fromName;
        const statusChange =
          entry.fromStatus != null && entry.toStatus != null && entry.fromStatus !== entry.toStatus
            ? `${statusLabel(t, entry.fromStatus)} → ${statusLabel(t, entry.toStatus)}`
            : "";
        const isLast = index === sorted.length - 1;

        return (
          <div key={entry._id || index} className="relative flex gap-3 pb-5 last:pb-0">
            {!isLast && (
              <span className="absolute start-[7px] top-[20px] bottom-[-6px] w-px bg-border" aria-hidden />
            )}
            <div
              className={`relative z-[1] mt-1.5 size-3.5 shrink-0 rounded-full border-2 ${dotColor(entry.action)}`}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">{actionLabel(t, entry.action)}</p>
              {movement ? <p className="mt-1 text-sm text-muted-foreground">{movement}</p> : null}
              {statusChange ? <p className="mt-1 text-sm text-muted-foreground">{statusChange}</p> : null}
              {entry.notes ? (
                <p className="mt-1 rounded border bg-muted/30 p-2 text-xs text-muted-foreground">
                  <strong>{t("asset.notes")}:</strong> {entry.notes}
                </p>
              ) : null}
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground/80">{entry.actorName || "-"}</span>
                <span className="text-border" aria-hidden>
                  |
                </span>
                <span>{formatDateInTimezone(entry.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")}</span>
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default AssetHistoryTimeline;
