"use client";

import type { FC } from "react";
import { useMemo } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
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

   const getStatusLabel = (status: number | null) => {
      if (status == null) return t("complain.history_placeholder");
      const map: Record<number, string> = {
         1: t("complain.pending"),
         2: t("complain.in_progress"),
         3: t("complain.resolved"),
         4: t("complain.closed"),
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
         AUTO_ESCALATED_TO_COMPANY: t("complain.history_action.auto_escalated_to_company"),
      };
      return keys[action] ?? action;
   };

   return (
      <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={() => {}}>
         <DialogBackdrop className="fixed inset-0 bg-black/60" />
         <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
            <div className="fixed inset-0 flex justify-center items-start mt-10 p-4">
               <DialogPanel className="w-full max-w-lg rounded-xl border border-border bg-white shadow-lg dark:bg-sidebar dark:shadow-secondary/30">
                  <div className="flex items-start justify-between gap-2 border-b border-primary/50 px-4 py-3">
                     <div className="min-w-0">
                        <DialogTitle as="h3" className="text-lg font-semibold text-primary">
                           {t("complain.history_title")}
                        </DialogTitle>
                        {complainSubject ? (
                           <p className="mt-1 truncate text-sm text-muted-foreground" title={complainSubject}>
                              {complainSubject}
                           </p>
                        ) : null}
                     </div>
                     <Button
                        type="button"
                        onClick={close}
                        variant="outline"
                        className="h-8 w-8 shrink-0 p-0 rounded-lg"
                     >
                        <X className="h-3.5 w-3.5" />
                     </Button>
                  </div>
                  <div className="px-4 py-3">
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
               </DialogPanel>
            </div>
         </div>
      </Dialog>
   );
};

export default ComplainHistoryModal;
