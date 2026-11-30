"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import TimeInput from "@/components/ui/TimeInput";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import {
   applyManualEntry,
   createManualEntryRequest,
   type CreateManualEntryPayload,
} from "@/actions/manualEntryAction";
import { updateManualAttendance, UpdateManualAttendancePayload } from "@/actions/attendanceAction";
import { ManualEntryActionType, UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
   sanitizePenaltyAmountInput,
   isPenaltyAmountFormatValid,
} from "@/helpers/penaltyAmountInputHelper";
import { attendanceDayHasPendingManualEntry } from "@/helpers/attendanceManualApprovalHelper";
import { PenaltyAmountInput } from "@/components/common/penalty/PenaltyAmountInput";
import { formatShiftLabelWithTimes } from "@/helpers/shiftNameHelper";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { cn } from "@/lib/utils";
import { handleApiError } from "@/lib/validation";
import { convertToEnglishNumerals } from "@/utils/numeralUtils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CalendarClock, Banknote, Loader, UserX } from "lucide-react";
import moment from "moment-timezone";
import { FC, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "react-query";
import { toast } from "react-toastify";
import Swal from "sweetalert2";

export type AttendanceUpdateSession = {
   _id: string;
   date: string;
   type: 1 | 2;
   checkIn?: string;
   checkOut?: string;
   guard?: {
      _id: string;
      name: string;
   };
   schedule?: {
      _id: string;
      fromDate?: string;
      toDate?: string;
   };
   site?: {
      _id?: string;
      name?: string;
   };
   shifting?: {
      shiftName?: string;
      startTime?: string;
      endTime?: string;
   };
   hasManualEntryAction?: boolean;
   pendingManualEntryRequest?: unknown;
   pendingManualEntryRequests?: unknown[];
};

interface Props {
   open: boolean;
   close: () => void;
   editData: AttendanceUpdateSession | null;
   companyTimezone?: string;
   t: (key: string) => string;
   lng: string;
}

const dialogClass =
   "flex w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 max-h-[min(92dvh,100%)] sm:w-full top-[max(1rem,50%-46dvh)] translate-y-0 sm:top-[50%] sm:translate-y-[-50%]";

const actionOptions = [
   {
      value: ManualEntryActionType.PENALTY_DEDUCTION,
      id: "edit-time-penalty",
      labelKey: "attendance.approval_reject_penalty_deduction",
        Icon: Banknote,
   },
   {
      value: ManualEntryActionType.HALF_DAY,
      id: "edit-time-half-day",
      labelKey: "attendance.manual_entry_half_day",
      Icon: CalendarClock,
   },
   {
      value: ManualEntryActionType.ABSENT,
      id: "edit-time-absent",
      labelKey: "attendance.manual_entry_absent",
      Icon: UserX,
   },
] as const;

type FormErrors = {
   form?: string;
   checkInTime?: string;
   checkOutTime?: string;
   penaltyAmount?: string;
   reason?: string;
};

const AttendanceUpdateModal: FC<Props> = ({ open, close, editData, companyTimezone = "", t, lng }) => {
   const queryClient = useQueryClient();
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const [btnLoading, setBtnLoading] = useState(false);
   const [actionType, setActionType] = useState<ManualEntryActionType | null>(null);
   const [checkInTime, setCheckInTime] = useState("");
   const [checkOutTime, setCheckOutTime] = useState("");
   const [penaltyAmount, setPenaltyAmount] = useState("");
   const [reason, setReason] = useState("");
   const [scheduleName, setScheduleName] = useState("");
   const [errors, setErrors] = useState<FormErrors>({});

   const isSiteUser = adminData?.userType === UserType.SITE_MANAGEMENT;
   const isCheckIn = editData?.type === 1;
   const isAbsent = actionType === ManualEntryActionType.ABSENT;
   const hasActionSelected = actionType != null;
   const showTimes = !isAbsent;
   const timesRequired = hasActionSelected && !isAbsent;
   const showPenaltyAmount = actionType === ManualEntryActionType.PENALTY_DEDUCTION;
   const showReason = hasActionSelected;
   const hasPendingManualEntry = attendanceDayHasPendingManualEntry(editData as any);
   const hideManualEntryActions = !isSiteUser && hasPendingManualEntry;
   const resolvedTimezone = companyTimezone || moment.tz.guess();

   const scheduleDayYmd = useMemo(() => {
      if (!editData?.date) return "";
      return (
         formatDateInTimezone(editData.date, resolvedTimezone, "YYYY-MM-DD") ||
         moment(editData.date).format("YYYY-MM-DD")
      );
   }, [editData?.date, resolvedTimezone]);

   const formatSessionTime = (value?: string) => {
      if (!value) return "";
      return formatDateInTimezone(value, companyTimezone, "HH:mm") || "";
   };

   useEffect(() => {
      if (!editData || !open) return;

      const shiftLabel = formatShiftLabelWithTimes(editData?.shifting);
      const formatScheduleDay = (value?: string) =>
         value ? formatDateInTimezone(value, resolvedTimezone, "DD/MM/YYYY") : "";
      const fromLabel = formatScheduleDay(editData?.schedule?.fromDate);
      const toLabel = formatScheduleDay(editData?.schedule?.toDate);
      const formattedScheduleName =
         `${editData?.site?.name || ""} (${shiftLabel})` +
         `${fromLabel && fromLabel !== "-" ? ` - ${fromLabel}` : ""}` +
         `${toLabel && toLabel !== "-" ? ` to ${toLabel}` : ""}`;

      setScheduleName(formattedScheduleName.trim());
      setActionType(null);
      setCheckInTime(formatSessionTime(editData.checkIn));
      setCheckOutTime(formatSessionTime(editData.checkOut));
      setPenaltyAmount("");
      setReason("");
      setErrors({});
      // eslint-disable-next-line react-hooks/exhaustive-deps -- reset from editData when modal opens
   }, [editData, open, companyTimezone]);

   const handleActionTypeChange = (value: string) => {
      if (!value) {
         setActionType(null);
         setPenaltyAmount("");
         return;
      }

      const nextAction = Number(value) as ManualEntryActionType;
      setActionType(nextAction);
      setErrors((prev) => ({ ...prev, reason: undefined, penaltyAmount: undefined }));
      if (nextAction === ManualEntryActionType.ABSENT) {
         setCheckInTime("");
         setCheckOutTime("");
         setErrors((prev) => ({ ...prev, checkInTime: undefined, checkOutTime: undefined }));
      } else if (!checkInTime && !checkOutTime) {
         setCheckInTime(formatSessionTime(editData?.checkIn));
         setCheckOutTime(formatSessionTime(editData?.checkOut));
      }
      if (nextAction !== ManualEntryActionType.PENALTY_DEDUCTION) {
         setPenaltyAmount("");
      }
   };

   const handleClose = () => {
      close();
      setBtnLoading(false);
   };

   useHeadlessDialogEscapeClose(open, handleClose);

   const invalidateLists = () => {
      queryClient.invalidateQueries(["attendance-list"]);
      queryClient.invalidateQueries(["manual-entry-list"]);
      queryClient.invalidateQueries(["manual-entry-shift-context"]);
   };

   const submitTimeOnlyUpdate = async () => {
      if (!editData?._id || !scheduleDayYmd) return;

      const date = convertToEnglishNumerals(scheduleDayYmd, lng);
      const updates: UpdateManualAttendancePayload[] = [];

      if (checkInTime.trim()) {
         updates.push({
            attendanceId: editData._id,
            type: 1,
            time: checkInTime.trim(),
            date,
         });
      }
      if (checkOutTime.trim()) {
         updates.push({
            attendanceId: editData._id,
            type: 2,
            time: checkOutTime.trim(),
            date,
         });
      }

      if (!updates.length) {
         setErrors({
            form:
               t("attendance.At_least_one_time_required") ||
               "At least one time is required",
         });
         return;
      }

      // Prefer updating the field the user opened first, then the other if present.
      const ordered = [...updates].sort((a, b) => {
         if (a.type === editData.type) return -1;
         if (b.type === editData.type) return 1;
         return a.type - b.type;
      });

      setBtnLoading(true);
      try {
         let lastMessage = "";
         for (const payload of ordered) {
            const response = await updateManualAttendance(payload);
            if (response?.status === 2) {
               handleApiError(response);
               return;
            }
            lastMessage = response?.message || lastMessage;
         }
         toast.success(lastMessage || t("common.success"));
         invalidateLists();
         handleClose();
      } finally {
         setBtnLoading(false);
      }
   };

   const handleSubmit = async () => {
      if (!editData?._id) return;

      if (!isSiteUser && hasPendingManualEntry && hasActionSelected) {
         setErrors({
            form: t("attendance.manual_entry_site_pending_blocks_company"),
         });
         return;
      }

      const nextErrors: FormErrors = {};

      if (timesRequired) {
         if (!checkInTime.trim()) {
            nextErrors.checkInTime = t("attendance.check_in_time_required");
         }
         if (!checkOutTime.trim()) {
            nextErrors.checkOutTime = t("attendance.check_out_time_required");
         }
      } else if (!hasActionSelected) {
         const primaryMissing = isCheckIn ? !checkInTime.trim() : !checkOutTime.trim();
         if (primaryMissing && !checkInTime.trim() && !checkOutTime.trim()) {
            nextErrors[isCheckIn ? "checkInTime" : "checkOutTime"] = isCheckIn
               ? t("attendance.check_in_time_required")
               : t("attendance.check_out_time_required");
         } else if (isCheckIn && !checkInTime.trim()) {
            nextErrors.checkInTime = t("attendance.check_in_time_required");
         } else if (!isCheckIn && !checkOutTime.trim()) {
            nextErrors.checkOutTime = t("attendance.check_out_time_required");
         }
      }

      if (showPenaltyAmount) {
         const amount = penaltyAmount.trim();
         if (!amount) {
            nextErrors.penaltyAmount = t("attendance.approval_penalty_amount_required");
         } else if (!isPenaltyAmountFormatValid(amount)) {
            nextErrors.penaltyAmount = t("attendance.approval_penalty_amount_format");
         } else if (Number(amount) <= 0) {
            nextErrors.penaltyAmount = t("attendance.approval_penalty_amount_positive");
         }
      }

      if (showReason && !reason.trim()) {
         nextErrors.reason = t("attendance.manual_entry_reason_required");
      }

      if (Object.keys(nextErrors).length > 0) {
         setErrors(nextErrors);
         return;
      }

      setErrors({});

      if (!hasActionSelected) {
         if (isSiteUser) {
            const confirmed = await Swal.fire({
               title: isCheckIn
                  ? t("attendance.edit_check_in")
                  : t("attendance.edit_check_out"),
               text: t("attendance.manual_entry_edit_session_confirm_text"),
               icon: "warning",
               showCancelButton: true,
               confirmButtonText: t("common.yes"),
               cancelButtonText: t("common.cancel"),
            });
            if (!confirmed.isConfirmed) return;
         }
         await submitTimeOnlyUpdate();
         return;
      }

      if (!editData.guard?._id || !editData.schedule?._id || !scheduleDayYmd) {
         setErrors({ form: t("common.something_went_wrong") || "Something went wrong" });
         return;
      }

      setBtnLoading(true);
      try {
         const payload: CreateManualEntryPayload = {
            guardId: editData.guard._id,
            schedulingId: editData.schedule._id,
            date: convertToEnglishNumerals(scheduleDayYmd, lng),
            actionType,
            reason: reason.trim(),
            attendanceId: editData._id,
         };

         if (timesRequired) {
            payload.checkInTime = checkInTime.trim();
            payload.checkOutTime = checkOutTime.trim();
         }

         if (showPenaltyAmount) {
            payload.penaltyAmount = Number(penaltyAmount.trim());
         }

         const response = isSiteUser
            ? await createManualEntryRequest(payload)
            : await applyManualEntry(payload);

         if (response?.status === 2) {
            handleApiError(response);
            return;
         }

         toast.success(response?.message || t("attendance.manual_entry_success"));
         invalidateLists();
         handleClose();
      } finally {
         setBtnLoading(false);
      }
   };

   return (
      <Dialog open={open} onOpenChange={(value) => !value && handleClose()}>
         <DialogContent className={dialogClass}>
            <DialogHeader className="shrink-0 border-b border-border px-4 py-3 sm:px-6">
               <DialogTitle className="pr-8 text-left break-words">
                  {isCheckIn
                     ? t("attendance.edit_check_in")
                     : t("attendance.edit_check_out")}
               </DialogTitle>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:pt-5 space-y-5">
               {errors.form && <p className="text-sm text-red-500">{errors.form}</p>}

               <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 min-w-0">
                     <Label>{t("attendance.guard_name")}</Label>
                     <div className="flex h-10 w-full min-w-0 items-center rounded-md border border-input bg-muted/30 px-3 py-2">
                        <TableTruncatedCell value={editData?.guard?.name} />
                     </div>
                  </div>
                  <div className="space-y-1.5">
                     <Label>{t("attendance.approval_shift_date")}</Label>
                     <Input
                        value={
                           editData?.date
                              ? formatDateInTimezone(editData.date, resolvedTimezone, "DD/MM/YYYY")
                              : "-"
                        }
                        readOnly
                     />
                  </div>
                  <div className="space-y-1.5 min-w-0 sm:col-span-2">
                     <Label>{t("attendance.schedule")}</Label>
                     <div className="flex h-10 w-full min-w-0 items-center rounded-md border border-input bg-muted/30 px-3 py-2">
                        <TableTruncatedCell value={scheduleName} />
                     </div>
                  </div>
               </div>

               {showTimes && (
                  <div className="space-y-3">
                     <Label className="text-base font-semibold">
                        {t("attendance.manual_entry_check_in_out_time")}
                     </Label>
                     <p className="text-xs text-muted-foreground">
                        {t("attendance.manual_entry_time_window_hint")}
                     </p>
                     <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                           <Label>
                              {t("attendance.check_in")}
                              {(timesRequired || isCheckIn) && (
                                 <span className="text-red-600"> *</span>
                              )}
                           </Label>
                           <TimeInput
                              value={checkInTime}
                              onChange={(value) => {
                                 setCheckInTime(value);
                                 if (errors.checkInTime) {
                                    setErrors((prev) => ({ ...prev, checkInTime: undefined }));
                                 }
                              }}
                              placeholder={t("attendance.select_time") || "Select Time"}
                              t={t}
                              lng={lng}
                           />
                           {errors.checkInTime && (
                              <p className="text-sm text-red-500">{errors.checkInTime}</p>
                           )}
                        </div>
                        <div className="space-y-1.5">
                           <Label>
                              {t("attendance.check_out")}
                              {(timesRequired || !isCheckIn) && (
                                 <span className="text-red-600"> *</span>
                              )}
                           </Label>
                           <TimeInput
                              value={checkOutTime}
                              onChange={(value) => {
                                 setCheckOutTime(value);
                                 if (errors.checkOutTime) {
                                    setErrors((prev) => ({ ...prev, checkOutTime: undefined }));
                                 }
                              }}
                              placeholder={t("attendance.select_time") || "Select Time"}
                              t={t}
                              lng={lng}
                           />
                           {errors.checkOutTime && (
                              <p className="text-sm text-red-500">{errors.checkOutTime}</p>
                           )}
                        </div>
                     </div>
                  </div>
               )}

               {!hideManualEntryActions && (
                  <div className="space-y-3">
                     <Label className="text-base font-semibold">
                        {t("attendance.manual_entry_action")}
                     </Label>
                     <RadioGroup
                        value={actionType != null ? String(actionType) : ""}
                        onValueChange={handleActionTypeChange}
                        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                     >
                        {actionOptions.map(({ value, id, labelKey, Icon }) => {
                           const isSelected = actionType === value;
                           return (
                              <label
                                 key={value}
                                 htmlFor={id}
                                 className={cn(
                                    "flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition-colors",
                                    isSelected
                                       ? "border-primary bg-muted/30"
                                       : "border-border bg-card hover:bg-muted/10"
                                 )}
                              >
                                 <RadioGroupItem value={String(value)} id={id} className="shrink-0" />
                                 <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/50">
                                    <Icon className="size-4 text-foreground" />
                                 </div>
                                 <span className="min-w-0 flex-1 text-sm font-semibold leading-snug break-words">
                                    {t(labelKey)}
                                 </span>
                              </label>
                           );
                        })}
                     </RadioGroup>
                  </div>
               )}

               {showPenaltyAmount && (
                  <div className="space-y-1.5">
                     <Label htmlFor="editTimePenaltyAmount">
                        {t("attendance.approval_penalty_amount")}{" "}
                        <span className="text-red-600">*</span>
                     </Label>
                     <PenaltyAmountInput
                        id="editTimePenaltyAmount"
                        placeholder={t("attendance.approval_enter_penalty_amount")}
                        value={penaltyAmount}
                        onChange={(event) => {
                           setPenaltyAmount(sanitizePenaltyAmountInput(event.target.value));
                           if (errors.penaltyAmount) {
                              setErrors((prev) => ({ ...prev, penaltyAmount: undefined }));
                           }
                        }}
                     />
                     {errors.penaltyAmount && (
                        <p className="text-sm text-red-500">{errors.penaltyAmount}</p>
                     )}
                  </div>
               )}

               {showReason && (
                  <div className="space-y-1.5">
                     <Label htmlFor="editTimeReason">
                        {t("leave.enter_reason")} <span className="text-red-600">*</span>
                     </Label>
                     <Input
                        id="editTimeReason"
                        value={reason}
                        onChange={(e) => {
                           setReason(e.target.value);
                           if (errors.reason) {
                              setErrors((prev) => ({ ...prev, reason: undefined }));
                           }
                        }}
                        placeholder={t("leave.enter_reason")}
                     />
                     {errors.reason && (
                        <p className="text-sm text-red-500">{errors.reason}</p>
                     )}
                  </div>
               )}
            </div>

            <div className="shrink-0 border-t border-border px-4 py-3 sm:px-6">
               <Button
                  type="button"
                  disabled={btnLoading}
                  className="h-11 w-full gap-1.5"
                  onClick={handleSubmit}
               >
                  {btnLoading ? (
                     <Loader className="h-4 w-4 animate-spin" />
                  ) : hasActionSelected && isSiteUser ? (
                     t("attendance.manual_entry_submit_request")
                  ) : (
                     t("common.save")
                  )}
               </Button>
            </div>
         </DialogContent>
      </Dialog>
   );
};

export default AttendanceUpdateModal;
