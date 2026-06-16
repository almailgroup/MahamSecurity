"use client";

import { memo } from "react";
import { ErrorMessage } from "formik";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    GuardPermanentAddressTextField,
    GuardPresentAddressTextField,
} from "@/components/common/guard/GuardAddressPairFields";
import { clearGuardFieldErrorState, markGuardFieldTouched } from "@/components/common/guard/guardFormValidation";
import { GUARD_ADDRESS_SECTION_CLASS } from "@/components/common/guard/guardFormFieldLayout";
import { cn } from "@/lib/utils";

type GuardAddressLocationFieldsProps = {
    t: (key: string) => string;
    getFieldProps: (name: string) => Record<string, unknown>;
    setFieldValue: (field: string, value: unknown, shouldValidate?: boolean) => void;
    setFieldTouched?: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    setFieldError?: (field: string, message?: string) => void;
    setErrors?: (errors: Record<string, string>) => void;
    errors?: Record<string, unknown>;
    address: string;
    presentAddressFull: string;
    sameAsCurrent: boolean;
    onSameAsCurrentChange: (checked: boolean) => void;
    countryId?: string;
    stateId?: string;
    presentCountryId?: string;
    presentStateId?: string;
    setCountryId: (value: string | undefined) => void;
    setStateId: (value: string | undefined) => void;
    setPresentCountryId: (value: string | undefined) => void;
    setPresentStateId: (value: string | undefined) => void;
    countriesData?: Array<{ _id: string; name: string }>;
    statesData?: Array<{ _id: string; name: string }>;
    citiesData?: Array<{ _id: string; name: string }>;
    presentStatesData?: Array<{ _id: string; name: string }>;
    presentCitiesData?: Array<{ _id: string; name: string }>;
    stateFetching?: boolean;
    cityFetching?: boolean;
    presentStateFetching?: boolean;
    presentCityFetching?: boolean;
    getCountryName: (countryId: string) => string;
    getStateName: (stateId: string) => string;
    getCityName: (cityId: string) => string;
    getPresentStateName: (stateId: string) => string;
    getPresentCityName: (cityId: string) => string;
    getFieldErrorClass?: (fieldName: string) => string;
};

export const GuardAddressLocationFields = memo(function GuardAddressLocationFields({
    t,
    getFieldProps,
    setFieldValue,
    setFieldTouched,
    setFieldError,
    setErrors,
    errors,
    address,
    presentAddressFull,
    sameAsCurrent,
    onSameAsCurrentChange,
    countryId,
    stateId,
    presentCountryId,
    presentStateId,
    setCountryId,
    setStateId,
    setPresentCountryId,
    setPresentStateId,
    countriesData,
    statesData,
    citiesData,
    presentStatesData,
    presentCitiesData,
    stateFetching,
    cityFetching,
    presentStateFetching,
    presentCityFetching,
    getCountryName,
    getStateName,
    getCityName,
    getPresentStateName,
    getPresentCityName,
    getFieldErrorClass,
}: GuardAddressLocationFieldsProps) {
    const fieldErrorClass = (fieldName: string) => getFieldErrorClass?.(fieldName) ?? "";

    const touchField = (field: string) => {
        if (setFieldTouched) {
            markGuardFieldTouched(setFieldTouched, field);
        }
    };

    const clearError = (field: string) => {
        if (setFieldError) {
            clearGuardFieldErrorState({
                field,
                setFieldError,
                setErrors,
                errors,
            });
        }
    };

    return (
        <div className={cn("col-span-2", GUARD_ADDRESS_SECTION_CLASS)}>
            <div className="grid grid-cols-2 gap-6">
                {/* Permanent address column */}
                <div className="flex flex-col gap-4">
                    <label className="block text-md font-medium">
                        {t("guard_module.permanent_address")} <span className="text-red-600">*</span>
                    </label>

                    <div data-guard-field="countryId">
                        <label className="block text-md mb-2">
                            {t("site.country")} <span className="text-red-600">*</span>
                        </label>
                        <Select
                            value={getFieldProps("countryId").value as string}
                            onValueChange={(value) => {
                                setFieldValue("countryId", value, false);
                                setFieldValue("country", getCountryName(value), false);
                                setCountryId(value);
                                setFieldValue("stateId", "", false);
                                setFieldValue("state", "", false);
                                setFieldValue("cityId", "", false);
                                setFieldValue("city", "", false);
                                setStateId(undefined);
                                touchField("countryId");
                                clearError("countryId");
                            }}
                        >
                            <SelectTrigger className={cn("input-class h-10 text-md", fieldErrorClass("countryId"))}>
                                <SelectValue placeholder={t("site.select_country")} />
                            </SelectTrigger>
                            <SelectContent showSearch={true} searchPlaceholder={t("site.search_country") || "Search country..."}>
                                {countriesData?.map((country) => (
                                    <SelectItem key={country._id} value={country._id} className="text-md">
                                        {country.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <ErrorMessage name="countryId" component="p" className="text-red-600 text-sm mt-1" />
                    </div>

                    <div data-guard-field="stateId">
                        <label className="block text-md mb-2">{t("site.state")}</label>
                        <Select
                            value={getFieldProps("stateId").value as string}
                            onValueChange={(value) => {
                                setFieldValue("stateId", value, false);
                                setFieldValue("state", getStateName(value), false);
                                setStateId(value);
                                setFieldValue("cityId", "", false);
                                setFieldValue("city", "", false);
                                touchField("stateId");
                                clearError("stateId");
                            }}
                            disabled={!countryId}
                        >
                            <SelectTrigger className={cn("input-class h-10 text-md", fieldErrorClass("stateId"))}>
                                <SelectValue placeholder={t("site.select_state")} />
                            </SelectTrigger>
                            <SelectContent showSearch={true} searchPlaceholder={t("site.search_state") || "Search state..."}>
                                {statesData?.length === 0 ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                        {t("site.this_country_has_not_state")}
                                    </div>
                                ) : !countryId ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                        {t("site.select_country_first")}
                                    </div>
                                ) : statesData && statesData.length > 0 ? (
                                    statesData.map((state) => (
                                        <SelectItem key={state._id} value={state._id} className="text-md">
                                            {state.name}
                                        </SelectItem>
                                    ))
                                ) : null}
                            </SelectContent>
                        </Select>
                        <ErrorMessage name="stateId" component="p" className="text-red-600 text-sm mt-1" />
                    </div>

                    <div data-guard-field="cityId">
                        <label className="block text-md mb-2">{t("site.city")}</label>
                        <Select
                            value={getFieldProps("cityId").value as string}
                            onValueChange={(value) => {
                                setFieldValue("cityId", value, false);
                                setFieldValue("city", getCityName(value), false);
                                touchField("cityId");
                                clearError("cityId");
                            }}
                            disabled={!countryId}
                        >
                            <SelectTrigger className={cn("input-class h-10 text-md", fieldErrorClass("cityId"))}>
                                <SelectValue placeholder={t("site.select_city")} />
                            </SelectTrigger>
                            <SelectContent showSearch={true} searchPlaceholder={t("site.search_city") || "Search city..."}>
                                {stateFetching ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">{t("common.loading")}</div>
                                ) : statesData?.length === 0 ? (
                                    cityFetching ? (
                                        <div className="px-3 py-2 text-sm text-muted-foreground">{t("common.loading")}</div>
                                    ) : citiesData && citiesData.length > 0 ? (
                                        citiesData.map((city) => (
                                            <SelectItem key={city._id} value={city._id} className="text-md">
                                                {city.name}
                                            </SelectItem>
                                        ))
                                    ) : (
                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                            {t("site.this_country_has_not_city")}
                                        </div>
                                    )
                                ) : !stateId ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                        {t("site.select_state_first")}
                                    </div>
                                ) : cityFetching ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">{t("common.loading_cities")}</div>
                                ) : citiesData && citiesData.length > 0 ? (
                                    citiesData.map((city) => (
                                        <SelectItem key={city._id} value={city._id} className="text-md">
                                            {city.name}
                                        </SelectItem>
                                    ))
                                ) : (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                        {t("site.this_state_has_not_city")}
                                    </div>
                                )}
                            </SelectContent>
                        </Select>
                        <ErrorMessage name="cityId" component="p" className="text-red-600 text-sm mt-1" />
                    </div>

                    <GuardPermanentAddressTextField
                        t={t}
                        getFieldProps={getFieldProps}
                        setFieldValue={setFieldValue}
                        setFieldTouched={setFieldTouched}
                        setFieldError={setFieldError}
                        setErrors={setErrors}
                        errors={errors}
                        address={address}
                        fieldErrorClassName={fieldErrorClass("address")}
                    />
                </div>

                {/* Present address column */}
                <div className="flex flex-col gap-4">
                    <label className="block text-md font-medium">
                        {t("guard_module.present_address")}
                    </label>

                    <div data-guard-field="presentAddressCountryId">
                        <label className="block text-md mb-2">{t("site.country")}</label>
                        <Select
                            value={getFieldProps("presentAddressCountryId").value as string}
                            onValueChange={(value) => {
                                setFieldValue("presentAddressCountryId", value, false);
                                setFieldValue("presentAddressCountry", getCountryName(value), false);
                                setPresentCountryId(value);
                                setFieldValue("presentAddressStateId", "", false);
                                setFieldValue("presentAddressState", "", false);
                                setFieldValue("presentAddressCityId", "", false);
                                setFieldValue("presentAddressCity", "", false);
                                setPresentStateId(undefined);
                                touchField("presentAddressCountryId");
                                clearError("presentAddressCountryId");
                            }}
                            disabled={sameAsCurrent}
                        >
                            <SelectTrigger className={cn("input-class h-10 text-md", fieldErrorClass("presentAddressCountryId"))}>
                                <SelectValue placeholder={t("site.select_country")} />
                            </SelectTrigger>
                            <SelectContent showSearch={true} searchPlaceholder={t("site.search_country") || "Search country..."}>
                                {countriesData?.map((country) => (
                                    <SelectItem key={country._id} value={country._id} className="text-md">
                                        {country.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <ErrorMessage name="presentAddressCountryId" component="p" className="text-red-600 text-sm mt-1" />
                    </div>

                    <div data-guard-field="presentAddressStateId">
                        <label className="block text-md mb-2">{t("site.state")}</label>
                        <Select
                            value={getFieldProps("presentAddressStateId").value as string}
                            onValueChange={(value) => {
                                setFieldValue("presentAddressStateId", value, false);
                                setFieldValue("presentAddressState", getPresentStateName(value), false);
                                setPresentStateId(value);
                                setFieldValue("presentAddressCityId", "", false);
                                setFieldValue("presentAddressCity", "", false);
                                touchField("presentAddressStateId");
                                clearError("presentAddressStateId");
                            }}
                            disabled={sameAsCurrent || !presentCountryId}
                        >
                            <SelectTrigger className={cn("input-class h-10 text-md", fieldErrorClass("presentAddressStateId"))}>
                                <SelectValue placeholder={t("site.select_state")} />
                            </SelectTrigger>
                            <SelectContent showSearch={true} searchPlaceholder={t("site.search_state") || "Search state..."}>
                                {presentStatesData?.length === 0 ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                        {t("site.this_country_has_not_state")}
                                    </div>
                                ) : !presentCountryId ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                        {t("site.select_country_first")}
                                    </div>
                                ) : presentStatesData && presentStatesData.length > 0 ? (
                                    presentStatesData.map((state) => (
                                        <SelectItem key={state._id} value={state._id} className="text-md">
                                            {state.name}
                                        </SelectItem>
                                    ))
                                ) : null}
                            </SelectContent>
                        </Select>
                        <ErrorMessage name="presentAddressStateId" component="p" className="text-red-600 text-sm mt-1" />
                    </div>

                    <div data-guard-field="presentAddressCityId">
                        <label className="block text-md mb-2">{t("site.city")}</label>
                        <Select
                            value={getFieldProps("presentAddressCityId").value as string}
                            onValueChange={(value) => {
                                setFieldValue("presentAddressCityId", value, false);
                                setFieldValue("presentAddressCity", getPresentCityName(value), false);
                                touchField("presentAddressCityId");
                                clearError("presentAddressCityId");
                            }}
                            disabled={sameAsCurrent || !presentStateId}
                        >
                            <SelectTrigger className={cn("input-class h-10 text-md", fieldErrorClass("presentAddressCityId"))}>
                                <SelectValue placeholder={t("site.select_city")} />
                            </SelectTrigger>
                            <SelectContent showSearch={true} searchPlaceholder={t("site.search_city") || "Search city..."}>
                                {presentStateFetching ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">{t("common.loading")}</div>
                                ) : presentStatesData?.length === 0 ? (
                                    presentCityFetching ? (
                                        <div className="px-3 py-2 text-sm text-muted-foreground">{t("common.loading")}</div>
                                    ) : presentCitiesData && presentCitiesData.length > 0 ? (
                                        presentCitiesData.map((city) => (
                                            <SelectItem key={city._id} value={city._id} className="text-md">
                                                {city.name}
                                            </SelectItem>
                                        ))
                                    ) : (
                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                            {t("site.this_country_has_not_city")}
                                        </div>
                                    )
                                ) : !presentStateId ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                        {t("site.select_state_first")}
                                    </div>
                                ) : presentCityFetching ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">{t("common.loading_cities")}</div>
                                ) : presentCitiesData && presentCitiesData.length > 0 ? (
                                    presentCitiesData.map((city) => (
                                        <SelectItem key={city._id} value={city._id} className="text-md">
                                            {city.name}
                                        </SelectItem>
                                    ))
                                ) : (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                        {t("site.this_state_has_not_city")}
                                    </div>
                                )}
                            </SelectContent>
                        </Select>
                        <ErrorMessage name="presentAddressCityId" component="p" className="text-red-600 text-sm mt-1" />
                    </div>

                    <GuardPresentAddressTextField
                        t={t}
                        getFieldProps={getFieldProps}
                        setFieldValue={setFieldValue}
                        setFieldTouched={setFieldTouched}
                        presentAddressFull={presentAddressFull}
                        sameAsPermanent={sameAsCurrent}
                        onSameAsPermanentChange={onSameAsCurrentChange}
                        disabled={sameAsCurrent}
                        fieldErrorClassName={fieldErrorClass("presentAddressFull")}
                    />
                </div>
            </div>
        </div>
    );
});

