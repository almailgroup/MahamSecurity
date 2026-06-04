"use client";

import { ErrorMessage } from "formik";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";

type GuardExtendedFormFieldsProps = {
    t: (key: string) => string;
    values: {
        nationality: string;
        civilId: string;
        civilIdExpiryDate: Date | null;
        passportNumber: string;
        passportExpiryDate: Date | null;
        drivingLicence: string;
        drivingLicenceExpiryDate: Date | null;
        presentAddressFull: string;
        qualification: string;
        experience: number | string;
    };
    setFieldValue: (field: string, value: unknown) => void;
    setFieldError: (field: string, message: string | undefined) => void;
    getFieldProps: (name: string) => Record<string, unknown>;
    today: Date;
    requiredPassport?: boolean;
    requiredNationality?: boolean;
};

export const GuardExtendedFormFields = ({
    t,
    values,
    setFieldValue,
    setFieldError,
    getFieldProps,
    today,
    requiredPassport = true,
    requiredNationality = true,
}: GuardExtendedFormFieldsProps) => {
    const minExpiryDate = today;

    const handleExpiryChange = (field: string) => (date: Date | undefined) => {
        setFieldValue(field, date ?? null);
        setFieldError(field, "");
    };

    const labelClass = "block text-md mb-1.5";

    return (
        <>
            <div className="col-span-2">
                <label htmlFor="nationality" className={labelClass}>
                    {t("guard_module.nationality")}
                    {requiredNationality && <span className="text-red-600">*</span>}
                </label>
                <Input
                    id="nationality"
                    type="text"
                    placeholder={t("guard_module.enter_nationality")}
                    {...getFieldProps("nationality")}
                />
                <ErrorMessage name="nationality" component="span" className="pt-1 text-red-500 text-sm" />
            </div>

            <div>
                <label htmlFor="civilId" className={labelClass}>
                    {t("guard_module.civil_id")}
                </label>
                <Input
                    id="civilId"
                    type="text"
                    placeholder={t("guard_module.enter_civil_id")}
                    {...getFieldProps("civilId")}
                />
                <ErrorMessage name="civilId" component="span" className="pt-1 text-red-500 text-sm" />
            </div>

            <div>
                <label htmlFor="civilIdExpiryDate" className={labelClass}>
                    {t("guard_module.civil_id_expiry")}
                </label>
                <AdvanceDatePicker
                    date={values.civilIdExpiryDate || undefined}
                    onDateChange={handleExpiryChange("civilIdExpiryDate")}
                    placeholder={t("date_time_picker.placeholder")}
                    minDate={minExpiryDate}
                    today={today}
                />
                <ErrorMessage name="civilIdExpiryDate" component="div" className="text-red-500 text-sm mt-1" />
            </div>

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
                    date={values.passportExpiryDate || undefined}
                    onDateChange={handleExpiryChange("passportExpiryDate")}
                    placeholder={t("date_time_picker.placeholder")}
                    minDate={minExpiryDate}
                    today={today}
                />
                <ErrorMessage name="passportExpiryDate" component="div" className="text-red-500 text-sm mt-1" />
            </div>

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
                    date={values.drivingLicenceExpiryDate || undefined}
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

            <div>
                <label htmlFor="qualification" className={labelClass}>
                    {t("guard_module.qualification")}
                </label>
                <Input
                    id="qualification"
                    type="text"
                    placeholder={t("guard_module.enter_qualification")}
                    {...getFieldProps("qualification")}
                />
                <ErrorMessage name="qualification" component="span" className="pt-1 text-red-500 text-sm" />
            </div>

            <div>
                <label htmlFor="experience" className={labelClass}>
                    {t("guard_module.experience")}
                </label>
                <Input
                    id="experience"
                    type="number"
                    min={0}
                    max={60}
                    placeholder={t("guard_module.enter_experience")}
                    {...getFieldProps("experience")}
                    onChange={(e) => setFieldValue("experience", e.target.value)}
                />
                <ErrorMessage name="experience" component="span" className="pt-1 text-red-500 text-sm" />
            </div>

            <div className="col-span-2">
                <label htmlFor="presentAddressFull" className={labelClass}>
                    {t("guard_module.present_address")}
                </label>
                <Textarea
                    id="presentAddressFull"
                    placeholder={t("guard_module.enter_present_address")}
                    className="h-[80px] min-h-[80px] max-h-[80px] resize-none"
                    maxLength={255}
                    {...getFieldProps("presentAddressFull")}
                />
                <ErrorMessage name="presentAddressFull" component="span" className="pt-1 text-red-500 text-sm" />
            </div>
        </>
    );
};
