"use client";

import { ErrorMessage } from "formik";
import { markGuardFieldTouched } from "@/components/common/guard/guardFormValidation";
import { cn } from "@/lib/utils";

type GuardSelfieReminderFieldProps = {
    t: (key: string) => string;
    value: number | string;
    defaultInterval?: number;
    setFieldValue: (field: string, value: unknown) => void;
    setFieldTouched?: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    getFieldProps: (name: string) => Record<string, unknown>;
    fieldErrorClassName?: string;
};

export const GuardSelfieReminderField = ({
    t,
    value,
    defaultInterval = 30,
    setFieldValue,
    setFieldTouched,
    getFieldProps,
    fieldErrorClassName = "",
}: GuardSelfieReminderFieldProps) => {
    const touchField = () => {
        if (setFieldTouched) {
            markGuardFieldTouched(setFieldTouched, "selfieReminderInterval");
        }
    };

    return (
        <div data-guard-field="selfieReminderInterval">
            <label htmlFor="selfieReminderInterval" className="block text-md mb-1.5">
                {t("common_setting.notification_interval")}
                <span className="text-red-600">*</span>
            </label>
            <input
                id="selfieReminderInterval"
                type="number"
                min={30}
                max={720}
                step={1}
                name={getFieldProps("selfieReminderInterval").name as string}
                value={value === 0 || value ? String(value) : ""}
                onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "" || /^\d*$/.test(raw)) {
                        setFieldValue("selfieReminderInterval", raw === "" ? "" : Number(raw));
                        touchField();
                    }
                }}
                onBlur={(e) => {
                    const raw = e.target.value;
                    if (raw === "") {
                        setFieldValue("selfieReminderInterval", defaultInterval);
                        touchField();
                        (getFieldProps("selfieReminderInterval").onBlur as React.FocusEventHandler<HTMLInputElement>)?.(e);
                        return;
                    }
                    const val = Number(raw);
                    if (isNaN(val) || val < 30) {
                        setFieldValue("selfieReminderInterval", defaultInterval);
                    } else if (val > 720) {
                        setFieldValue("selfieReminderInterval", 720);
                    }
                    (getFieldProps("selfieReminderInterval").onBlur as React.FocusEventHandler<HTMLInputElement>)?.(e);
                }}
                className={cn(
                    "show-spinner flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
                    fieldErrorClassName
                )}
            />
            <p className="pt-1 text-xs text-muted-foreground">{t("common_setting.selfie_reminder_help_text")}</p>
            <ErrorMessage name="selfieReminderInterval" component="span" className="pt-1 text-red-500 text-sm" />
        </div>
    );
};
