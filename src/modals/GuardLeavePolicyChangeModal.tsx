"use client";

import { FC, useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader } from "lucide-react";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { handleApiError } from "@/lib/validation";
import {
    confirmGuardLeavePolicyChange,
    LeavePolicySummaryItem,
    PolicyChangePreview,
} from "@/actions/guardLeavePolicyAction";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";

interface Props {
    open: boolean;
    close: () => void;
    guardId: string;
    preview: PolicyChangePreview | null;
    t: (key: string, options?: Record<string, unknown>) => string;
    onConfirmed: (newPolicyId: string) => void;
}

const formatBalance = (item: LeavePolicySummaryItem) => `${item.remaining}/${item.allocated}`;

const GuardLeavePolicyChangeModal: FC<Props> = ({ open, close, guardId, preview, t, onConfirmed }) => {
    const [allocations, setAllocations] = useState<Record<string, number>>({});
    const [btnLoading, setBtnLoading] = useState(false);

    const removedLeaveTypes = useMemo(() => {
        if (!preview) return [];
        return preview.oldLeaveSummary.filter(
            (old) => !preview.newLeaveSummary.some((item) => item.leaveCode === old.leaveCode)
        );
    }, [preview]);

    useEffect(() => {
        if (preview?.newLeaveSummary) {
            const initial: Record<string, number> = {};
            preview.newLeaveSummary.forEach((item) => {
                initial[item.leaveCode] = item.allocated;
            });
            setAllocations(initial);
        }
    }, [preview]);

    const { mutateAsync: confirmChange } = useMutation(
        async () => {
            if (!preview) return null;
            return confirmGuardLeavePolicyChange(guardId, {
                newPolicyId: preview.newPolicyId,
                leaveBalanceOverrides: Object.entries(allocations).map(([leaveCode, allocatedDays]) => ({
                    leaveCode,
                    allocatedDays: Number(allocatedDays),
                })),
            });
        },
        {
            onSuccess: (response) => {
                if (response?.status === 2) {
                    handleApiError(response);
                } else {
                    toast.success(response?.message || t("guard_module.leave_policy_change_success"));
                    onConfirmed(preview!.newPolicyId);
                    handleClose();
                }
                setBtnLoading(false);
            },
            onError: () => setBtnLoading(false),
        }
    );

    const handleClose = () => {
        close();
        setBtnLoading(false);
    };

    useHeadlessDialogEscapeClose(open, handleClose);

    const handleConfirm = async () => {
        if (preview?.newLeaveSummary) {
            for (const item of preview.newLeaveSummary) {
                const enteredVal = allocations[item.leaveCode] ?? item.allocated;
                if (enteredVal > item.allocated) {
                    toast.error(
                        t("guard_module.allocated_days_exceed_max", {
                            leaveName: item.leaveName,
                            maxDays: item.allocated,
                        }) || `Allocated days for ${item.leaveName} cannot exceed the maximum allowed (${item.allocated} days).`
                    );
                    return;
                }
            }
        }

        setBtnLoading(true);
        try {
            await confirmChange();
        } catch {
            setBtnLoading(false);
        }
    };

    if (!preview) return null;

    return (
        <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{t("guard_module.leave_policy_change_title")}</DialogTitle>
                </DialogHeader>
                <div className="px-6 py-4 space-y-4">
                    <p className="text-sm text-muted-foreground">
                        {t("guard_module.leave_policy_change_desc", { policyName: preview.newPolicyName })}
                    </p>

                    <div className="space-y-4">
                    <div className="rounded-md border overflow-hidden">
                        <div className="px-4 py-2 border-b bg-muted/40">
                            <h4 className="text-sm font-medium">{t("guard_module.current_leave_summary")}</h4>
                        </div>

                        {preview.oldLeaveSummary.length === 0 ? (
                            <p className="p-4 text-sm text-muted-foreground">{t("guard_module.no_leave_balances")}</p>
                        ) : (
                            <>
                                <div className="grid grid-cols-[1fr_6rem_7rem] gap-3 px-4 py-2 text-xs font-medium text-muted-foreground border-b">
                                    <span>{t("leave.leave_type")}</span>
                                    <span className="text-right">{t("guard_module.taken")}</span>
                                    <span className="text-right">{t("guard_module.remaining_allocated")}</span>
                                </div>

                                {preview.oldLeaveSummary.map((item) => (
                                    <div
                                        key={`current-${item.leaveCode}`}
                                        className="grid grid-cols-[1fr_6rem_7rem] gap-3 items-center px-4 py-3 text-sm border-b last:border-b-0"
                                    >
                                        <div>
                                            <p className="font-medium">{item.leaveName}</p>
                                            <p className="text-xs text-muted-foreground">{item.leaveCode}</p>
                                        </div>
                                        <div className="text-right tabular-nums">{item.taken}</div>
                                        <div className="text-right tabular-nums">{formatBalance(item)}</div>
                                    </div>
                                ))}
                            </>
                        )}
                    </div>

                    <div className="rounded-md border overflow-hidden">
                        <div className="px-4 py-2 border-b bg-muted/40">
                            <h4 className="text-sm font-medium">{t("guard_module.new_leave_summary")}</h4>
                        </div>

                        {preview.newLeaveSummary.length === 0 ? (
                            <p className="p-4 text-sm text-muted-foreground">{t("guard_module.no_leave_balances")}</p>
                        ) : (
                            <>
                                <div className="grid grid-cols-[1fr_10rem] gap-3 px-4 py-2 text-xs font-medium text-muted-foreground border-b">
                                    <span>{t("leave.leave_type")}</span>
                                    <span>{t("guard_module.allocated_days")}</span>
                                </div>

                                {preview.newLeaveSummary.map((item) => (
                                    <div
                                        key={item.leaveCode}
                                        className="grid grid-cols-[1fr_10rem] gap-3 items-center px-4 py-3 text-sm border-b last:border-b-0"
                                    >
                                        <div>
                                            <p className="font-medium">{item.leaveName}</p>
                                            <p className="text-xs text-muted-foreground">{item.leaveCode}</p>
                                        </div>

                                        <Input
                                            type="number"
                                            min={0}
                                            max={item.allocated}
                                            step={0.5}
                                            className="h-9"
                                            value={allocations[item.leaveCode] ?? item.allocated}
                                            onChange={(e) =>
                                                setAllocations((prev) => ({
                                                    ...prev,
                                                    [item.leaveCode]: Number(e.target.value),
                                                }))
                                            }
                                        />
                                    </div>
                                ))}
                            </>
                        )}
                    </div>

                    {removedLeaveTypes.length > 0 && (
                        <div className="rounded-md border overflow-hidden">
                            <div className="px-4 py-2 border-b bg-muted/40">
                                <h4 className="text-sm font-medium">{t("guard_module.removed_from_new_policy")}</h4>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    {t("guard_module.removed_from_new_policy_desc")}
                                </p>
                            </div>

                            <div className="grid grid-cols-[1fr_6rem_7rem] gap-3 px-4 py-2 text-xs font-medium text-muted-foreground border-b">
                                <span>{t("leave.leave_type")}</span>
                                <span className="text-right">{t("guard_module.taken")}</span>
                                <span className="text-right">{t("guard_module.remaining_allocated")}</span>
                            </div>

                            {removedLeaveTypes.map((old) => (
                                <div
                                    key={`old-only-${old.leaveCode}`}
                                    className="grid grid-cols-[1fr_6rem_7rem] gap-3 items-center px-4 py-3 text-sm border-b last:border-b-0"
                                >
                                    <div>
                                        <p className="font-medium">{old.leaveName}</p>
                                        <p className="text-xs text-muted-foreground">{old.leaveCode}</p>
                                    </div>
                                    <div className="text-right tabular-nums">{old.taken}</div>
                                    <div className="text-right tabular-nums">{formatBalance(old)}</div>
                                </div>
                            ))}
                        </div>
                    )}
                    </div>
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                    <Button type="button" variant="outline" onClick={handleClose} disabled={btnLoading}>
                        {t("common.cancel")}
                    </Button>
                    <Button type="button" onClick={handleConfirm} disabled={btnLoading}>
                        {btnLoading ? <Loader className="w-4 h-4 animate-spin" /> : t("guard_module.confirm_policy_change")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default GuardLeavePolicyChangeModal;
