"use client";

import { approveManualEntryRequest, type ManualEntryRequestPayload } from "@/actions/manualEntryAction";
import { ManualEntryActionType } from "@/actions/clientCommon";
import ManualEntryShiftDetailSections from "@/components/common/manual-entry/ManualEntryShiftDetailSections";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import TimeInput from "@/components/ui/TimeInput";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import {
    formatManualEntryActionSummary,
    formatManualEntrySessionTime,
    formatManualEntryRequestTime,
    formatManualEntryShiftTime,
} from "@/helpers/manualEntryShiftHelper";
import { sanitizePenaltyAmountInput, isPenaltyAmountFormatValid, isPenaltyAmountWithinRange } from "@/helpers/penaltyAmountInputHelper";
import { PenaltyAmountInput } from "@/components/common/penalty/PenaltyAmountInput";
import { cn } from "@/lib/utils";
import { handleApiError } from "@/lib/validation";
import { CalendarClock, Banknote, Loader, UserX } from "lucide-react";
import { FC, useEffect, useState } from "react";
import { useQuery } from "react-query";
import { useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { loadManualEntryDetailExtras } from "@/helpers/manualEntryActionUiHelper";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";

interface Props {
    open: boolean;
    close: () => void;
    editData: ManualEntryRequestPayload | null;
    companyTimezone?: string;
    t: (key: string) => string;
    lng: string;
}

const dialogClass =
    "flex w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 max-h-[min(92dvh,100%)] sm:w-full top-[max(1rem,50%-46dvh)] translate-y-0 sm:top-[50%] sm:translate-y-[-50%]";

const actionOptions = [
    {
        value: ManualEntryActionType.PENALTY_DEDUCTION,
        id: "approve-manual-penalty",
        labelKey: "attendance.approval_reject_penalty_deduction",
        Icon: Banknote,
    },
    {
        value: ManualEntryActionType.HALF_DAY,
        id: "approve-manual-half-day",
        labelKey: "attendance.manual_entry_half_day",
        Icon: CalendarClock,
    },
    {
        value: ManualEntryActionType.ABSENT,
        id: "approve-manual-absent",
        labelKey: "attendance.manual_entry_absent",
        Icon: UserX,
    },
] as const;

const ManualEntryApproveModal: FC<Props> = ({
    open,
    close,
    editData,
    companyTimezone = "",
    t,
    lng,
}) => {
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const [appliedActionType, setAppliedActionType] = useState<ManualEntryActionType>(
        ManualEntryActionType.PENALTY_DEDUCTION
    );
    const [checkInTime, setCheckInTime] = useState("");
    const [checkOutTime, setCheckOutTime] = useState("");
    const [penaltyAmount, setPenaltyAmount] = useState("");

    const isDeleteRequest = editData?.actionType === ManualEntryActionType.DELETE_ATTENDANCE;
    const isEditRequest = editData?.actionType === ManualEntryActionType.EDIT_ATTENDANCE;
    const isSimpleApproveRequest = isDeleteRequest || isEditRequest;
    const showTimes = !isSimpleApproveRequest && appliedActionType !== ManualEntryActionType.ABSENT;
    const showPenaltyAmount =
        !isSimpleApproveRequest && appliedActionType === ManualEntryActionType.PENALTY_DEDUCTION;

    const { data: detailExtras } = useQuery(
        ["manual-entry-detail-extras", editData?._id],
        () => loadManualEntryDetailExtras(String(editData?._id)),
        {
            enabled: open && Boolean(editData?._id),
            staleTime: 30_000,
        }
    );

    useEffect(() => {
        if (!editData || !open) return;

        const initialAction =
            editData.actionType === ManualEntryActionType.DELETE_ATTENDANCE ||
            editData.actionType === ManualEntryActionType.EDIT_ATTENDANCE
                ? ManualEntryActionType.ABSENT
                : editData.actionType ?? ManualEntryActionType.PENALTY_DEDUCTION;

        setAppliedActionType(initialAction);
        setCheckInTime(editData.checkInTime?.trim() || "");
        setCheckOutTime(editData.checkOutTime?.trim() || "");
        setPenaltyAmount(
            editData.penaltyAmount != null && editData.penaltyAmount > 0
                ? String(editData.penaltyAmount)
                : ""
        );
    }, [editData, open]);

    const handleClose = () => {
        close();
        setBtnLoading(false);
    };

    useHeadlessDialogEscapeClose(open, handleClose);

    const handleApprove = async () => {
        if (!editData?._id) return;

        if (!isSimpleApproveRequest) {
            if (showTimes && (!checkInTime.trim() || !checkOutTime.trim())) {
                toast.error(t("attendance.At_least_one_time_required"));
                return;
            }

            if (showPenaltyAmount) {
                const amount = penaltyAmount.trim();
                if (!amount) {
                    toast.error(t("attendance.approval_penalty_amount_required"));
                    return;
                }
                if (!isPenaltyAmountFormatValid(amount)) {
                    toast.error(t("attendance.approval_penalty_amount_format"));
                    return;
                }
                if (Number(amount) <= 0) {
                    toast.error(t("attendance.approval_penalty_amount_positive"));
                    return;
                }
                if (!isPenaltyAmountWithinRange(amount)) {
                    toast.error(t("attendance.approval_penalty_amount_max"));
                    return;
                }
            }
        }

        setBtnLoading(true);
        try {
            const response = await approveManualEntryRequest(
                isSimpleApproveRequest
                    ? { requestId: editData._id }
                    : {
                          requestId: editData._id,
                          appliedActionType,
                          appliedCheckInTime: showTimes ? checkInTime.trim() : undefined,
                          appliedCheckOutTime: showTimes ? checkOutTime.trim() : undefined,
                          appliedPenaltyAmount: showPenaltyAmount
                              ? Number(penaltyAmount.trim())
                              : undefined,
                      }
            );

            if (response?.status === 2) {
                handleApiError(response);
                return;
            }

            toast.success(response?.message || t("attendance.manual_entry_success"));
            queryClient.invalidateQueries(["manual-entry-list"]);
            queryClient.invalidateQueries(["attendance-list"]);
            queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
            handleClose();
        } finally {
            setBtnLoading(false);
        }
    };

    const siteRequestedSummary = formatManualEntryActionSummary(t, editData?.actionType, {
        checkInTime: editData?.checkInTime,
        checkOutTime: editData?.checkOutTime,
        penaltyAmount: editData?.penaltyAmount,
    });

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                if (!value) handleClose();
            }}
        >
            <DialogContent className={dialogClass}>
                <DialogHeader className="shrink-0">
                    <DialogTitle className="pr-8 text-left break-words">
                        {t("attendance.manual_entry_approve_title")}
                    </DialogTitle>
                </DialogHeader>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-4 px-4 py-4 sm:px-6 sm:pt-2">
                    <ManualEntryShiftDetailSections
                        shiftContext={detailExtras?.shiftContext}
                        shiftActionHistoryByRequest={detailExtras?.shiftActionHistoryByRequest}
                        currentRequestId={editData?._id}
                        companyTimezone={companyTimezone}
                        guardNameFallback={editData?.guard?.name}
                        panelVariant="highlight"
                        showActionHistory={false}
                        collapseRequestsPanel
                        requestsPanelDefaultOpen={false}
                        t={t}
                    />
                    <p className="text-sm text-muted-foreground break-words">
                        {isDeleteRequest
                            ? t("attendance.manual_entry_approve_delete_text")
                            : isEditRequest
                              ? t("attendance.manual_entry_approve_override_text")
                              : t("attendance.manual_entry_approve_override_text")}
                    </p>

                    <div className="rounded-lg border border-border bg-muted/20 p-4 text-sm space-y-2 min-w-0 overflow-hidden">
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">{t("attendance.guard_name")}</p>
                            <TableTruncatedCell value={editData?.guard?.name} />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">{t("site.site_name")}</p>
                            <TableTruncatedCell value={editData?.site?.name} />
                        </div>
                        <p>
                            <span className="font-medium">{t("attendance.approval_shift_date")}: </span>
                            {editData?.date
                                ? formatDateInTimezone(editData.date, companyTimezone)
                                : "-"}
                        </p>
                        <p>
                            <span className="font-medium">{t("attendance.manual_entry_shift_time")}: </span>
                            {formatManualEntryShiftTime(editData?.shift)}
                        </p>
                        {(isDeleteRequest || isEditRequest) && (
                            <p>
                                <span className="font-medium">{t("attendance.manual_entry_session_time")}: </span>
                                {isDeleteRequest
                                    ? formatManualEntrySessionTime(t, editData ?? {}, companyTimezone)
                                    : formatManualEntryRequestTime(
                                          editData?.actionType,
                                          editData?.checkInTime,
                                          editData?.checkOutTime
                                      )}
                            </p>
                        )}
                        <p>
                            <span className="font-medium">{t("attendance.manual_entry_site_action")}: </span>
                            {siteRequestedSummary}
                        </p>
                    </div>

                    {!isSimpleApproveRequest && (
                        <>
                            <div className="space-y-3">
                                <Label className="text-base font-semibold">
                                    {t("attendance.manual_entry_company_action")}{" "}
                                    <span className="text-red-600">*</span>
                                </Label>
                                <RadioGroup
                                    value={String(appliedActionType)}
                                    onValueChange={(value) =>
                                        setAppliedActionType(Number(value) as ManualEntryActionType)
                                    }
                                    className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                                >
                                    {actionOptions.map(({ value, id, labelKey, Icon }) => {
                                        const isSelected = appliedActionType === value;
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
                                                <RadioGroupItem
                                                    value={String(value)}
                                                    id={id}
                                                    className="shrink-0"
                                                />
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

                            {showTimes && (
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label>{t("attendance.check_in")}</Label>
                                        <TimeInput
                                            value={checkInTime}
                                            onChange={setCheckInTime}
                                            t={t}
                                            lng={lng}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>{t("attendance.check_out")}</Label>
                                        <TimeInput
                                            value={checkOutTime}
                                            onChange={setCheckOutTime}
                                            t={t}
                                            lng={lng}
                                        />
                                    </div>
                                </div>
                            )}

                            {showPenaltyAmount && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="approveManualEntryPenaltyAmount">
                                        {t("attendance.approval_penalty_amount")}{" "}
                                        <span className="text-red-600">*</span>
                                    </Label>
                                    <PenaltyAmountInput
                                        id="approveManualEntryPenaltyAmount"
                                        placeholder={t("attendance.approval_enter_penalty_amount")}
                                        value={penaltyAmount}
                                        onChange={(event) =>
                                            setPenaltyAmount(
                                                sanitizePenaltyAmountInput(event.target.value)
                                            )
                                        }
                                    />
                                </div>
                            )}
                        </>
                    )}
                </div>

                <div className="shrink-0 border-t border-border px-4 py-4 sm:px-6">
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleClose}
                            disabled={btnLoading}
                            className="h-11 w-full sm:w-auto"
                        >
                            {t("common.cancel")}
                        </Button>
                        <Button
                            type="button"
                            variant="default"
                            onClick={handleApprove}
                            disabled={btnLoading}
                            className="h-11 w-full sm:w-auto"
                        >
                            {btnLoading ? (
                                <Loader className="h-4 w-4 animate-spin" />
                            ) : (
                                t("general_module.approved")
                            )}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ManualEntryApproveModal;
