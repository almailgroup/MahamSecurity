"use client";
import { visitor } from "@/actions/visitorAction";
import moment from "moment";
import { FC } from "react";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

interface Props {
   open: boolean;
   close: () => void;
   editData: visitor | null;
   t: (key: string) => string;
}

const VisitorModel: FC<Props> = ({ open, close, editData, t }) => {
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;
   const getPurposeText = (purpose: number) => {
      const purposeMap: Record<number, string> = {
         1: t("visitor.purpose_visitor"),
         2: t("visitor.purpose_meeting"),
         3: t("visitor.purpose_delivery"),
         4: t("visitor.purpose_interview"),
         5: t("visitor.purpose_maintenance"),
         6: t("visitor.purpose_other"),
      };
      return purposeMap[purpose] || "-";
   };

   const getStatusBadge = (checkIn: any, checkOut: any) => {
      if (checkIn && checkOut) {
         return <Badge variant="lightSuccess">Completed</Badge>;
      } else if (checkIn && !checkOut) {
         return <Badge variant="lightWarning">In Progress</Badge>;
      } else {
         return <Badge variant="lightDanger">Not Started</Badge>;
      }
   };

   useHeadlessDialogEscapeClose(open, close);

   return (
      <Dialog open={open} as="div" className="relative z-20 focus:outline-none" onClose={() => {}}>
         <DialogBackdrop className="fixed inset-0 bg-black/60" />
         <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
            <div className="fixed inset-0 flex justify-center items-start mt-10">
               <DialogPanel
                  transition
                  className="w-full max-w-md rounded-xl shadow-lg  dark:shadow-secondary/30 bg-white dark:bg-[#050505] backdrop-blur-2xl duration-300 ease-out data-[closed]:transform-[scale(95%)] data-[closed]:opacity-0"
               >
                  <div className="flex flex-col space-y-1.5 text-center sm:text-left px-6 py-4 border-b border-border relative">
                     <DialogTitle as="h3" className="text-lg font-semibold leading-none tracking-tight rtl:text-right">
                        {t("visitor.visitor_details")}
                     </DialogTitle>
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
                           <div className="text-sm font-medium w-1/2 text-muted">
                              {t("visitor.visitor_name")}
                              <span className="text-red-600">*</span>
                           </div>
                           <div className="w-1/2">{editData?.name ?? "-"}</div>
                        </div>

                        <div className="flex">
                           <div className="text-sm font-medium w-1/2 text-muted">
                              {t("visitor.visitor_mobile")}
                              <span className="text-red-600">*</span>
                           </div>
                           <div className="w-1/2">{editData?.mobile ?? "-"}</div>
                        </div>

                        <div className="flex">
                           <div className="text-sm font-medium w-1/2 text-muted">
                              {t("visitor.vehicle_no")}
                              <span className="text-red-600">*</span>
                           </div>
                           <div className="w-1/2">{editData?.vehicleNo ?? "-"}</div>
                        </div>

                        <div className="flex">
                           <div className="text-sm font-medium w-1/2 text-muted">
                              {t("visitor.purpose")}
                              <span className="text-red-600">*</span>
                           </div>
                           <div className="w-1/2">
                              {editData?.purpose !== undefined ? getPurposeText(editData.purpose) : "-"}
                           </div>
                        </div>

                        <div className="flex">
                           <div className="text-sm font-medium w-1/2 text-muted">
                              {t("visitor.guard_name")}
                              <span className="text-red-600">*</span>
                           </div>
                           <div className="w-1/2">{editData?.guard?.name ?? "-"}</div>
                        </div>

                        <div className="flex">
                           <div className="text-sm font-medium w-1/2 text-muted">
                              {t("visitor.site_name")}
                              <span className="text-red-600">*</span>
                           </div>
                           <div className="w-1/2">{editData?.site?.name ?? "-"}</div>
                        </div>

                        <div className="flex">
                           <div className="text-sm font-medium w-1/2 text-muted">{t("visitor.check_in")}</div>
                           <div className="w-1/2">
                              {formatDateInTimezone(editData?.checkIn, companyTimezone, "DD-MM-YYYY, hh:mm A")}
                           </div>
                        </div>

                        <div className="flex">
                           <div className="text-sm font-medium w-1/2 text-muted">{t("visitor.check_out")}</div>
                           <div className="w-1/2">
                              {formatDateInTimezone(editData?.checkOut, companyTimezone, "DD-MM-YYYY, hh:mm A")}
                           </div>
                        </div>


                        {editData?.notes && (
                           <div className="flex">
                              <div className="text-sm font-medium w-1/2 text-muted">
                                 {t("visitor.notes")}
                                 <span className="text-red-600">*</span>
                              </div>
                              <div className="w-1/2">{editData?.notes ?? "-"}</div>
                           </div>
                        )}

                        {editData?.checkIn && editData?.checkOut && (
                           <div className="flex">
                              <div className="text-sm font-medium w-1/2 text-muted">
                                 {t("visitor.total_duration")}
                                 <span className="text-red-600">*</span>
                              </div>
                              <div className="w-1/2">
                                 {(() => {
                                    const checkIn = moment(editData.checkIn);
                                    const checkOut = moment(editData.checkOut);
                                    const duration = moment.duration(checkOut.diff(checkIn));
                                    const hours = Math.floor(duration.asHours());
                                    const minutes = duration.minutes();
                                    return `${hours}h ${minutes}m`;
                                 })()}
                              </div>
                           </div>
                        )}
                     </div>
                  </div>
               </DialogPanel>
            </div>
         </div>
      </Dialog>
   );
};

export default VisitorModel;
