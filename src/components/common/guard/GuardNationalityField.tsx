"use client";

import { ErrorMessage } from "formik";
import { Input } from "@/components/ui/input";

type GuardNationalityFieldProps = {
    t: (key: string) => string;
    required?: boolean;
    getFieldProps: (name: string) => Record<string, unknown>;
};

export const GuardNationalityField = ({ t, required = true, getFieldProps }: GuardNationalityFieldProps) => (
    <div className="col-span-2">
        <label htmlFor="nationality" className="block text-md mb-1.5">
            {t("guard_module.nationality")}
            {required && <span className="text-red-600">*</span>}
        </label>
        <Input
            id="nationality"
            type="text"
            placeholder={t("guard_module.enter_nationality")}
            {...getFieldProps("nationality")}
        />
        <ErrorMessage name="nationality" component="span" className="pt-1 text-red-500 text-sm" />
    </div>
);
