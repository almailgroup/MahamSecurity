"use client";
import moment from "moment";
import { FC } from "react";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { SchedulingPayload } from "@/actions/schedulingAction";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { UserType } from "@/actions/clientCommon";

interface Props {
   open: boolean;
   close: () => void;
   editData: SchedulingPayload | null;
   t: (key: string) => string;
}

const SchedulingViewModal: FC<Props> = ({ open, close, editData, t }) => {
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;
   const start = editData?.shift?.startTime;
   const end = editData?.shift?.endTime;
   const formattedStart = moment(start, "HH:mm").format("hh:mm A");
   const formattedEnd = moment(end, "HH:mm").format("hh:mm A");

   useHeadlessDialogEscapeClose(open, close);

   return (
      <Dialog
         open={open}
         onOpenChange={v => {
            if (!v) {
               close();
            }
         }}>
         <DialogContent>
            <DialogHeader><DialogTitle>
                  {t("scheduling.scheduling_details")}
               </DialogTitle></DialogHeader>
            <div className="dialog-body">
               <div className="space-y-4 px-6 py-4">
                  <div className="flex min-w-0">
                     <div className="text-sm font-medium w-1/2 shrink-0 pe-2 text-muted">
                        {t("scheduling.assignee_type")}
                     </div>
                     <div className="w-1/2 min-w-0">
                        {Number(editData?.assigneeUserType) === UserType.SITE_SUPERVISOR
                           ? t("scheduling.assignee_site_supervisor")
                           : t("scheduling.assignee_guard")}
                     </div>
                  </div>

                  <div className="flex min-w-0">
                     <div className="text-sm font-medium w-1/2 shrink-0 pe-2 text-muted">
                        {Number(editData?.assigneeUserType) === UserType.SITE_SUPERVISOR
                           ? t("scheduling.site_supervisor")
                           : t("guard_module.guard_name")}
                     </div>
                     <div className="w-1/2 min-w-0">
                        <TableTruncatedCell value={editData?.guard?.name} />
                     </div>
                  </div>

                  <div className="flex min-w-0">
                     <div className="text-sm font-medium w-1/2 shrink-0 pe-2 text-muted">
                        {t("site.site_management") || t("site.site_name")}
                     </div>
                     <div className="w-1/2 min-w-0">
                        <TableTruncatedCell value={editData?.site?.name} />
                     </div>
                  </div>

                  <div className="flex">
                     <div className="text-sm font-medium w-1/2 text-muted">{t("shifting.shift_name")}</div>
                     <div className="w-1/2">{editData?.shift?.shiftName ?? "-"}</div>
                  </div>

                  <div className="flex min-w-0">
                     <div className="text-sm font-medium w-1/2 shrink-0 pe-2 text-muted">{t("scheduling.instructions")}</div>
                     <div className="w-1/2 min-w-0">
                        <TableTruncatedCell
                           value={
                              editData?.instructions?.length
                                 ? editData.instructions.map((item: any) => item?.title).join(", ")
                                 : undefined
                           }
                           fallback="-"
                        />
                     </div>
                  </div>

                  <div className="flex">
                     <div className="text-sm font-medium w-1/2 text-muted">{t("shifting.shift_time")}</div>
                     <div className="w-1/2">
                        {formattedStart && formattedEnd ? `${formattedStart} - ${formattedEnd}` : "-"}
                     </div>
                  </div>

                  <div className="flex">
                     <div className="text-sm font-medium w-1/2 text-muted">{t("scheduling.from_date")}</div>
                     <div className="w-1/2">
                        {formatDateInTimezone(editData?.fromDate, companyTimezone)}
                     </div>
                  </div>

                  <div className="flex">
                     <div className="text-sm font-medium w-1/2 text-muted">{t("scheduling.to_date")}</div>
                     <div className="w-1/2">
                        {formatDateInTimezone(editData?.toDate, companyTimezone)}
                     </div>
                  </div>
               </div>
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default SchedulingViewModal;
