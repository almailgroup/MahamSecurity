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
               (() => {})();
            }
         }}>
         
            <DialogContent>
               <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                  <DialogHeader><DialogTitle>
                        {t("scheduling.scheduling_details")}
                     </DialogTitle></DialogHeader>
                  <Button
                     onClick={close}
                     variant={"outline"}
                     className="absolute end-4 top-2 mt-0 w-5 h-5 p-0 rounded-lg"
                  >
                     <X className="h-3 w-3" />
                  </Button>
               </div>
               <div className="dialog-body">
                  <div className="space-y-4 px-6 py-4">
                     <div className="flex">
                        <div className="text-sm font-medium w-1/2 text-muted">{t("guard_module.guard_name")}</div>
                        <div className="w-1/2">{editData?.guard?.name ?? "-"}</div>
                     </div>

                     <div className="flex">
                        <div className="text-sm font-medium w-1/2 text-muted">{t("site.site_name")}</div>
                        <div className="w-1/2">{editData?.site?.name ?? "-"}</div>
                     </div>

                     <div className="flex">
                        <div className="text-sm font-medium w-1/2 text-muted">{t("shifting.shift_name")}</div>
                        <div className="w-1/2">{editData?.shift?.shiftName ?? "-"}</div>
                     </div>

                     <div className="flex">
                        <div className="text-sm font-medium w-1/2 text-muted">{t("scheduling.instructions")}</div>
                        <div className="w-1/2">
                           {editData?.instructions?.length
                              ? editData.instructions.map((item: any) => item?.title).join(", ")
                              : "-"}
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
