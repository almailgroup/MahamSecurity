"use client";

import { ErrorMessage } from "formik";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import {
    GUARD_PAIRED_FIELD_CONTROL_CLASS,
    GUARD_PAIRED_FIELD_HINT_CLASS,
    GUARD_PAIRED_FIELD_LABEL_CLASS,
} from "@/components/common/guard/guardFormFieldLayout";
import { cn } from "@/lib/utils";

type GuardJoinDateFieldProps = {
    t: (key: string) => string;
    required?: boolean;
    date: Date | undefined | null;
    onDateChange: (date: Date | undefined) => void;
    placeholder: string;
    minDate?: Date;
    maxDate?: Date;
    today?: Date;
    disabled?: boolean;
    /** Render only the date control (used inside GuardJoinWeekoffRow grid) */
    controlOnly?: boolean;
    fieldErrorClassName?: string;
};

export const GuardJoinDateField = ({
    t,
    required = true,
    date,
    onDateChange,
    placeholder,
    minDate,
    maxDate,
    today,
    disabled = false,
    controlOnly = false,
    fieldErrorClassName = "",
}: GuardJoinDateFieldProps) => {
    const control = (
        <div
            data-guard-field="joinDate"
            className={cn(
                `${GUARD_PAIRED_FIELD_CONTROL_CLASS} [&_input]:h-10 [&_input]:min-h-10`,
                fieldErrorClassName
            )}
        >
            <AdvanceDatePicker
                date={date || undefined}
                onDateChange={onDateChange}
                placeholder={placeholder}
                minDate={minDate}
                maxDate={maxDate}
                today={today}
                disabled={disabled}
            />
        </div>
    );

    if (controlOnly) {
        return control;
    }

    return (
        <div className="w-full space-y-0">
            <label htmlFor="joinDate" className={GUARD_PAIRED_FIELD_LABEL_CLASS}>
                {t("guard_module.join_date")}
                {required && <span className="text-red-600">*</span>}
            </label>
            {/* <p className={GUARD_PAIRED_FIELD_HINT_CLASS}>{t("guard_module.join_date_hint")}</p> */}
            {control}
            <ErrorMessage name="joinDate" component="div" className="text-red-500 text-sm mt-1" />
        </div>
    );
};
