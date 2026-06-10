"use client";

import { useEffect, useMemo } from "react";
import { useQuery } from "react-query";
import { ErrorMessage } from "formik";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { countriesList } from "@/actions/authAction";
import { cn } from "@/lib/utils";

type CountryNationalityRecord = {
    nationality?: string;
};

type GuardNationalityFieldProps = {
    t: (key: string) => string;
    required?: boolean;
    value: string;
    onChange: (value: string) => void;
    fieldErrorClassName?: string;
};

const fetchCountryNationalities = async (): Promise<CountryNationalityRecord[]> => {
    const response = await countriesList({ params: { isAll: 3 } });
    if (response?.status === 2) {
        throw new Error("Failed to load nationalities");
    }
    return (response?.data as CountryNationalityRecord[]) ?? [];
};

export const GuardNationalityField = ({
    t,
    required = true,
    value,
    onChange,
    fieldErrorClassName = "",
}: GuardNationalityFieldProps) => {
    const { data: countries = [], isLoading, isError } = useQuery(
        ["country-nationalities"],
        fetchCountryNationalities,
        {
            staleTime: 1000 * 60 * 60,
            retry: 1,
        }
    );

    const nationalityOptions = useMemo(() => {
        const unique = new Set<string>();
        countries.forEach((country) => {
            const nationality = country.nationality?.trim();
            if (nationality) {
                unique.add(nationality);
            }
        });
        return Array.from(unique).sort((a, b) => a.localeCompare(b));
    }, [countries]);

    const selectedValue = useMemo(() => {
        const trimmed = value?.trim();
        if (!trimmed) {
            return "";
        }
        return nationalityOptions.includes(trimmed) ? trimmed : "";
    }, [nationalityOptions, value]);

    useEffect(() => {
        if (isLoading || nationalityOptions.length === 0) {
            return;
        }
        const trimmed = value?.trim();
        if (trimmed && !nationalityOptions.includes(trimmed)) {
            onChange("");
        }
    }, [isLoading, nationalityOptions, value, onChange]);

    return (
        <div data-guard-field="nationality" className={cn(fieldErrorClassName)}>
            <label htmlFor="nationality" className="block text-md mb-1.5">
                {t("guard_module.nationality")}
                {required && <span className="text-red-600">*</span>}
            </label>
            <Select
                value={selectedValue}
                onValueChange={onChange}
                disabled={isLoading || isError}
            >
                <SelectTrigger className={cn("input-class text-md", fieldErrorClassName)}>
                    <SelectValue
                        placeholder={
                            isLoading
                                ? t("common.loading")
                                : isError
                                  ? t("guard_module.nationality_load_error")
                                  : t("guard_module.select_nationality")
                        }
                    />
                </SelectTrigger>
                <SelectContent
                    showSearch
                    searchPlaceholder={t("guard_module.search_nationality")}
                    noResultsText={t("guard_module.no_nationality_found")}
                >
                    {nationalityOptions.map((nationality) => (
                        <SelectItem key={nationality} value={nationality} className="text-md">
                            {nationality}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <ErrorMessage name="nationality" component="span" className="pt-1 text-red-500 text-sm" />
        </div>
    );
};
