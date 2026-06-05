"use client";

import { ErrorMessage } from "formik";
import { Input } from "@/components/ui/input";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import { markGuardFieldTouched } from "@/components/common/guard/guardFormValidation";

type GuardExtendedFormFieldsProps = {
    t: (key: string) => string;
    values: {
        civilId: string;
        civilIdExpiryDate: string | Date | null;
        passportNumber: string;
        passportExpiryDate: string | Date | null;
        drivingLicence: string;
        drivingLicenceExpiryDate: string | Date | null;
        qualification: string;
        experience: number | string;
        selfieReminderInterval?: number | string;
    };
    setFieldValue: (field: string, value: unknown) => void;
    setFieldTouched?: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    setFieldError: (field: string, message: string | undefined) => void;
    getFieldProps: (name: string) => any;
    today: Date;
    requiredPassport?: boolean;
};

export const GuardExtendedFormFields = ({
    t,
    values,
    setFieldValue,
    setFieldTouched,
    setFieldError,
    getFieldProps,
    today,
    requiredPassport = true,
}: GuardExtendedFormFieldsProps) => {
    const minExpiryDate = today;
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

    const handleExpiryChange = (field: string) => (date: Date | undefined) => {
        setFieldValue(field, date ?? null);
        touchField(field);
        setFieldError(field, "");
    };

    const labelClass = "block text-md mb-1.5";

    return (
        <>
            <div className="grid gap-4 md:grid-cols-2">
                <div>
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
                        }}
                        onBlur={getFieldProps("civilId").onBlur as React.FocusEventHandler<HTMLInputElement>}
                        name={getFieldProps("civilId").name as string}
                    />
                    <ErrorMessage name="civilId" component="span" className="pt-1 text-red-500 text-sm" />
                </div>

                <div>
                    <label htmlFor="civilIdExpiryDate" className={labelClass}>
                        {t("guard_module.civil_id_expiry")}
                    </label>
                    <AdvanceDatePicker
                        date={parseDate(values.civilIdExpiryDate)}
                        onDateChange={handleExpiryChange("civilIdExpiryDate")}
                        placeholder={t("date_time_picker.placeholder")}
                        minDate={minExpiryDate}
                        today={today}
                    />
                    <ErrorMessage name="civilIdExpiryDate" component="div" className="text-red-500 text-sm mt-1" />
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <div>
                    <label htmlFor="passportNumber" className={labelClass}>
                        {t("guard_module.passport_number")}
                        {requiredPassport && <span className="text-red-600">*</span>}
                    </label>
                    <Input
                        id="passportNumber"
                        type="text"
                        placeholder={t("guard_module.enter_passport_number")}
                        {...getFieldProps("passportNumber")}
                    />
                    <ErrorMessage name="passportNumber" component="span" className="pt-1 text-red-500 text-sm" />
                </div>

                <div>
                    <label htmlFor="passportExpiryDate" className={labelClass}>
                        {t("guard_module.passport_expiry")}
                        {requiredPassport && <span className="text-red-600">*</span>}
                    </label>
                    <AdvanceDatePicker
                        date={parseDate(values.passportExpiryDate)}
                        onDateChange={handleExpiryChange("passportExpiryDate")}
                        placeholder={t("date_time_picker.placeholder")}
                        minDate={minExpiryDate}
                        today={today}
                    />
                    <ErrorMessage name="passportExpiryDate" component="div" className="text-red-500 text-sm mt-1" />
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <div>
                    <label htmlFor="drivingLicence" className={labelClass}>
                        {t("guard_module.driving_licence")}
                    </label>
                    <Input
                        id="drivingLicence"
                        type="text"
                        placeholder={t("guard_module.enter_driving_licence")}
                        {...getFieldProps("drivingLicence")}
                    />
                    <ErrorMessage name="drivingLicence" component="span" className="pt-1 text-red-500 text-sm" />
                </div>

                <div>
                    <label htmlFor="drivingLicenceExpiryDate" className={labelClass}>
                        {t("guard_module.driving_licence_expiry")}
                    </label>
                    <AdvanceDatePicker
                        date={parseDate(values.drivingLicenceExpiryDate)}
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

            <div>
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
                />
                <ErrorMessage name="qualification" component="span" className="pt-1 text-red-500 text-sm" />
            </div>

            <div>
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
                />
                <ErrorMessage name="experience" component="span" className="pt-1 text-red-500 text-sm" />
            </div>

            <div>
                <label htmlFor="selfieReminderInterval" className={labelClass}>
                    {t("common_setting.notification_interval")}
                </label>
                <input
                    id="selfieReminderInterval"
                    type="number"
                    min={30}
                    max={720}
                    step={1}
                    name={getFieldProps("selfieReminderInterval").name as string}
                    value={values.selfieReminderInterval === 0 || values.selfieReminderInterval ? String(values.selfieReminderInterval) : ""}
                    onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "" || /^\d*$/.test(raw)) {
                            setFieldValue("selfieReminderInterval", raw === "" ? "" : Number(raw));
                            touchField("selfieReminderInterval");
                        }
                    }}
                    onBlur={(e) => {
                        const raw = e.target.value;
                        if (raw === "") {
                            (getFieldProps("selfieReminderInterval").onBlur as React.FocusEventHandler<HTMLInputElement>)?.(e);
                            return;
                        }
                        const val = Number(raw);
                        if (isNaN(val) || val < 30) {
                            setFieldValue("selfieReminderInterval", 30);
                        } else if (val > 720) {
                            setFieldValue("selfieReminderInterval", 720);
                        }
                        (getFieldProps("selfieReminderInterval").onBlur as React.FocusEventHandler<HTMLInputElement>)?.(e);
                    }}
                    className="show-spinner flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                />
                <ErrorMessage name="selfieReminderInterval" component="span" className="pt-1 text-red-500 text-sm" />
            </div>
        </>
    );
};
