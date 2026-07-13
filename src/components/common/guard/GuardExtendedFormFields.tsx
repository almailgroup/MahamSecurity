"use client";

import { memo, useMemo } from "react";
import { ErrorMessage } from "formik";
import { Input } from "@/components/ui/input";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import {
    clearGuardFieldErrorState,
    markGuardFieldTouched,
} from "@/components/common/guard/guardFormValidation";
import { GUARD_FULL_WIDTH_ROW_CLASS } from "@/components/common/guard/guardFormFieldLayout";
import { cn } from "@/lib/utils";

type GuardExtendedFormFieldsProps = {
    t: (key: string) => string;
    showPassportFields?: boolean;
    submitAttempted?: boolean;
    touched?: Record<string, boolean | undefined>;
    values: {
        civilId: string;
        civilIdExpiryDate: string | Date | null;
        passportNumber: string;
        passportExpiryDate: string | Date | null;
        drivingLicence: string;
        drivingLicenceExpiryDate: string | Date | null;
        qualification: string;
        experience: number | string;
    };
    setFieldValue: (field: string, value: unknown, shouldValidate?: boolean) => void;
    setFieldTouched?: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    setFieldError: (field: string, message: string | undefined) => void;
    setErrors?: (errors: Record<string, string>) => void;
    errors?: Record<string, unknown>;
    getFieldProps: (name: string) => any;
    today: Date;
    getFieldErrorClass?: (fieldName: string) => string;
};

export const GuardExtendedFormFields = memo(function GuardExtendedFormFields({
    t,
    showPassportFields = false,
    submitAttempted = false,
    touched,
    values,
    setFieldValue,
    setFieldTouched,
    setFieldError,
    setErrors,
    errors,
    getFieldProps,
    today,
    getFieldErrorClass,
}: GuardExtendedFormFieldsProps)  {
    const fieldErrorClass = (fieldName: string) => getFieldErrorClass?.(fieldName) ?? "";
    const showFieldError = (fieldName: string) => Boolean(submitAttempted || touched?.[fieldName]);
    const minExpiryDate = useMemo(() => today, [today.getTime()]);
    const touchField = (field: string) => {
        if (setFieldTouched) {
            markGuardFieldTouched(setFieldTouched, field);
        }
    };

    const parseDate = (d: Date | string | null | undefined): Date | undefined => {
        if (!d) return undefined;
        if (d instanceof Date) return d;
        const parsed = new Date(d);
        return isNaN(parsed.getTime()) ? undefined : parsed;
    };

    const civilIdExpiryDateValue = useMemo(
        () => parseDate(values.civilIdExpiryDate),
        [values.civilIdExpiryDate]
    );
    const drivingLicenceExpiryDateValue = useMemo(
        () => parseDate(values.drivingLicenceExpiryDate),
        [values.drivingLicenceExpiryDate]
    );
    const passportExpiryDateValue = useMemo(
        () => parseDate(values.passportExpiryDate),
        [values.passportExpiryDate]
    );

    const handleExpiryChange = (field: string) => (date: Date | undefined) => {
        setFieldValue(field, date ?? null);
        touchField(field);
        setFieldError(field, "");
    };

    const labelClass = "block text-md mb-1.5";

    return (
        <>
            <div className={`${GUARD_FULL_WIDTH_ROW_CLASS} grid gap-4 grid-cols-2`}>
                <div data-guard-field="qualification">
                    <label htmlFor="qualification" className={labelClass}>
                        {t("guard_module.qualification")}
                    </label>
                    <Input
                        id="qualification"
                        type="text"
                        placeholder={t("guard_module.enter_qualification")}
                        value={values.qualification || ""}
                        onChange={(e) => {
                            setFieldValue("qualification", e.target.value);
                            touchField("qualification");
                        }}
                        onBlur={getFieldProps("qualification").onBlur as React.FocusEventHandler<HTMLInputElement>}
                        name={getFieldProps("qualification").name as string}
                        className={cn(getFieldProps("qualification").className, fieldErrorClass("qualification"))}
                    />
                    <ErrorMessage name="qualification" component="span" className="pt-1 text-red-500 text-sm" />
                </div>

                <div data-guard-field="experience">
                    <label htmlFor="experience" className={labelClass}>
                        {t("guard_module.experience")}
                    </label>
                    <Input
                        id="experience"
                        type="text"
                        inputMode="decimal"
                        placeholder={t("guard_module.enter_experience")}
                        value={values.experience === 0 || values.experience ? String(values.experience) : ""}
                        onChange={(e) => {
                            const next = e.target.value;
                            if (next === "" || /^\d+(\.\d{0,2})?$/.test(next)) {
                                setFieldValue("experience", next);
                                touchField("experience");
                            }
                        }}
                        onBlur={getFieldProps("experience").onBlur as React.FocusEventHandler<HTMLInputElement>}
                        name={getFieldProps("experience").name as string}
                        className={cn(getFieldProps("experience").className, fieldErrorClass("experience"))}
                    />
                    <ErrorMessage name="experience" component="span" className="pt-1 text-red-500 text-sm" />
                </div>
            </div>

            <div className={`${GUARD_FULL_WIDTH_ROW_CLASS} grid gap-4 grid-cols-2`}>
                <div data-guard-field="civilId">
                    <label htmlFor="civilId" className={labelClass}>
                        {t("guard_module.civil_id")}
                    </label>
                    <Input
                        id="civilId"
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        placeholder={t("guard_module.enter_civil_id")}
                        value={values.civilId || ""}
                        onChange={(e) => {
                            const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 12);
                            setFieldValue("civilId", digitsOnly);
                            touchField("civilId");
                            touchField("civilIdExpiryDate");
                        }}
                        onBlur={getFieldProps("civilId").onBlur as React.FocusEventHandler<HTMLInputElement>}
                        name={getFieldProps("civilId").name as string}
                        className={cn(getFieldProps("civilId").className, fieldErrorClass("civilId"))}
                    />
                    {showFieldError("civilId") && errors?.civilId ? (
                        <span className="pt-1 text-red-500 text-sm block">{String(errors.civilId)}</span>
                    ) : null}
                </div>

                <div data-guard-field="civilIdExpiryDate" className={cn(fieldErrorClass("civilIdExpiryDate"))}>
                    <label htmlFor="civilIdExpiryDate" className={labelClass}>
                        {t("guard_module.civil_id_expiry")}
                    </label>
                    <AdvanceDatePicker
                        date={civilIdExpiryDateValue}
                        onDateChange={handleExpiryChange("civilIdExpiryDate")}
                        placeholder={t("date_time_picker.placeholder")}
                        minDate={minExpiryDate}
                        today={today}
                    />
                    <ErrorMessage name="civilIdExpiryDate" component="div" className="text-red-500 text-sm mt-1" />
                </div>
            </div>

            <div className={`${GUARD_FULL_WIDTH_ROW_CLASS} grid gap-4 grid-cols-2`}>
                <div data-guard-field="drivingLicence">
                    <label htmlFor="drivingLicence" className={labelClass}>
                        {t("guard_module.driving_licence")}
                    </label>
                    <Input
                        id="drivingLicence"
                        type="text"
                        placeholder={t("guard_module.enter_driving_licence")}
                        value={values.drivingLicence || ""}
                        onChange={(e) => {
                            const sanitized = e.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 30);
                            setFieldValue("drivingLicence", sanitized);
                            touchField("drivingLicence");
                            touchField("drivingLicenceExpiryDate");
                        }}
                        onBlur={getFieldProps("drivingLicence").onBlur as React.FocusEventHandler<HTMLInputElement>}
                        name={getFieldProps("drivingLicence").name as string}
                        className={cn(getFieldProps("drivingLicence").className, fieldErrorClass("drivingLicence"))}
                    />
                    <ErrorMessage name="drivingLicence" component="span" className="pt-1 text-red-500 text-sm" />
                </div>

                <div data-guard-field="drivingLicenceExpiryDate" className={cn(fieldErrorClass("drivingLicenceExpiryDate"))}>
                    <label htmlFor="drivingLicenceExpiryDate" className={labelClass}>
                        {t("guard_module.driving_licence_expiry")}
                    </label>
                    <AdvanceDatePicker
                        date={drivingLicenceExpiryDateValue}
                        onDateChange={handleExpiryChange("drivingLicenceExpiryDate")}
                        placeholder={t("date_time_picker.placeholder")}
                        minDate={minExpiryDate}
                        today={today}
                    />
                    <ErrorMessage
                        name="drivingLicenceExpiryDate"
                        component="div"
                        className="text-red-500 text-sm mt-1"
                    />
                </div>
            </div>

            {showPassportFields && (
            <div className={`${GUARD_FULL_WIDTH_ROW_CLASS} grid gap-4 grid-cols-2`}>
                <div data-guard-field="passportNumber">
                    <label htmlFor="passportNumber" className={labelClass}>
                        {t("guard_module.passport_number")}
                    </label>
                    <Input
                        id="passportNumber"
                        type="text"
                        placeholder={t("guard_module.enter_passport_number")}
                        name="passportNumber"
                        value={values.passportNumber || ""}
                        onChange={(e) => {
                            e.stopPropagation();
                            const sanitized = e.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
                            const meetsMinLength = sanitized.trim().length >= 5;
                            setFieldValue("passportNumber", sanitized, meetsMinLength);
                            clearGuardFieldErrorState({
                                field: "passportNumber",
                                setFieldError,
                                setErrors,
                                errors,
                            });
                            touchField("passportNumber");
                            touchField("passportExpiryDate");
                        }}
                        onBlur={getFieldProps("passportNumber").onBlur as React.FocusEventHandler<HTMLInputElement>}
                        className={cn(getFieldProps("passportNumber").className, fieldErrorClass("passportNumber"))}
                    />
                    {showFieldError("passportNumber") && errors?.passportNumber ? (
                        <span className="pt-1 text-red-500 text-sm block">{String(errors.passportNumber)}</span>
                    ) : null}
                </div>

                <div data-guard-field="passportExpiryDate" className={cn(fieldErrorClass("passportExpiryDate"))}>
                    <label htmlFor="passportExpiryDate" className={labelClass}>
                        {t("guard_module.passport_expiry")}
                    </label>
                    <AdvanceDatePicker
                        date={passportExpiryDateValue}
                        onDateChange={handleExpiryChange("passportExpiryDate")}
                        placeholder={t("date_time_picker.placeholder")}
                        minDate={minExpiryDate}
                        today={today}
                    />
                    <ErrorMessage name="passportExpiryDate" component="div" className="text-red-500 text-sm mt-1" />
                </div>
            </div>
            )}
        </>
    );
});
