"use client";

import { Badge } from "@/components/ui/badge";
import { formatAppCurrency } from "@/constants/currency";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import type { SalaryHistoryRecord } from "@/actions/payrollAction";
import { cn } from "@/lib/utils";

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
                    "relative z-[1] mt-1.5 size-6 shrink-0 rounded-full border-2",
                    record.isCurrent
                        ? "border-primary bg-primary shadow-sm shadow-primary/30"
                        : "border-primary/40 bg-primary/10"
                )}
                aria-hidden
            />
            <div
                className={cn(
                    "min-w-0 flex-1 rounded-xl border bg-card p-4 shadow-sm transition-shadow",
                    record.isCurrent && "border-primary/40 ring-1 ring-primary/20"
                )}
            >
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                        <p className="text-base font-semibold text-foreground">{effectiveDateLabel}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {t("payroll.effectedDate")}
                        </p>
                    </div>
                    {record.isCurrent && (
                        <Badge variant="lightSuccess">{t("payroll.salary_history.current_salary")}</Badge>
                    )}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border bg-muted/20 px-3 py-2.5">
                        <p className="text-xs font-medium text-muted-foreground">
                            {t("payroll.basicwage")}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                            {formatAppCurrency(record.basicWage)}
                        </p>
                    </div>
                    <div className="rounded-lg border bg-muted/20 px-3 py-2.5">
                        <p className="text-xs font-medium text-muted-foreground">
                            {t("payroll.grosswage")}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                            {formatAppCurrency(record.grossWage)}
                        </p>
                    </div>
                    <div className="rounded-lg border bg-muted/20 px-3 py-2.5">
                        <p className="text-xs font-medium text-muted-foreground">
                            {t("payroll.netwage")}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                            {formatAppCurrency(record.netWage)}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SalaryHistoryTimelineItem;
