"use client";

import type { FC } from "react";
import { useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader, X } from "lucide-react";
import { useQuery } from "react-query";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { complainDetails } from "@/actions/complainAction";
import ComplainHistoryTimeline from "@/components/common/complain/ComplainHistoryTimeline";
import type { ComplainHistoryEntry } from "@/components/common/complain/complainHistoryTypes";

type Props = {
   open: boolean;
   close: () => void;
   complainId: string;
   complainSubject: string;
   t: TranslationFunction;
};

const ComplainHistoryModal: FC<Props> = ({ open, close, complainId, complainSubject, t }) => {
   useHeadlessDialogEscapeClose(open, close);

   const { data, isFetching, isError } = useQuery(
      useMemo(() => ["complain-history", complainId], [complainId]),
      async () => {
         const response = await complainDetails(complainId);
         if (response?.status == 2) {
            throw new Error(response?.error?.error || "Failed to load complaint history");
         }
         return response?.data;
      },
      {
         enabled: open && !!complainId,
         refetchOnWindowFocus: false,
      }
   );

   const entries: ComplainHistoryEntry[] = (data?.history ?? []) as ComplainHistoryEntry[];

   const getStatusLabel = (status: number | null, action?: string) => {
      if (status == null) return t("complain.history_placeholder");

      const reviewActions = ["APPROVED", "ASSIGNED", "REASSIGNED", "ESCALATED", "AUTO_ESCALATED_TO_COMPANY"];
      if (action && reviewActions.includes(action)) {
         const reviewMap: Record<number, string> = {
            0: t("complain.pending"),
            1: t("complain.approved"),
            2: t("complain.escalated"),
         };
         return reviewMap[status] ?? t("complain.unknown");
      }

      const map: Record<number, string> = {
         0: t("complain.pending"),
         1: t("complain.in_progress"),
         2: t("complain.resolved"),
         3: t("complain.resolved"),
      };
      return map[status] ?? t("complain.unknown");
   };

   const getActionLabel = (action: string) => {
      const keys: Record<string, string> = {
         COMPLAINT_CREATED: t("complain.history_action.complaint_created"),
         COMPLAINT_UPDATED: t("complain.history_action.complaint_updated"),
         COMPLAINT_DELETED: t("complain.history_action.complaint_deleted"),
         STATUS_CHANGED: t("complain.history_action.status_changed"),
         REPLY_ADDED: t("complain.history_action.reply_added"),
         REPLY_AND_STATUS_CHANGED: t("complain.history_action.reply_and_status_changed"),
         APPROVED: t("complain.history_action.approved"),
         ASSIGNED: t("complain.history_action.assigned"),
         REASSIGNED: t("complain.history_action.reassigned"),
         ESCALATED: t("complain.history_action.escalated"),
         CLOSED: t("complain.history_action.closed"),
         AUTO_ESCALATED_TO_COMPANY: t("complain.history_action.auto_escalated_to_company"),
      };
      return keys[action] ?? action;
   };

   return (
      <Dialog
         open={open}
         onOpenChange={v => {
            if (!v) {
               close();
            }
         }}>
         <DialogContent>
            <DialogHeader>
               <DialogTitle>{t("complain.history_title")}</DialogTitle>
               {complainSubject ? (
                  <p className="mt-1 truncate text-sm text-muted-foreground font-normal" title={complainSubject}>
                     {complainSubject}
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
                     {t("complain.history_load_failed")}
                  </p>
               ) : (
                  <ComplainHistoryTimeline
                     entries={entries}
                     t={t}
                     getStatusLabel={getStatusLabel}
                     getActionLabel={getActionLabel}
                  />
               )}
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default ComplainHistoryModal;
