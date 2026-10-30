"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import TimeInput from "@/components/ui/TimeInput";
import type { AttendanceData } from "@/components/common/attendance/AttendanceListItem";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import {
    applyManualEntry,
    createManualAttendanceTimes,
    createManualEntryRequest,
    manualEntryShiftContext,
    type CreateManualEntryPayload,
    type CreateManualAttendanceTimesPayload,
    type ManualEntryShiftContextPayload,
} from "@/actions/manualEntryAction";
import { ManualEntryActionType, UserType } from "@/actions/clientCommon";
import AttendanceApprovalExistingActionsSection from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsSection";
import ManualEntryShiftRequestsPanel from "@/components/common/manual-entry/ManualEntryShiftRequestsPanel";
import { PenaltyAmountInput } from "@/components/common/penalty/PenaltyAmountInput";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { sanitizePenaltyAmountInput, isPenaltyAmountFormatValid } from "@/helpers/penaltyAmountInputHelper";
import { attendanceDayHasPendingManualEntry } from "@/helpers/attendanceManualApprovalHelper";
import { formatShiftLabelWithTimes } from "@/helpers/shiftNameHelper";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { cn } from "@/lib/utils";
import { handleApiError } from "@/lib/validation";
import { convertToEnglishNumerals } from "@/utils/numeralUtils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CalendarClock, Banknote, Loader, UserX } from "lucide-react";
import moment from "moment";
import { FC, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import {
    SIDEBAR_PENDING_COUNTS_QUERY_KEY,
    MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY,
} from "@/hooks/useSidebarPendingCounts";

interface Props {
    open: boolean;
    close: () => void;
    editData: AttendanceData | null;
    companyTimezone?: string;
    t: (key: string, options?: Record<string, unknown>) => string;
    lng: string;
}

const dialogClass =
    "flex w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 max-h-[min(92dvh,100%)] sm:w-full top-[max(1rem,50%-46dvh)] translate-y-0 sm:top-[50%] sm:translate-y-[-50%]";

const actionOptions = [
    {
        value: ManualEntryActionType.PENALTY_DEDUCTION,
        id: "manual-penalty",
        labelKey: "attendance.approval_reject_penalty_deduction",
        Icon: Banknote,
    },
    {
        value: ManualEntryActionType.HALF_DAY,
        id: "manual-half-day",
        labelKey: "attendance.manual_entry_half_day",
        Icon: CalendarClock,
    },
    {
        value: ManualEntryActionType.ABSENT,
        id: "manual-absent",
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

const ManualEntryCreateModal: FC<Props> = ({ open, close, editData, companyTimezone = "", t, lng }) => {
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
    const isAbsent = actionType === ManualEntryActionType.ABSENT;
    const hasActionSelected = actionType != null;
    const showTimes = !isAbsent;
    const timesRequired = !isAbsent;
    const showPenaltyAmount = actionType === ManualEntryActionType.PENALTY_DEDUCTION;
    const showReason = hasActionSelected;
    const hasPendingManualEntry = attendanceDayHasPendingManualEntry(editData);
    const hasAppliedManualEntry = editData?.hasManualEntryAction === true;
    const hideManualEntryActions = !isSiteUser && hasPendingManualEntry;

    const resolvedTimezone = companyTimezone || moment.tz.guess();

    const scheduleDayYmd = useMemo(() => {
        if (!editData?.date) return "";
        return formatDateInTimezone(editData.date, resolvedTimezone, "YYYY-MM-DD");
    }, [editData?.date, resolvedTimezone]);

    const shiftContextQueryKey = useMemo(() => {
        if (!editData?.guard?._id || !editData?.schedule?._id || !scheduleDayYmd) {
            return null;
        }

        return [
            "manual-entry-shift-context",
            editData.guard._id,
            editData.schedule._id,
            scheduleDayYmd,
        ] as const;
    }, [editData, scheduleDayYmd]);

    const { data: shiftContext, isLoading: isShiftContextLoading } = useQuery(
        shiftContextQueryKey ?? ["manual-entry-shift-context", "idle"],
        async () => {
            if (!shiftContextQueryKey || !editData?.guard?._id || !editData?.schedule?._id || !scheduleDayYmd) {
                return null;
            }

            const response = await manualEntryShiftContext({
                guardId: editData.guard._id,
                schedulingId: editData.schedule._id,
                date: convertToEnglishNumerals(scheduleDayYmd, lng),
            });

            if (response?.status === 2) {
                return null;
            }

            return (response?.data?.shiftContext as ManualEntryShiftContextPayload | null) ?? null;
        },
        {
            enabled: open && Boolean(shiftContextQueryKey),
            staleTime: 30_000,
        }
    );

    const hasSameDayRequests = (shiftContext?.dayRequests?.length ?? 0) > 0;

    useEffect(() => {
        if (!editData) return;
        const shiftLabel = formatShiftLabelWithTimes(editData?.shifting);
        const formatScheduleDay = (value?: string) =>
            value ? formatDateInTimezone(value, resolvedTimezone, "DD/MM/YYYY") : "";
        const fromLabel = formatScheduleDay(editData?.schedule?.fromDate);
        const toLabel = formatScheduleDay(editData?.schedule?.toDate);
        const formattedScheduleName =
            `${editData?.site?.name || ""} (${shiftLabel})` +
            `${fromLabel && fromLabel !== "-" ? ` - ${fromLabel}` : ""}` +
            `${toLabel && toLabel !== "-" ? ` to ${toLabel}` : ""}`;
        setScheduleName(formattedScheduleName);
        setActionType(null);
        setCheckInTime("");
        setCheckOutTime("");
        setPenaltyAmount("");
        setReason("");
        setErrors({});
    }, [editData, open, resolvedTimezone]);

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

    const handleSubmit = async () => {
        if (!editData?.guard?._id || !editData?.schedule?._id || !scheduleDayYmd) return;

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
        setBtnLoading(true);
        try {
            if (actionType == null) {
                const timesPayload: CreateManualAttendanceTimesPayload = {
                    guardId: editData.guard._id,
                    schedulingId: editData.schedule._id,
                    date: convertToEnglishNumerals(scheduleDayYmd, lng),
                    checkInTime: checkInTime.trim(),
                    checkOutTime: checkOutTime.trim(),
                };

                const response = await createManualAttendanceTimes(timesPayload);
                if (response?.status === 2) {
                    handleApiError(response);
                    return;
                }

                toast.success(
                    response?.message || t("attendance.manual_attendance_created_successfully")
                );
                queryClient.invalidateQueries(["attendance-list"]);
                queryClient.invalidateQueries(["manual-entry-list"]);
                queryClient.invalidateQueries(["manual-entry-shift-context"]);
                queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                queryClient.invalidateQueries([MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY]);
                handleClose();
                return;
            }

            const payload: CreateManualEntryPayload = {
                guardId: editData.guard._id,
                schedulingId: editData.schedule._id,
                date: convertToEnglishNumerals(scheduleDayYmd, lng),
                actionType,
                reason: reason.trim(),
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
            queryClient.invalidateQueries(["attendance-list"]);
            queryClient.invalidateQueries(["manual-entry-list"]);
            queryClient.invalidateQueries(["manual-entry-shift-context"]);
            queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
            queryClient.invalidateQueries([MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY]);
            handleClose();
        } finally {
            setBtnLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(value) => !value && handleClose()}>
            <DialogContent className={dialogClass}>
                <DialogHeader className="shrink-0">
                    <DialogTitle className="pr-8 text-left break-words">
                        {t("attendance.manual_entry_title")}
                    </DialogTitle>
                </DialogHeader>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:pt-5 space-y-5">
                    {hasPendingManualEntry && isSiteUser && (
                        <p className="rounded-lg border border-amber-500/50 bg-amber-50/40 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
                            {t("attendance.manual_entry_pending_site_can_add_more")}
                        </p>
                    )}
                    {hasAppliedManualEntry && !hasPendingManualEntry && isSiteUser && (
                        <p className="rounded-lg border border-amber-500/50 bg-amber-50/40 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
                            {t("attendance.manual_entry_latest_action_finalizes")}
                        </p>
                    )}
                    {hasAppliedManualEntry && !hasPendingManualEntry && !isSiteUser && (
                        <p className="rounded-lg border border-amber-500/50 bg-amber-50/40 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
                            {t("attendance.manual_entry_applied_company_can_replace")}
                        </p>
                    )}
                    {errors.form && (
                        <p className="text-sm text-red-500">{errors.form}</p>
                    )}

                    <AttendanceApprovalExistingActionsSection
                        key={
                            shiftContextQueryKey
                                ? shiftContextQueryKey.join(":")
                                : "manual-entry-attendance-selfie"
                        }
                        isLoading={isShiftContextLoading}
                        shiftContext={shiftContext?.attendanceShiftContext ?? null}
                        companyTimezone={companyTimezone || resolvedTimezone}
                        guardNameFallback={editData?.guard?.name}
                        t={t}
                        variant="highlight"
                        collapsible
                        defaultOpen={false}
                    />

                    {!isShiftContextLoading && hasSameDayRequests && shiftContext && (
                        <ManualEntryShiftRequestsPanel
                            shiftContext={shiftContext}
                            companyTimezone={companyTimezone}
                            guardNameFallback={editData?.guard?.name}
                            t={t}
                            helpTextKey="attendance.manual_entry_same_day_requests_create_help"
                            collapsible
                            defaultOpen={false}
                        />
                    )}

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
                                        {t("attendance.check_in")}{" "}
                                        <span className="text-red-600">*</span>
                                    </Label>
                                    <TimeInput
                                        value={checkInTime}
                                        onChange={(value) => {
                                            setCheckInTime(value);
                                            if (errors.checkInTime) {
                                                setErrors((prev) => ({ ...prev, checkInTime: undefined }));
                                            }
                                        }}
                                        t={t}
                                        lng={lng}
                                    />
                                    {errors.checkInTime && (
                                        <p className="text-sm text-red-500">{errors.checkInTime}</p>
                                    )}
                                </div>
                                <div className="space-y-1.5">
                                    <Label>
                                        {t("attendance.check_out")}{" "}
                                        <span className="text-red-600">*</span>
                                    </Label>
                                    <TimeInput
                                        value={checkOutTime}
                                        onChange={(value) => {
                                            setCheckOutTime(value);
                                            if (errors.checkOutTime) {
                                                setErrors((prev) => ({ ...prev, checkOutTime: undefined }));
                                            }
                                        }}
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
                            <Label htmlFor="manualEntryPenaltyAmount">
                                {t("attendance.approval_penalty_amount")}{" "}
                                <span className="text-red-600">*</span>
                            </Label>
                            <PenaltyAmountInput
                                id="manualEntryPenaltyAmount"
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
                            <Label htmlFor="manualEntryReason">
                                {t("leave.enter_reason")}{" "}
                                <span className="text-red-600">*</span>
                            </Label>
                            <Input
                                id="manualEntryReason"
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

                <div className="shrink-0 border-t border-border px-4 py-4 sm:px-6">
                    <Button
                        type="button"
                        disabled={btnLoading}
                        className="h-11 w-full"
                        onClick={handleSubmit}
                    >
                        {btnLoading ? (
                            <Loader className="w-4 h-4 animate-spin" />
                        ) : isSiteUser ? (
                            t("attendance.manual_entry_submit_request")
                        ) : (
                            t("site.submit")
                        )}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ManualEntryCreateModal;
