"use client";

import { Button } from "@/components/ui/button";
import { PenaltyAmountInput } from "@/components/common/penalty/PenaltyAmountInput";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useEffect, useState } from "react";
import { Loader } from "lucide-react";
import { APP_CURRENCY_SYMBOL } from "@/constants/currency";
import {
    getPenaltySalaryValidationError,
    PenaltySalaryLimit,
    sanitizePenaltyAmountInput,
} from "@/helpers/penaltyAmountInputHelper";
import { getPenaltySalaryLimitApi } from "@/actions/penaltyAction";

interface Props {
    open: boolean;
    close: () => void;
    sitePenaltyAmount: number;
    siteComment?: string | null;
    defaultCompanyPenaltyAmount?: number | null;
    employeeName?: string | null;
    guardId?: string | null;
    penaltyDate?: string | null;
    companyTimezone?: string;
    t: (key: string, options?: Record<string, unknown>) => string;
    onSubmit: (companyPenaltyAmount: number | null) => Promise<void>;
}

const ApprovePenaltyModal = ({
    open,
    close,
    sitePenaltyAmount,
    siteComment,
    defaultCompanyPenaltyAmount = null,
    employeeName,
    guardId,
    penaltyDate,
    t,
    onSubmit,
}: Props) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const [companyPenaltyAmount, setCompanyPenaltyAmount] = useState(
        defaultCompanyPenaltyAmount != null ? String(defaultCompanyPenaltyAmount) : ""
    );
    const [error, setError] = useState<string | null>(null);
    const [salaryLimit, setSalaryLimit] = useState<PenaltySalaryLimit | null>(null);
    const [limitLoading, setLimitLoading] = useState(false);

    useEffect(() => {
        if (!open) return;
        setCompanyPenaltyAmount(defaultCompanyPenaltyAmount != null ? String(defaultCompanyPenaltyAmount) : "");
        setError(null);
        setSalaryLimit(null);

        if (!guardId) return;

        let cancelled = false;
        setLimitLoading(true);
        getPenaltySalaryLimitApi(guardId, penaltyDate || undefined)
            .then((res) => {
                if (cancelled) return;
                if (res?.status === 2 || !res?.data) {
                    setSalaryLimit(null);
                    return;
                }
                setSalaryLimit(res.data as PenaltySalaryLimit);
            })
            .finally(() => {
                if (!cancelled) setLimitLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [open, defaultCompanyPenaltyAmount, guardId, penaltyDate]);

    const handleClose = () => {
        setBtnLoading(false);
        setError(null);
        close();
    };

    const handleSubmit = async () => {
        const amount = sanitizePenaltyAmountInput(companyPenaltyAmount).trim();
        if (amount === "" || amount === ".") {
            setError(t("penalty.amount_required") || "Penalty amount is required.");
            return;
        }
        const parsedAmount = Number(amount);
        if (isNaN(parsedAmount) || parsedAmount <= 0) {
            setError(t("penalty.amount_positive") || "Penalty amount must be greater than 0.");
            return;
        }

        const salaryError = getPenaltySalaryValidationError(parsedAmount, salaryLimit, t);
        if (salaryError) {
            setError(salaryError);
            return;
        }

        setError(null);
        setBtnLoading(true);
        try {
            await onSubmit(parsedAmount);
        } finally {
            setBtnLoading(false);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                if (!value) handleClose();
            }}
        >
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{t("penalty.approve") || "Approve Penalty"}</DialogTitle>
                </DialogHeader>
                <div className="dialog-body px-6 pt-4 pb-4 space-y-4">
                    {employeeName ? (
                        <div className="rounded-xl border border-border bg-muted/10 p-4 space-y-2">
                            <p className="text-sm text-muted-foreground">
                                {t("penalty.guard_name") || "Employee Name"}
                            </p>
                            <p className="text-base font-semibold text-foreground">{employeeName}</p>
                        </div>
                    ) : null}
                    <div className="rounded-xl border border-border bg-muted/10 p-4 space-y-3">
                        <p className="text-sm text-muted-foreground">{t("penalty.site_penalty_amount") || "Site Penalty Amount"}</p>
                        <p className="text-lg font-semibold">
                            {APP_CURRENCY_SYMBOL}{" "}
                            {sitePenaltyAmount % 1 === 0 ? sitePenaltyAmount.toFixed(0) : sitePenaltyAmount.toFixed(2)}
                        </p>
                    </div>
                    {siteComment ? (
                        <div className="rounded-xl border border-border bg-muted/10 p-4 space-y-2">
                            <p className="text-sm text-muted-foreground">{t("penalty.site_comments") || "Site Supervisor Comments"}</p>
                            <p className="text-sm text-foreground">{siteComment}</p>
                        </div>
                    ) : null}
                    <div className="space-y-2">
                        <label htmlFor="companyPenaltyAmount" className="block text-sm font-medium text-foreground">
                            {t("penalty.company_penalty_amount")}
                        </label>
                        <PenaltyAmountInput
                            id="companyPenaltyAmount"
                            value={companyPenaltyAmount}
                            onChange={(e) => {
                                const val = sanitizePenaltyAmountInput(e.target.value);
                                setCompanyPenaltyAmount(val);
                                setError(null);
                            }}
                            placeholder="0.00"
                            disabled={limitLoading}
                        />
                        {salaryLimit?.hasSalary && salaryLimit.maxPenaltyAmount > 0 && (
                            <p className="text-xs text-muted-foreground">
                                {t("penalty.max_one_day_salary", {
                                    max: Number(salaryLimit.maxPenaltyAmount).toFixed(2),
                                }) ||
                                    `Max: ${Number(salaryLimit.maxPenaltyAmount).toFixed(2)} (employee monthly salary)`}
                            </p>
                        )}
                        {error && (
                            <span className="text-red-600 text-sm block mt-1">
                                {error}
                            </span>
                        )}
                    </div>
                </div>
                <DialogFooter className="px-6 pb-4">
                    <div className="flex w-full justify-end">
                        <Button
                            type="button"
                            onClick={handleSubmit}
                            disabled={btnLoading || limitLoading}
                            className="h-11 w-full sm:w-auto"
                        >
                            {btnLoading || limitLoading ? <Loader className="h-4 w-4 animate-spin" /> : t("penalty.approve")}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default ApprovePenaltyModal;
