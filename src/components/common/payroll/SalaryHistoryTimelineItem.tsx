"use client";

import { Badge } from "@/components/ui/badge";
import { formatAppCurrency } from "@/constants/currency";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import type { SalaryHistoryRecord } from "@/actions/payrollAction";
import { cn } from "@/lib/utils";
import { TrendingUp } from "lucide-react";

type Props = {
    record: SalaryHistoryRecord;
    isLast: boolean;
    t: (key: string) => string;
};

const SalaryHistoryTimelineItem = ({ record, isLast, t }: Props) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;

    const effectiveDateLabel = record.effectedDate
        ? formatDateInTimezone(record.effectedDate, companyTimezone, "MMM YYYY")
        : t("payroll.salary_history.unknown_date");

    return (
        <div className="relative flex gap-4 pb-6 last:pb-0">
            {!isLast && (
                <span
                    className="absolute start-[11px] top-5 bottom-0 w-px bg-border"
                    aria-hidden
                />
            )}
            <div
                className={cn(
                    "relative z-[1] mt-1.5 flex size-8 items-center justify-center shrink-0 rounded-full border-2",
                    record.isCurrent
                        ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                        : "border-primary/40 bg-primary/10 text-primary"
                )}
                aria-hidden
            >
                <TrendingUp className="size-4" />
            </div>
            <div
                className={cn(
                    "min-w-0 flex-1 rounded-xl border bg-card p-0 shadow-sm transition-shadow",
                    record.isCurrent && "border-primary/40 ring-1 ring-primary/20"
                )}
            >
                <div className="flex flex-wrap items-start justify-between gap-2 p-4 pb-0">
                    <div>
                        <p className="text-base font-semibold text-foreground">
                            {t("payroll.salary_history.salary_revision") || "Salary Revision"}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {t("payroll.effectedDate")}: {effectiveDateLabel}
                        </p>
                    </div>
                    {record.isCurrent && (
                        <Badge variant="lightSuccess">{t("payroll.salary_history.current_salary") || "CURRENT"}</Badge>
                    )}
                </div>

                <div className="mt-4 border-t bg-muted/10 p-4">
                    <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
                        <div>
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                {t("payroll.basicwage")}
                            </p>
                            <p className="mt-1 text-sm font-semibold text-foreground">
                                {formatAppCurrency(record.basicWage)}
                            </p>
                        </div>
                        <div className="text-muted-foreground/50 text-xl font-light">
                            +
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                {t("payroll.grosswage") || "ALLOWANCES"}
                            </p>
                            <p className="mt-1 text-sm font-semibold text-foreground">
                                {formatAppCurrency(record.grossWage - record.basicWage)}
                            </p>
                        </div>
                        <div className="text-muted-foreground/50 text-xl font-light">
                            =
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                {t("payroll.netwage")}
                            </p>
                            <p className="mt-1 text-sm font-bold text-foreground">
                                {formatAppCurrency(record.netWage)}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SalaryHistoryTimelineItem;
