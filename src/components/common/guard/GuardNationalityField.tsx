"use client";

import { ErrorMessage } from "formik";
import { GuardNationalitySearchSelect } from "@/components/common/guard/GuardNationalitySearchSelect";
import { cn } from "@/lib/utils";

type GuardNationalityFieldProps = {
    t: (key: string) => string;
    required?: boolean;
    value: string;
    onChange: (value: string) => void;
    fieldErrorClassName?: string;
};

export const GuardNationalityField = ({
    t,
    required = true,
    value,
    onChange,
    fieldErrorClassName = "",
}: GuardNationalityFieldProps) => (
    <div data-guard-field="nationality" className={cn(fieldErrorClassName)}>
        <label htmlFor="nationality" className="block text-md mb-1.5">
            {t("guard_module.nationality")}
            {required && <span className="text-red-600">*</span>}
        </label>
        <GuardNationalitySearchSelect
            value={value}
            onChange={onChange}
            placeholder={t("guard_module.select_nationality")}
            searchPlaceholder={t("guard_module.search_nationality")}
            noResultsText={t("guard_module.no_nationality_found")}
            loadErrorText={t("guard_module.nationality_load_error")}
            className={fieldErrorClassName}
        />
        <ErrorMessage name="nationality" component="span" className="pt-1 text-red-500 text-sm" />
    </div>
);
