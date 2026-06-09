"use client";

import { WeekoffDatesField } from "@/components/common/guard/WeekoffDatesField";
import {
    GUARD_FULL_WIDTH_ROW_CLASS,
    GUARD_PAIRED_FIELD_HINT_CLASS,
    GUARD_PAIRED_FIELD_LABEL_CLASS,
} from "@/components/common/guard/guardFormFieldLayout";

type GuardJoinWeekoffRowProps = {
    t: (key: string) => string;
    weekoffDateKeys: string[];
    onWeekoffDateKeysChange: (next: string[]) => void;
    attendanceTimezone?: string;
};

export const GuardJoinWeekoffRow = ({
    t,
    weekoffDateKeys,
    onWeekoffDateKeysChange,
    attendanceTimezone,
}: GuardJoinWeekoffRowProps) => (
    <div className={GUARD_FULL_WIDTH_ROW_CLASS}>
        <label className={GUARD_PAIRED_FIELD_LABEL_CLASS}>{t("guard_module.weekoff_dates")}</label>
        <p className={GUARD_PAIRED_FIELD_HINT_CLASS}>{t("guard_module.weekoff_dates_hint")}</p>
        <WeekoffDatesField
            value={weekoffDateKeys}
            onChange={onWeekoffDateKeysChange}
            t={t}
            attendanceTimezone={attendanceTimezone}
            controlOnly
        />
    </div>
);
