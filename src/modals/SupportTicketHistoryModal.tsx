"use client";

import type { FC } from "react";
import { useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader } from "lucide-react";
import { useQuery } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { fetchEscalationHistory } from "@/actions/supportTicketAction";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

interface HistoryEntry {
    actionBy?: {
        name?: string;
        profileImage?: string;
        userType?: number;
    } | null;
    actionAssign?: {
        name?: string;
        type?: "site" | "role";
        profileImage?: string;
        specificUserName?: string | null;
    } | null;
    fromStatus: number | null;
    toStatus: number;
    action: string;
    notes?: string | null;
    createdAt: string;
}

type Props = {
    open: boolean;
    close: () => void;
    ticketId: string;
    ticketSubject: string;
    t: (key: string, options?: any) => string;
};

const dotColor = (action: string): string => {
    switch (action) {
        case "TICKET_CREATED":
            return "border-green-600 bg-green-100 dark:bg-green-700/30";
        case "APPROVED":
            return "border-emerald-500 bg-emerald-100 dark:bg-emerald-700/30";
        case "ASSIGNED":
        case "REASSIGNED":
            return "border-primary bg-primary/10";
        case "ESCALATED":
            return "border-orange-600 bg-orange-100 dark:bg-orange-700/30";
        case "RESOLVED":
            return "border-blue-600 bg-blue-100 dark:bg-blue-700/30";
        default:
            return "border-secondary bg-secondary/10";
    }
};

const SupportTicketHistoryModal: FC<Props> = ({ open, close, ticketId, ticketSubject, t }) => {
    useHeadlessDialogEscapeClose(open, close);

    const { data, isFetching, isError } = useQuery(
        useMemo(() => ["support-ticket-history", ticketId], [ticketId]),
        async () => {
            const response = await fetchEscalationHistory(ticketId);
            if (response?.status == 2) {
                throw new Error(response?.error?.error || t("ticket.history_load_failed"));
            }
            return response?.data;
        },
        {
            enabled: open && !!ticketId,
            refetchOnWindowFocus: false,
        }
    );

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;

    const entries = (data ?? []) as HistoryEntry[];

    const sorted = useMemo(() => {
        return [...entries].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
    }, [entries]);

    const getActionLabel = (action: string) => {
        const keys: Record<string, string> = {
            TICKET_CREATED: t("ticket.history_action_ticket_created"),
            APPROVED: t("ticket.history_action_approved"),
            ASSIGNED: t("ticket.history_action_assigned"),
            REASSIGNED: t("ticket.history_action_reassigned"),
            ESCALATED: t("ticket.history_action_escalated"),
            RESOLVED: t("ticket.history_action_resolved"),
        };
        return keys[action] ?? action;
    };

    const getSentence = (entry: HistoryEntry) => {
        let assignee = entry.actionAssign?.name || "";
        if (assignee && entry.actionAssign?.type) {
            const suffix = entry.actionAssign.type === "site"
                ? ` ${t("ticket.history_assignee_suffix_site")}`
                : ` ${t("ticket.history_assignee_suffix_role")}`;
            assignee = `${assignee}${suffix}`;
            // Append specific person name if selected within a role
            if (entry.actionAssign.type === "role" && entry.actionAssign.specificUserName) {
                assignee = `${assignee} - ${entry.actionAssign.specificUserName}`;
            }
        }
        switch (entry.action) {
            case "TICKET_CREATED":
                return t("ticket.history_sentence_ticket_created");
            case "APPROVED":
                return assignee
                    ? t("ticket.history_sentence_approved_with_assignee", { assignee })
                    : t("ticket.history_sentence_approved");
            case "ASSIGNED":
                return assignee
                    ? t("ticket.history_sentence_assigned_with_assignee", { assignee })
                    : t("ticket.history_sentence_assigned");
            case "REASSIGNED":
                return assignee
                    ? t("ticket.history_sentence_reassigned_with_assignee", { assignee })
                    : t("ticket.history_sentence_reassigned");
            case "ESCALATED":
                return t("ticket.history_sentence_escalated");
            case "RESOLVED":
                return t("ticket.history_sentence_resolved");
            default:
                return "";
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v) {
                    close();
                }
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t("ticket.history_title")}</DialogTitle>
                    {ticketSubject ? (
                        <p className="mt-1 truncate text-sm text-muted-foreground font-normal" title={ticketSubject}>
                            {ticketSubject}
                        </p>
                    ) : null}
                </DialogHeader>
                <div className="px-6 py-4">
                    {isFetching ? (
                        <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                            <Loader className="h-4 w-4 animate-spin" />
                            <span>{t("common.loading")}</span>
                        </div>
                    ) : isError ? (
                        <p className="py-8 text-center text-sm text-red-600">
                            {t("ticket.history_load_failed")}
                        </p>
                    ) : !sorted.length ? (
                        <p className="py-8 text-center text-sm text-muted-foreground">
                            {t("ticket.history_empty")}
                        </p>
                    ) : (
                        <div className="max-h-[min(420px,60vh)] overflow-y-auto pe-1">
                            {sorted.map((entry, index) => {
                                const formattedTime = formatDateInTimezone(
                                    entry.createdAt,
                                    companyTimezone,
                                    "DD MMM YYYY, hh:mm A"
                                );
                                const sentence = getSentence(entry);
                                const actorName = entry.actionBy?.name ?? t("ticket.history_placeholder");
                                const isLast = index === sorted.length - 1;

                                return (
                                    <div key={index} className="relative flex gap-3 pb-5 last:pb-0">
                                        {!isLast && (
                                            <span className="absolute start-[7px] top-4 bottom-0 w-px bg-border" aria-hidden />
                                        )}
                                        <div
                                            className={`relative z-[1] mt-1.5 size-3.5 shrink-0 rounded-full border-2 ${dotColor(
                                                entry.action
                                            )}`}
                                            aria-hidden
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-semibold text-foreground">
                                                {getActionLabel(entry.action)}
                                            </p>
                                            {sentence ? (
                                                <p className="mt-1 text-sm text-muted-foreground">{sentence}</p>
                                            ) : null}
                                            {entry.notes && (
                                                <p className="mt-1 text-xs bg-muted/30 p-2 rounded border text-muted-foreground">
                                                    <strong>Note:</strong> {entry.notes}
                                                </p>
                                            )}
                                            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                                <span className="font-medium text-foreground/80">{actorName}</span>
                                                <span className="text-border" aria-hidden>
                                                    |
                                                </span>
                                                <span>{formattedTime}</span>
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default SupportTicketHistoryModal;
