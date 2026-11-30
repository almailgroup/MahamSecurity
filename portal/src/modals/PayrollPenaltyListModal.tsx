"use client";

import React, { useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { X } from "lucide-react";
import moment from "moment";
import { formatYear } from "@/utils/numeralUtils";
import { useParams } from "next/navigation";
import PenaltyList from "@/components/common/penalty/PenaltyList";

interface PayrollPenaltyListModalProps {
   isOpen: boolean;
   onClose: () => void;
   selectedYear: number;
   selectedMonth: number;
   workforce?: "employee" | "siteSupervisor";
   t: (key: string, options?: any) => string;
}

const PayrollPenaltyListModal: React.FC<PayrollPenaltyListModalProps> = ({
   isOpen,
   onClose,
   selectedYear,
   selectedMonth,
   workforce,
   t,
}) => {
   const params = useParams() as { lng?: string };
   const lng = params?.lng || "en";

   // Calendar month bounds (local wall dates) — format with formatPickerDateAsYmd downstream.
   const lockedDateRange = useMemo(() => {
      if (!selectedYear || !selectedMonth) return null;
      const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
      return {
         from: new Date(selectedYear, selectedMonth - 1, 1, 0, 0, 0, 0),
         to: new Date(selectedYear, selectedMonth - 1, lastDay, 0, 0, 0, 0),
      };
   }, [selectedYear, selectedMonth]);

   const handleClose = () => {
      onClose();
   };

   useHeadlessDialogEscapeClose(isOpen, handleClose);

   const monthLabel = moment()
      .month(selectedMonth - 1)
      .format("MMMM");

   return (
      <Dialog
         open={isOpen}
         onOpenChange={(v) => {
            if (!v) handleClose();
         }}
      >
         <DialogContent className="max-w-[100vw] w-full h-[100vh] !rounded-none border-0 p-0 overflow-hidden flex flex-col">
            <DialogHeader className="sr-only">
               <DialogTitle>
                  {t("payroll.penalty_list")} - {monthLabel}, {formatYear(selectedYear)}
               </DialogTitle>
            </DialogHeader>
            <Card className="h-full w-full border-0 shadow-none rounded-none flex flex-col overflow-hidden">
               <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4 shrink-0 border-b dark:border-gray-700">
                  <div className="flex flex-col gap-1 pe-12">
                     <CardTitle>
                        {t("payroll.penalty_list")} - {monthLabel}, {formatYear(selectedYear)}
                     </CardTitle>
                     <p className="text-sm text-muted-foreground font-normal">
                        {t("payroll.penalty_list_hint") ||
                           "Pending requests and revocable actions for this payroll month. Review each tab before releasing salary."}
                     </p>
                  </div>
                  <Button
                     onClick={handleClose}
                     variant="outline"
                     className="absolute end-4 top-4 w-8 h-8 p-0 rounded-lg bg-transparent"
                  >
                     <X className="h-4 w-4" />
                  </Button>
               </CardHeader>
               <div className="flex-1 overflow-y-auto p-4 xl:p-6">
                  {isOpen ? (
                     <PenaltyList
                        key={`payroll-penalties-${workforce || "employee"}-${selectedYear}-${selectedMonth}`}
                        t={t}
                        lng={lng}
                        revocableOnly
                        lockedDateRange={lockedDateRange}
                        lockedWorkforce={workforce}
                     />
                  ) : null}
               </div>
            </Card>
         </DialogContent>
      </Dialog>
   );
};

export default PayrollPenaltyListModal;
