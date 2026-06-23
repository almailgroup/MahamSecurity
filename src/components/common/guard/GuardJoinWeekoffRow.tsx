"use client";

import { ErrorMessage } from "formik";
// import { WeekoffDatesField } from "@/components/common/guard/WeekoffDatesField";
import { WeekOffDaysField } from "@/components/common/guard/WeekOffDaysField";
import {
    GUARD_FULL_WIDTH_ROW_CLASS,
    GUARD_PAIRED_FIELD_HINT_CLASS,
    GUARD_PAIRED_FIELD_LABEL_CLASS,
} from "@/components/common/guard/guardFormFieldLayout";

type GuardJoinWeekoffRowProps = {
    t: (key: string) => string;
    weekOffDays: number[];
    onWeekOffDaysChange: (next: number[]) => void;
    layoutClassName?: string;
    // weekoffDateKeys: string[];
    // onWeekoffDateKeysChange: (next: string[]) => void;
    // attendanceTimezone?: string;
};

export const GuardJoinWeekoffRow = ({
    t,
    weekOffDays,
    onWeekOffDaysChange,
    layoutClassName = GUARD_FULL_WIDTH_ROW_CLASS,
}: GuardJoinWeekoffRowProps) => (
    <div className={layoutClassName}>
        <label className={GUARD_PAIRED_FIELD_LABEL_CLASS}>{t("guard_module.weekoff_dates")}</label>
        <p className={GUARD_PAIRED_FIELD_HINT_CLASS}>{t("guard_module.weekoff_days_hint")}</p>
        <WeekOffDaysField value={weekOffDays} onChange={onWeekOffDaysChange} t={t} />
        <ErrorMessage name="weekOffDays" component="span" className="pt-1 text-red-500 text-sm" />
        {/*
        <WeekoffDatesField
            value={weekoffDateKeys}
            onChange={onWeekoffDateKeysChange}
            t={t}
            attendanceTimezone={attendanceTimezone}
            controlOnly
        />
        */}
    </div>
);
