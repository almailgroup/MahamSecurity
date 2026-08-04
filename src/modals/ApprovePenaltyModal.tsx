"use client";

import { Button } from "@/components/ui/button";
import { PenaltyAmountInput } from "@/components/common/penalty/PenaltyAmountInput";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useEffect, useState } from "react";
import { Loader } from "lucide-react";
import { APP_CURRENCY_SYMBOL } from "@/constants/currency";
import { PENALTY_AMOUNT_MAX } from "@/helpers/penaltyAmountInputHelper";

interface Props {
    open: boolean;
    close: () => void;
    sitePenaltyAmount: number;
    siteComment?: string | null;
    defaultCompanyPenaltyAmount?: number | null;
    guardId?: string | null;
    penaltyDate?: string | null;
    companyTimezone?: string;
    t: (key: string) => string;
    onSubmit: (companyPenaltyAmount: number | null) => Promise<void>;
}

const ApprovePenaltyModal = ({
    open,
    close,
    sitePenaltyAmount,
    siteComment,
    defaultCompanyPenaltyAmount = null,
    t,
    onSubmit,
}: Props) => {
    const [btnLoading, setBtnLoading] = useState(false);
    const [companyPenaltyAmount, setCompanyPenaltyAmount] = useState(
        defaultCompanyPenaltyAmount != null ? String(defaultCompanyPenaltyAmount) : ""
    );
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!open) return;
        setCompanyPenaltyAmount(defaultCompanyPenaltyAmount != null ? String(defaultCompanyPenaltyAmount) : "");
        setError(null);
    }, [open, defaultCompanyPenaltyAmount]);

    const handleClose = () => {
        setBtnLoading(false);
        setError(null);
        close();
    };

    const handleSubmit = async () => {
        const amount = companyPenaltyAmount.trim();
        if (amount === "") {
            setError(t("penalty.amount_required") || "Penalty amount is required.");
            return;
        }
        const parsedAmount = Number(amount);
        if (isNaN(parsedAmount) || parsedAmount <= 0) {
            setError(t("penalty.amount_positive") || "Penalty amount must be greater than 0.");
            return;
        }
        if (parsedAmount > PENALTY_AMOUNT_MAX) {
            setError(t("penalty.amount_max") || "Penalty amount cannot exceed 99999.99.");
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
                                const val = e.target.value;
                                if (val === "" || /^\d*(\.\d{0,2})?$/.test(val)) {
                                    setCompanyPenaltyAmount(val);
                                    setError(null);
                                }
                            }}
                            placeholder="0.00"
                        />
                        {error && (
                            <span className="text-red-600 text-sm block mt-1">
                                {error}
                            </span>
                        )}
                    </div>
                </div>
                <DialogFooter className="px-6 pb-4">
                    <div className="flex w-full justify-end">
                        <Button type="button" onClick={handleSubmit} disabled={btnLoading} className="h-11 w-full sm:w-auto">
                            {btnLoading ? <Loader className="h-4 w-4 animate-spin" /> : t("penalty.approve")}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default ApprovePenaltyModal;
