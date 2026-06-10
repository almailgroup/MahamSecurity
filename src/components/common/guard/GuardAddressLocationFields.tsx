"use client";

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
import { clearGuardFieldError, markGuardFieldTouched } from "@/components/common/guard/guardFormValidation";
import { cn } from "@/lib/utils";

type GuardAddressLocationFieldsProps = {
    t: (key: string) => string;
    getFieldProps: (name: string) => Record<string, unknown>;
    setFieldValue: (field: string, value: unknown) => void;
    setFieldTouched?: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    setFieldError?: (field: string, message?: string) => void;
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
    validateField?: (field: string) => Promise<unknown> | void;
};

export const GuardAddressLocationFields = ({
    t,
    getFieldProps,
    setFieldValue,
    setFieldTouched,
    setFieldError,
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
    validateField,
}: GuardAddressLocationFieldsProps) => {
    const fieldErrorClass = (fieldName: string) => getFieldErrorClass?.(fieldName) ?? "";

    const touchField = (field: string) => {
        if (setFieldTouched) {
            markGuardFieldTouched(setFieldTouched, field);
        }
    };

    const clearError = (field: string) => {
        if (setFieldError) {
            clearGuardFieldError(setFieldError, field);
        }
        if (setFieldTouched) {
            setFieldTouched(field, true, true);
        }
        void validateField?.(field);
    };

    return (
        <div className="col-span-2 grid grid-cols-2 gap-4">
            <div>
                <label className="block text-md mb-2">
                    {t("guard_module.permanent_address")} <span className="text-red-600">*</span>
                </label>
                <div className="space-y-4">
                    <div data-guard-field="countryId">
                        <label className="block text-md mb-2">
                            {t("site.country")} <span className="text-red-600">*</span>
                        </label>
                        <Select
                            value={getFieldProps("countryId").value as string}
                            onValueChange={(value) => {
                                setFieldValue("countryId", value);
                                setFieldValue("country", getCountryName(value));
                                setCountryId(value);
                                setFieldValue("stateId", "");
                                setFieldValue("state", "");
                                setFieldValue("cityId", "");
                                setFieldValue("city", "");
                                setStateId(undefined);
                                touchField("countryId");
                                clearError("countryId");
                            }}
                        >
                            <SelectTrigger className={cn("input-class h-10 text-md", fieldErrorClass("countryId"))}>
                                <SelectValue placeholder={t("site.select_country")} />
                            </SelectTrigger>
                            <SelectContent>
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
                                setFieldValue("stateId", value);
                                setFieldValue("state", getStateName(value));
                                setStateId(value);
                                setFieldValue("cityId", "");
                                setFieldValue("city", "");
                                touchField("stateId");
                                clearError("stateId");
                            }}
                            disabled={!countryId}
                        >
                            <SelectTrigger className={cn("input-class h-10 text-md", fieldErrorClass("stateId"))}>
                                <SelectValue placeholder={t("site.select_state")} />
                            </SelectTrigger>
                            <SelectContent>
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
                                setFieldValue("cityId", value);
                                setFieldValue("city", getCityName(value));
                                touchField("cityId");
                                clearError("cityId");
                            }}
                            disabled={!countryId}
                        >
                            <SelectTrigger className={cn("input-class h-10 text-md", fieldErrorClass("cityId"))}>
                                <SelectValue placeholder={t("site.select_city")} />
                            </SelectTrigger>
                            <SelectContent>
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
                        address={address}
                        fieldErrorClassName={fieldErrorClass("address")}
                    />
                </div>
            </div>

            <div>
                <label className="block text-md mb-2">{t("guard_module.present_address")}</label>
                <div className="space-y-4">
                    <div data-guard-field="presentAddressCountryId">
                        <label className="block text-md mb-2">{t("site.country")}</label>
                        <Select
                            value={getFieldProps("presentAddressCountryId").value as string}
                            onValueChange={(value) => {
                                setFieldValue("presentAddressCountryId", value);
                                setFieldValue("presentAddressCountry", getCountryName(value));
                                setPresentCountryId(value);
                                setFieldValue("presentAddressStateId", "");
                                setFieldValue("presentAddressState", "");
                                setFieldValue("presentAddressCityId", "");
                                setFieldValue("presentAddressCity", "");
                                setPresentStateId(undefined);
                                touchField("presentAddressCountryId");
                                clearError("presentAddressCountryId");
                            }}
                            disabled={sameAsCurrent}
                        >
                            <SelectTrigger
                                className={cn("input-class h-10 text-md", fieldErrorClass("presentAddressCountryId"))}
                            >
                                <SelectValue placeholder={t("site.select_country")} />
                            </SelectTrigger>
                            <SelectContent>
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
                                setFieldValue("presentAddressStateId", value);
                                setFieldValue("presentAddressState", getPresentStateName(value));
                                setPresentStateId(value);
                                setFieldValue("presentAddressCityId", "");
                                setFieldValue("presentAddressCity", "");
                                touchField("presentAddressStateId");
                                clearError("presentAddressStateId");
                            }}
                            disabled={sameAsCurrent || !presentCountryId}
                        >
                            <SelectTrigger
                                className={cn("input-class h-10 text-md", fieldErrorClass("presentAddressStateId"))}
                            >
                                <SelectValue placeholder={t("site.select_state")} />
                            </SelectTrigger>
                            <SelectContent>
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
                                setFieldValue("presentAddressCityId", value);
                                setFieldValue("presentAddressCity", getPresentCityName(value));
                                touchField("presentAddressCityId");
                                clearError("presentAddressCityId");
                            }}
                            disabled={sameAsCurrent || !presentStateId}
                        >
                            <SelectTrigger
                                className={cn("input-class h-10 text-md", fieldErrorClass("presentAddressCityId"))}
                            >
                                <SelectValue placeholder={t("site.select_city")} />
                            </SelectTrigger>
                            <SelectContent>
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
};
