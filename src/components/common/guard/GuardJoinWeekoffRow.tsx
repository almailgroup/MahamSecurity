"use client";

import { ErrorMessage } from "formik";
import { WeekoffDatesField } from "@/components/common/guard/WeekoffDatesField";
import { GuardJoinDateField } from "@/components/common/guard/GuardJoinDateField";
import {
    GUARD_FULL_WIDTH_ROW_CLASS,
    GUARD_PAIRED_FIELD_HINT_CLASS,
    GUARD_PAIRED_FIELD_LABEL_CLASS,
} from "@/components/common/guard/guardFormFieldLayout";

type GuardJoinWeekoffRowProps = {
    t: (key: string) => string;
    joinDateRequired?: boolean;
    joinDate: Date | undefined | null;
    onJoinDateChange: (date: Date | undefined) => void;
    joinDatePlaceholder: string;
    joinDateMin?: Date;
    joinDateMax?: Date;
    joinDateToday?: Date;
    joinDateDisabled?: boolean;
    weekoffDateKeys: string[];
    onWeekoffDateKeysChange: (next: string[]) => void;
    attendanceTimezone?: string;
    joinDateFieldErrorClassName?: string;
};

export const GuardJoinWeekoffRow = ({
    t,
    joinDateRequired = true,
    joinDate,
    onJoinDateChange,
    joinDatePlaceholder,
    joinDateMin,
    joinDateMax,
    joinDateToday,
    joinDateDisabled = false,
    weekoffDateKeys,
    onWeekoffDateKeysChange,
    attendanceTimezone,
    joinDateFieldErrorClassName = "",
}: GuardJoinWeekoffRowProps) => (
    <>
        <div>
            <label htmlFor="joinDate" className={GUARD_PAIRED_FIELD_LABEL_CLASS}>
                {t("guard_module.join_date")}
                {joinDateRequired && <span className="text-red-600">*</span>}
            </label>
            <p className={GUARD_PAIRED_FIELD_HINT_CLASS}>{t("guard_module.join_date_hint")}</p>
            <GuardJoinDateField
                t={t}
                required={joinDateRequired}
                date={joinDate}
                onDateChange={onJoinDateChange}
                placeholder={joinDatePlaceholder}
                minDate={joinDateMin}
                maxDate={joinDateMax}
                today={joinDateToday}
                disabled={joinDateDisabled}
                controlOnly
                fieldErrorClassName={joinDateFieldErrorClassName}
            />
            <ErrorMessage name="joinDate" component="div" className="text-red-500 text-sm mt-1" />
        </div>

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
    </>
);
