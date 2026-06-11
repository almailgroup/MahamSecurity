"use client";

import { ErrorMessage } from "formik";
import { markGuardFieldTouched } from "@/components/common/guard/guardFormValidation";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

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
            <Input
                id="selfieReminderInterval"
                type="number"
                min={30}
                max={720}
                step={1}
                placeholder={String(defaultInterval)}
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
                    } else {
                        const val = Number(raw);
                        if (Number.isNaN(val) || val < 30) {
                            setFieldValue("selfieReminderInterval", 30);
                        } else if (val > 720) {
                            setFieldValue("selfieReminderInterval", 720);
                        }
                    }
                    touchField();
                    (getFieldProps("selfieReminderInterval").onBlur as React.FocusEventHandler<HTMLInputElement>)?.(e);
                }}
                className={cn(
                    "input-class flex h-10 w-full text-md placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
                    fieldErrorClassName
                )}
            />
            <p className="pt-1 text-xs text-muted-foreground">{t("common_setting.selfie_reminder_help_text")}</p>
            <ErrorMessage name="selfieReminderInterval" component="span" className="pt-1 text-red-500 text-sm" />
        </div>
    );
};
