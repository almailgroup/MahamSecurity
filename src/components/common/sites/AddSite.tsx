"use client";
import { Button } from "@/components/ui/button";
import { useState, useMemo, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery } from "react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Loader } from "lucide-react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { handleApiError } from "@/lib/validation";
import { citiesList, countriesList, stateList } from "@/actions/authAction";
import { addSite } from "@/actions/siteAction";
import { InputIcon } from "@/components/ui/input-icon";
import { InputPassWord } from "@/components/ui/input-password";
import PhoneInput from "@/components/ui/phone-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { siteValidationSchema } from "@/validation/validations";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { kmInputToMetersForMapPreview, parseKmInputToStoredKm, sanitizeKmRadiusInput } from "@/lib/siteRadius";
import {
    createGuardFormSubmitHandler,
    createGuardTextFieldProps,
    handleGuardFormFieldInteraction,
} from "@/components/common/guard/guardFormValidation";

const isValidLatitudeValue = (value: string): boolean => {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) return false;
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= -90 && num <= 90;
};

const isValidLongitudeValue = (value: string): boolean => {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) return false;
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= -180 && num <= 180;
};

const isDialCodeOnlyMobileValue = (value: string) => {
    const subscriberDigits = String(value).trim().replace(/^\+\d+\s*/, "").replace(/\D/g, "");
    return subscriberDigits.length === 0;
};

const SITE_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/;

const getSitePasswordDisplayError = (value: string, t: (key: string) => string): string | undefined => {
    const password = (value ?? "").trim();
    if (!password) {
        return t("guard_module.password_required");
    }
    if (!SITE_PASSWORD_REGEX.test(password)) {
        return t("change_password.password_format");
    }
    return undefined;
};

const SiteLocationPicker = dynamic(() => import("./SiteLocationPicker"), {
    ssr: false,
    loading: () => <div className="h-[400px] w-full animate-pulse rounded-md border border-border bg-muted" />,
});

const AddSite = ({ t }: { t: (key: string) => string }) => {
    const { navigateTo } = useAppNavigation();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const [countryId, setCountryId] = useState<any>();
    const [stateId, setStateId] = useState<any>();
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);
    const mobileSyncSuppressedRef = useRef(true);

    const schema = siteValidationSchema(t);
    const siteFieldValidator = useMemo(() => {
        return async (formValues: Record<string, unknown>) => {
            try {
                schema.parse(formValues);
                return {};
            } catch (error: unknown) {
                const issues = (error as { issues?: { path: (string | number)[]; message: string }[] })?.issues ?? [];
                return issues.reduce<Record<string, string>>((acc, issue) => {
                    const field = issue.path?.[0];
                    if (field !== undefined && field !== null) {
                        acc[String(field)] = issue.message;
                    }
                    return acc;
                }, {});
            }
        };
    }, [schema]);

    // country list
    const { data: countriesData, isFetching: countryFetching } = useQuery(
        useMemo(() => ["list-countries"], []),
        async () => {
            const response = await countriesList({ params: { isAll: 1 } });
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    // state list
    const { data: statesData, isFetching: stateFetching } = useQuery(
        useMemo(() => ["list-states", countryId], [countryId]),
        async () => {
            if (countryId) {
                const response = await stateList(countryId);
                return response?.data;
            }
        },
        {
            enabled: !!countryId,
            refetchOnWindowFocus: false,
        }
    );

    // city list
    const { data: citiesData, isFetching: cityFetching } = useQuery(
        useMemo(() => ["list-cities", stateId], [stateId]),
        async () => {
            if (stateId) {
                const response = await citiesList(stateId);
                return response?.data;
            }
        },
        {
            enabled: !!stateId,
            refetchOnWindowFocus: false,
        }
    );



    const formik = useFormik({
        initialValues: {
            name: "",
            email: "",
            mobile: "",
            password: "",
            address: "",
            // street: "",
            city: "",
            state: "",
            country: "",
            // zipcode: "",
            countryId: "",
            stateId: "",
            cityId: "",
            latitude: "22.307158",
            longitude: "73.181221",
            allowedRadius: "",
            selfieReminderCount: "",
            selfieActionTimeoutMinutes: "",
        },
        validateOnMount: false,
        validateOnBlur: false,
        validateOnChange: false,
        validate: siteFieldValidator,
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                await addSiteApi(values);
            } catch (error) {
                setBtnLoading(false);
            }
        },
    });

    // Add Site
    const { mutateAsync: addSiteApi } = useMutation(
        async (data: any) => {
            return await addSite({
                ...data,
                latitude: Number(data.latitude),
                longitude: Number(data.longitude),
                allowedRadius: parseKmInputToStoredKm(data.allowedRadius),
                selfieReminderCount:
                    data.selfieReminderCount === "" || data.selfieReminderCount == null
                        ? undefined
                        : Number(data.selfieReminderCount),
                selfieActionTimeoutMinutes:
                    data.selfieActionTimeoutMinutes === "" || data.selfieActionTimeoutMinutes == null
                        ? undefined
                        : Number(data.selfieActionTimeoutMinutes),
            });
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data.message);
                    router.push(`list`);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    // Helper function to find country name by ID
    const getCountryName = (countryId: string) => {
        const country = countriesData?.find((c: any) => c._id === countryId);
        return country?.name || "";
    };

    // Helper function to find state name by ID
    const getStateName = (stateId: string) => {
        const state = statesData?.find((s: any) => s._id === stateId);
        return state?.name || "";
    };

    // Helper function to find city name by ID
    const getCityName = (cityId: string) => {
        const city = citiesData?.find((c: any) => c._id === cityId);
        return city?.name || "";
    };

    // const handleCountryChange = useCallback(
    //     (value: string) => {
    //         const countryName = getCountryName(value)
    //         formik.setFieldValue("countryId", value)
    //         formik.setFieldValue("country", countryName)
    //         setCountryId(value)
    //         formik.setFieldTouched("countryId", false)
    //         formik.setFieldValue("stateId", "")
    //         formik.setFieldValue("state", "")
    //         formik.setFieldValue("cityId", "")
    //         formik.setFieldValue("city", "")
    //         setStateId("")
    //     },
    //     [formik.setFieldValue, setCountryId, setStateId],
    // )

    // // Memoize the country select component
    // const CountrySelect = useMemo(
    //     () => (
    //         <div>
    //             <label className="block text-md font-medium mb-2">{t("site.country")}</label>
    //             <Select value={formik.values.countryId} onValueChange={handleCountryChange}>
    //                 <SelectTrigger className="input-class h-10 text-md">
    //                     <SelectValue placeholder={t("site.select_country")} />
    //                 </SelectTrigger>
    //                 <SelectContent>
    //                     {countriesData?.map((country: any) => (
    //                         <SelectItem key={country._id} value={country._id} className="text-md">
    //                             {country.name}
    //                         </SelectItem>
    //                     ))}
    //                 </SelectContent>
    //             </Select>
    //             <ErrorMessage name="countryId" component="p" className="text-red-600 text-md mt-1" />
    //         </div>
    //     ),
    //     [formik.values.countryId, countriesData, handleCountryChange, t],
    // )

    // const handleStateChange = useCallback(
    //     (value: string) => {
    //         formik.setFieldValue("stateId", value)
    //         formik.setFieldValue("state", getStateName(value))
    //         setStateId(value)
    //         formik.setFieldValue("cityId", "")
    //         formik.setFieldValue("city", "")
    //     },
    //     [formik.setFieldValue, setStateId],
    // )

    // const StateSelect = useMemo(
    //     () => (
    //         <div>
    //             <label className="block text-md font-medium mb-2">{t("site.state")}</label>
    //             <Select value={formik.values.stateId} onValueChange={handleStateChange} disabled={!countryId || stateFetching}>
    //                 <SelectTrigger className="input-class h-10 text-md">
    //                     <SelectValue placeholder={t("site.select_state")} />
    //                 </SelectTrigger>
    //                 <SelectContent>
    //                     {statesData && statesData.length > 0 ? (
    //                         statesData?.map((state: any) => (
    //                             <SelectItem key={state._id} value={state._id} className="text-md">
    //                                 {state.name}
    //                             </SelectItem>
    //                         ))
    //                     ) : (
    //                         <div className="px-3 py-2 text-sm text-muted-foreground">{t("general_module.no_state_found")}</div>
    //                     )}
    //                 </SelectContent>
    //             </Select>
    //             <ErrorMessage name="stateId" component="p" className="text-red-600 text-md mt-1" />
    //         </div>
    //     ),
    //     [formik.values.stateId, statesData, handleStateChange, t],
    // )

    // const handleCityChange = useCallback(
    //     (value: string) => {
    //         formik.setFieldValue("cityId", value)
    //         formik.setFieldValue("city", getCityName(value))
    //     },
    //     [formik.setFieldValue],
    // )

    // const CitySelect = useMemo(
    //     () => (
    //         <div>
    //             <label className="block text-md font-medium mb-2">{t("site.city")}</label>
    //             <Select value={formik.values.cityId} onValueChange={handleCityChange} disabled={!stateId || cityFetching}>
    //                 <SelectTrigger className="input-class h-10 text-md">
    //                     <SelectValue placeholder={t("site.select_city")} />
    //                 </SelectTrigger>
    //                 <SelectContent>
    //                     {citiesData && citiesData.length > 0 ? (
    //                         citiesData?.map((city: any) => (
    //                             <SelectItem key={city._id} value={city._id} className="text-md">
    //                                 {city.name}
    //                             </SelectItem>
    //                         ))
    //                     ) : (
    //                         <div className="px-3 py-2 text-sm text-muted-foreground">{t("general_module.no_city_found")}</div>
    //                     )}
    //                 </SelectContent>
    //             </Select>
    //             <ErrorMessage name="cityId" component="p" className="text-red-600 text-md mt-1" />
    //         </div>
    //     ),
    //     [formik.values.cityId, citiesData, handleCityChange, t],
    // )

    // const handleClickLocationData = (data: any) => {
    //     if (data) {
    //         setAllLocationData(data)

    //         // Update form fields with the location data
    //         const locationDetails = data.locationDetails;
    //         const formattedAddress = data.formattedAdd;

    //         // Set the main address field
    //         setFieldValue("address", formattedAddress || "");

    //         // Set individual address components
    //         if (locationDetails) {
    //             setFieldValue("street", locationDetails.address1 || locationDetails.street || "");
    //             setFieldValue("city", locationDetails.city || locationDetails.locality || "");
    //             setFieldValue("state", locationDetails.state || "");
    //             setFieldValue("country", locationDetails.country || "");
    //             setFieldValue("zipcode", locationDetails.zipCode || "");

    //             // Auto-select corresponding country, state, and city from dropdowns
    //             autoSelectLocationDropdowns(locationDetails);
    //         }
    //         // Set coordinates
    //         if (data.markerPosition) {
    //             setFieldValue("coordinates", [data.markerPosition.lng, data.markerPosition.lat]);
    //         }
    //         setLocationFiledDisable(false)
    //     }
    // }

    // // Auto select country, state, and city when selecting location
    // const autoSelectLocationDropdowns = async (locationDetails: any) => {
    //     try {
    //         // 1. Find and select country
    //         if (locationDetails.country && countriesData) {
    //             const matchedCountry = countriesData.find((country: any) =>
    //                 country.name.toLowerCase() === locationDetails.country.toLowerCase()
    //             );

    //             if (matchedCountry) {
    //                 setFieldValue("countryId", matchedCountry._id);
    //                 setCountryId(matchedCountry._id);

    //                 // Wait a bit for state data to load
    //                 setTimeout(async () => {
    //                     // 2. Find and select state
    //                     if (locationDetails.state) {
    //                         const stateResponse = await stateList(matchedCountry._id);
    //                         const statesData = stateResponse?.data;

    //                         if (statesData) {
    //                             const matchedState = statesData.find((state: any) =>
    //                                 state.name.toLowerCase() === locationDetails.state.toLowerCase()
    //                             );

    //                             if (matchedState) {
    //                                 setFieldValue("stateId", matchedState._id);
    //                                 setStateId(matchedState._id);

    //                                 // Wait a bit for city data to load
    //                                 setTimeout(async () => {
    //                                     // 3. Find and select city
    //                                     if (locationDetails.city || locationDetails.locality) {
    //                                         const cityResponse = await citiesList(matchedState._id);
    //                                         const citiesData = cityResponse?.data;

    //                                         if (citiesData) {
    //                                             const cityName = locationDetails.city || locationDetails.locality;
    //                                             const matchedCity = citiesData.find((city: any) =>
    //                                                 city.name.toLowerCase() === cityName.toLowerCase()
    //                                             );

    //                                             if (matchedCity) {
    //                                                 setFieldValue("cityId", matchedCity._id);
    //                                             }
    //                                         }
    //                                     }
    //                                 }, 500);
    //                             }
    //                         }
    //                     }
    //                 }, 500);
    //             }
    //         }
    //     } catch (error) {
    //         console.error("Error auto-selecting location dropdowns:", error);
    //     }
    // }

    // const handleFindLocation = () => {
    //     setIsModalOpen(true);
    // };

    const {
        handleSubmit,
        getFieldProps,
        setFieldError,
        setFieldValue,
        setFieldTouched,
        setErrors,
        validateForm,
        validateField,
        values,
        errors,
    } = formik;

    const errorsRef = useRef<Record<string, unknown>>({});
    errorsRef.current = errors;

    const clearCoordinateFieldErrors = useCallback(
        (fields: Array<"latitude" | "longitude"> = ["latitude", "longitude"]) => {
            for (const fieldName of fields) {
                setFieldError(fieldName, undefined);
            }
            const nextErrors = { ...(errorsRef.current as Record<string, string>) };
            for (const fieldName of fields) {
                delete nextErrors[fieldName];
            }
            setErrors(nextErrors);
            errorsRef.current = nextErrors;
        },
        [setFieldError, setErrors]
    );

    const handleCoordinateChange = useCallback(
        (fieldName: "latitude" | "longitude", isValid: (value: string) => boolean) =>
            (event: React.ChangeEvent<HTMLInputElement>) => {
                const value = event.target.value;
                setFieldValue(fieldName, value, false);
                setFieldTouched(fieldName, true, false);
                if (isValid(value)) {
                    clearCoordinateFieldErrors([fieldName]);
                }
            },
        [setFieldValue, setFieldTouched, clearCoordinateFieldErrors]
    );

    const handleCoordinateBlur = useCallback(
        (fieldName: "latitude" | "longitude") =>
            async (event: React.FocusEvent<HTMLInputElement>) => {
                const trimmed = event.target.value.trim();
                if (trimmed !== event.target.value) {
                    setFieldValue(fieldName, trimmed, false);
                }
                setFieldTouched(fieldName, true, false);
                const fieldErrors = await siteFieldValidator({ ...values, [fieldName]: trimmed });
                if (fieldErrors[fieldName]) {
                    setFieldError(fieldName, fieldErrors[fieldName]);
                    const nextErrors = {
                        ...(errorsRef.current as Record<string, string>),
                        [fieldName]: fieldErrors[fieldName],
                    };
                    setErrors(nextErrors);
                    errorsRef.current = nextErrors;
                } else {
                    clearCoordinateFieldErrors([fieldName]);
                }
            },
        [setFieldValue, setFieldTouched, siteFieldValidator, values, setFieldError, setErrors, clearCoordinateFieldErrors]
    );

    const handleMapPositionChange = useCallback(
        (lat: number, lng: number) => {
            setFieldValue("latitude", lat.toFixed(6), false);
            setFieldValue("longitude", lng.toFixed(6), false);
            clearCoordinateFieldErrors(["latitude", "longitude"]);
        },
        [setFieldValue, clearCoordinateFieldErrors]
    );

    const validateSiteField = useCallback(
        async (fieldName: string, fieldValue: unknown) => {
            const fieldErrors = await siteFieldValidator({ ...values, [fieldName]: fieldValue });
            setFieldError(fieldName, fieldErrors[fieldName]);
        },
        [siteFieldValidator, values, setFieldError]
    );

    const onSiteFormSubmit = useMemo(
        () =>
            createGuardFormSubmitHandler({
                validateForm,
                setErrors,
                setFieldError,
                setFieldTouched,
                setSubmitAttempted,
                handleSubmit,
                formRef,
                t,
                skipPairNormalization: true,
            }),
        [validateForm, setErrors, setFieldError, setFieldTouched, handleSubmit, t]
    );

    const siteTextFieldHandlers = useMemo(
        () => ({
            setFieldValue,
            setFieldTouched,
            validateField,
        }),
        [setFieldValue, setFieldTouched, validateField]
    );

    const getSiteTextFieldProps = useCallback(
        (fieldName: string, options?: { blockSpaces?: boolean }) => {
            const props = createGuardTextFieldProps(fieldName, getFieldProps as any, siteTextFieldHandlers, options);

            return {
                ...props,
                onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                    props.onChange?.(event);
                    void validateSiteField(fieldName, event.target.value);
                },
                onBlur: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                    props.onBlur?.(event);
                    void validateSiteField(fieldName, event.target.value.trim());
                },
            };
        },
        [getFieldProps, siteTextFieldHandlers, validateSiteField]
    );

    const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setFieldValue("email", value, false);
        setFieldTouched("email", true, false);
        void validateSiteField("email", value);
    };

    const markMobileUserInteracted = useCallback(() => {
        mobileSyncSuppressedRef.current = false;
    }, []);

    const handleMobileFieldValueChange = useCallback(
        (value: string) => {
            if (!isDialCodeOnlyMobileValue(value)) {
                mobileSyncSuppressedRef.current = false;
            }

            if (isDialCodeOnlyMobileValue(value) && mobileSyncSuppressedRef.current && !submitAttempted) {
                return;
            }

            setFieldValue("mobile", value, false);
            setFieldTouched("mobile", true, false);
            void validateSiteField("mobile", value);
        },
        [setFieldValue, setFieldTouched, validateSiteField, submitAttempted]
    );

    const handleMobileBlur = useCallback(() => {
        if (mobileSyncSuppressedRef.current && !submitAttempted) {
            return;
        }

        setFieldTouched("mobile", true, false);
        void validateSiteField("mobile", values.mobile);
    }, [setFieldTouched, validateSiteField, values.mobile, submitAttempted]);

    return (
        <Card className="mb-6">
            <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                {/* <CardTitle>{t("site.add_site")}</CardTitle> */}
                <div className="flex justify-end items-center gap-2">
                    <Button className={"ps-2"} size={"sm"} onClick={() => navigateTo("site/list")}>
                        <ArrowLeft className="me-1" /> {t("general_module.back")}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form
                            ref={formRef}
                            onSubmit={onSiteFormSubmit}
                            onChange={(e) => handleGuardFormFieldInteraction(setFieldTouched, e)}
                            onBlur={(e) => handleGuardFormFieldInteraction(setFieldTouched, e)}
                            className="space-y-6 px-6 py-4"
                        >
                            {/* Form Fields Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                {/* Name */}
                                <div data-guard-field="name">
                                    <label htmlFor="name" className="block text-md font-medium mb-2">
                                        {t("site.site_name")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <InputIcon
                                        id="name"
                                        type="text"
                                        placeholder={t("site.enter_site_name")}
                                        {...getSiteTextFieldProps("name")}
                                        onKeyDown={(e) => {
                                            const allowedRegex = /^[a-zA-Z0-9 ]$/;
                                            if (
                                                // allow control keys
                                                e.key.length === 1 &&
                                                !allowedRegex.test(e.key)
                                            ) {
                                                e.preventDefault();
                                            }
                                        }}
                                    />
                                    <ErrorMessage name="name" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Email */}
                                <div data-guard-field="email">
                                    <label className="block text-md font-medium mb-2">
                                        {t("site.email")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <InputIcon
                                        type="email"
                                        placeholder={t("site.enter_email")}
                                        {...getSiteTextFieldProps("email")}
                                        onChange={handleEmailChange}
                                        autoComplete="email"
                                        id="email"
                                    />
                                    <ErrorMessage name="email" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Mobile */}
                                <div
                                    id="mobile"
                                    onPointerDown={markMobileUserInteracted}
                                    onKeyDownCapture={markMobileUserInteracted}
                                    onChange={(event) => {
                                        if (mobileSyncSuppressedRef.current && !submitAttempted) {
                                            event.stopPropagation();
                                        }
                                    }}
                                >
                                    <label className="block text-md font-medium mb-2">
                                        {t("site.mobile")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <PhoneInput
                                        field={{
                                            value: formik.values.mobile,
                                            onChange: handleMobileFieldValueChange,
                                            onBlur: handleMobileBlur,
                                        }}
                                    />
                                    <ErrorMessage name="mobile" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                              {/* Password */}
                                <div data-guard-field="password">
                                    <label htmlFor="password" className="block text-md font-medium mb-2">
                                        {t("site.password")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <InputPassWord
                                        id="password"
                                        placeholder={t("site.enter_password")}
                                        {...getSiteTextFieldProps("password", { blockSpaces: true })}
                                        autoComplete="new-password"
                                    />
                                    {formik.errors.password && (
                                        <p className="text-red-600 text-md mt-1">
                                            {getSitePasswordDisplayError(values.password, t)}
                                        </p>
                                    )}
                                </div>

                                {/* <div>
                                        <label className="block text-md font-medium mb-2">
                                            {t("site.password")}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <InputPassWord
                                            type="text"
                                            placeholder={t("site.enter_password")}
                                            {...getFieldProps("password")}
                                            autoComplete="new-password"
                                            id="password"
                                        />
                                        <ErrorMessage name="password" component="p" className="text-red-600 text-md mt-1" />
                                    </div> */}

                                {/* Location */}
                                <div data-guard-field="address">
                                    <label className="block text-md font-medium mb-2">
                                        {t("site.address")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <div className="relative">
                                        <InputIcon
                                            id="address"
                                            type="text"
                                            placeholder={t("site.enter_address")}
                                            {...getSiteTextFieldProps("address")}
                                        // disabled={locationFiledDisable}
                                        />
                                        {/* <span className="absolute top-1/2 right-4 -translate-y-1/2">
                                                <LocateFixed
                                                    className="w-6 h-6 text-primary cursor-pointer"
                                                    onClick={handleFindLocation}
                                                />
                                            </span> */}
                                    </div>
                                    <ErrorMessage name="address" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* Country */}
                                <div data-guard-field="countryId">
                                    {/* {CountrySelect} */}
                                    <label className="block text-md font-medium mb-2">
                                        {t("site.country")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Select
                                        value={getFieldProps("countryId").value}
                                        onValueChange={(value) => {
                                            setFieldValue("countryId", value, false);
                                            setFieldValue("country", getCountryName(value));
                                            setCountryId(value);
                                            setFieldValue("stateId", "");
                                            setFieldValue("state", "");
                                            setFieldValue("cityId", "");
                                            setFieldValue("city", "");
                                            setStateId(undefined);
                                            setFieldTouched("countryId", true, false);
                                            void validateSiteField("countryId", value);
                                        }}
                                    >
                                        <SelectTrigger className="input-class h-10 text-md">
                                            <SelectValue placeholder={t("site.select_country")} />
                                        </SelectTrigger>
                                        <SelectContent
                                            showSearch={true}
                                            searchPlaceholder={t("site.search_country") || "Search country..."}
                                        >
                                            {countriesData?.map((country: any) => (
                                                <SelectItem key={country._id} value={country._id} className="text-md">
                                                    {country.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="countryId" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* State */}
                                <div>
                                    {/* {StateSelect} */}
                                    <label className="block text-md font-medium mb-2">{t("site.state")}</label>
                                    <Select
                                        value={getFieldProps("stateId").value}
                                        onValueChange={(value) => {
                                            setFieldValue("stateId", value);
                                            setFieldValue("state", getStateName(value)); // Set state name
                                            setStateId(value);
                                            setFieldValue("cityId", "");
                                            setFieldValue("city", ""); // Clear city name
                                        }}
                                        disabled={!countryId}
                                    >
                                        <SelectTrigger className="input-class h-10 text-md">
                                            <SelectValue placeholder={t("site.select_state")} />
                                        </SelectTrigger>
                                        <SelectContent
                                            showSearch={true}
                                            searchPlaceholder={t("site.search_state") || "Search state..."}
                                        >
                                            {statesData?.length == 0 ? (
                                                <div className="px-3 py-2 text-sm text-muted-foreground">
                                                    {t("site.this_country_has_not_state")}
                                                </div>
                                            ) : !countryId ? (
                                                <div className="px-3 py-2 text-sm text-muted-foreground">
                                                    {t("site.select_country_first")}
                                                </div>
                                            ) : statesData && statesData?.length > 0 ? (
                                                statesData?.map((state: any) => (
                                                    <SelectItem key={state._id} value={state._id} className="text-md">
                                                        {state.name}
                                                    </SelectItem>
                                                ))
                                            ) : (
                                                ""
                                            )}
                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="stateId" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                {/* City */}
                                <div>
                                    {/* {CitySelect} */}
                                    <label className="block text-md font-medium mb-2">{t("site.city")}</label>
                                    <Select
                                        value={getFieldProps("cityId").value}
                                        onValueChange={(value) => {
                                            setFieldValue("cityId", value);
                                            setFieldValue("city", getCityName(value)); // Set city name
                                        }}
                                        disabled={!countryId}
                                    >
                                        <SelectTrigger className="input-class h-10 text-md">
                                            <SelectValue placeholder={t("site.select_city")} />
                                        </SelectTrigger>
                                        <SelectContent
                                            showSearch={true}
                                            searchPlaceholder={t("site.search_city") || "Search city..."}
                                        >
                                            {stateFetching ? (
                                                <div className="px-3 py-2 text-sm text-muted-foreground">{t("common.loading")}</div>
                                            ) : statesData?.length == 0 ? (
                                                cityFetching ? (
                                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                                        {t("common.loading_cities")}
                                                    </div>
                                                ) : citiesData && citiesData.length > 0 ? (
                                                    citiesData?.map((city: any) => (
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
                                                <div className="px-3 py-2 text-sm text-muted-foreground">
                                                    {t("common.loading_cities")}
                                                </div>
                                            ) : citiesData && citiesData.length > 0 ? (
                                                citiesData?.map((city: any) => (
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
                                    <ErrorMessage name="cityId" component="p" className="text-red-600 text-md mt-1" />
                                </div>

                                <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div className="space-y-5">
                                        <div data-guard-field="latitude">
                                            <label htmlFor="latitude" className="block text-md font-medium mb-2">
                                                {t("site.latitude")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <InputIcon
                                                id="latitude"
                                                name="latitude"
                                                type="text"
                                                inputMode="decimal"
                                                placeholder={t("site.enter_latitude")}
                                                value={values.latitude}
                                                onChange={handleCoordinateChange("latitude", isValidLatitudeValue)}
                                                onBlur={handleCoordinateBlur("latitude")}
                                            />
                                            <ErrorMessage name="latitude" component="p" className="text-red-600 text-md mt-1" />
                                        </div>
                                        <div data-guard-field="allowedRadius">
                                            <label htmlFor="allowedRadius" className="block text-md font-medium mb-2">
                                                {t("site.allowed_radius")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <InputIcon
                                                id="allowedRadius"
                                                type="text"
                                                inputMode="decimal"
                                                placeholder={t("site.enter_allowed_radius")}
                                                {...getSiteTextFieldProps("allowedRadius")}
                                                onChange={(e) => {
                                                    const sanitized = sanitizeKmRadiusInput(e.target.value);
                                                    setFieldValue("allowedRadius", sanitized, false);
                                                    setFieldTouched("allowedRadius", true, false);
                                                    void validateSiteField("allowedRadius", sanitized);
                                                }}
                                            />
                                            <p className="text-muted-foreground text-sm mt-1">{t("site.allowed_radius_hint")}</p>
                                            <ErrorMessage name="allowedRadius" component="p" className="text-red-600 text-md mt-1" />
                                        </div>
                                    </div>
                                    <div data-guard-field="longitude">
                                        <label htmlFor="longitude" className="block text-md font-medium mb-2">
                                            {t("site.longitude")}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <InputIcon
                                            id="longitude"
                                            name="longitude"
                                            type="text"
                                            inputMode="decimal"
                                            placeholder={t("site.enter_longitude")}
                                            value={values.longitude}
                                            onChange={handleCoordinateChange("longitude", isValidLongitudeValue)}
                                            onBlur={handleCoordinateBlur("longitude")}
                                        />
                                        <ErrorMessage name="longitude" component="p" className="text-red-600 text-md mt-1" />
                                    </div>
                                </div>

                                <div className="md:col-span-2 flex flex-row gap-5 items-start">
                                    <div className="w-1/2 min-w-0" data-guard-field="selfieReminderCount">
                                        <label htmlFor="selfieReminderCount" className="block text-md font-medium mb-2">
                                            {t("common_setting.selfie_reminder_count")}
                                        </label>
                                        <InputIcon
                                            id="selfieReminderCount"
                                            type="text"
                                            inputMode="numeric"
                                            placeholder={t("common_setting.enter_selfie_reminder_count")}
                                            {...getSiteTextFieldProps("selfieReminderCount")}
                                            onChange={(e) => {
                                                const value = e.target.value.replace(/[^\d]/g, "");
                                                setFieldValue("selfieReminderCount", value, false);
                                            }}
                                        />
                                        <p className="text-muted-foreground text-sm mt-1">{t("common_setting.selfie_reminder_count_note")}</p>
                                    </div>
                                    <div className="w-1/2 min-w-0" data-guard-field="selfieActionTimeoutMinutes">
                                        <label htmlFor="selfieActionTimeoutMinutes" className="block text-md font-medium mb-2">
                                            {t("common_setting.selfie_action_timeout_minutes")}
                                        </label>
                                        <InputIcon
                                            id="selfieActionTimeoutMinutes"
                                            type="text"
                                            inputMode="numeric"
                                            placeholder={t("common_setting.enter_selfie_action_timeout_minutes")}
                                            {...getSiteTextFieldProps("selfieActionTimeoutMinutes")}
                                            onChange={(e) => {
                                                const value = e.target.value.replace(/[^\d]/g, "");
                                                setFieldValue("selfieActionTimeoutMinutes", value, false);
                                            }}
                                        />
                                        <p className="text-muted-foreground text-sm mt-1">{t("common_setting.selfie_action_timeout_minutes_note")}</p>
                                    </div>
                                </div>

                                <div className="md:col-span-2">
                                    <SiteLocationPicker
                                        latitude={values.latitude}
                                        longitude={values.longitude}
                                        onPositionChange={handleMapPositionChange}
                                        mapTitle={t("site.site_location_map_title")}
                                        mapHint={t("site.site_location_map_hint")}
                                        height={400}
                                        radiusMeters={kmInputToMetersForMapPreview(values.allowedRadius)}
                                        searchPlaceholder={t("site.search_map_placeholder")}
                                        searchNoResults={t("site.search_map_no_results")}
                                        searchFailed={t("site.search_map_error")}
                                        markerHoverTitle={t("site.site_location_marker_hover_title")}
                                        markerHoverHint={t("site.site_location_marker_hover_hint")}
                                    />
                                </div>
                            </div>

                            {/* Submit Button */}
                            <CardFooter className="p-0 xl:p-0 flex items-center justify-end">
                                <Button disabled={btnLoading} type="submit" className="min-w-28">
                                    {btnLoading ? <Loader /> : t("site.submit")}
                                </Button>
                            </CardFooter>
                        </form>
                    </FormikProvider>
                </div>

                {/* Google Map Modal */}
                {/* <GoogleMapModal
                        open={isModalOpen}
                        close={() => setIsModalOpen(false)}
                        handleClickLocationData={handleClickLocationData}
                        locationData={allLocationData}
                        isDisable={false}
                    /> */}
            </CardContent>
        </Card>
    );
};

export default AddSite;
