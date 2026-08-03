"use client";

import type { SalaryHistoryRecord } from "@/actions/payrollAction";
import SalaryHistoryTimelineItem from "./SalaryHistoryTimelineItem";

type Props = {
    records: SalaryHistoryRecord[];
    t: (key: string) => string;
};

const SalaryHistoryTimeline = ({ records, t }: Props) => {
    if (!records.length) {
        return (
            <p className="py-12 text-center text-sm text-muted-foreground">
                {t("payroll.salary_history.empty")}
            </p>
        );
    }

    return (
        <div className="w-full">
            {records.map((record, index) => (
                <SalaryHistoryTimelineItem
                    key={`${record._id}-${record.isCurrent ? "current" : "history"}-${index}`}
                    record={record}
                    isLast={index === records.length - 1}
                    t={t}
                />
            ))}
        </div>
    );
};

export default SalaryHistoryTimeline;
