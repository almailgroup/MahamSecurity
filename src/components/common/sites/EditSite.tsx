"use client";

import { Button } from "@/components/ui/button";
import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Loader, Mail } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { citiesList, countriesList, stateList } from "@/actions/authAction";
import { editSite, getOneSite } from "@/actions/siteAction";
import { InputIcon } from "@/components/ui/input-icon";
import PhoneInput from "@/components/ui/phone-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { siteEditValidationSchema } from "@/validation/validations";
import Loading from "../loader";
import Error404Container from "@/components/Other/Error/Error404";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import {
    kmInputToMetersForMapPreview,
    parseKmInputToStoredKm,
    sanitizeKmRadiusInput,
    storedKmToInputString,
} from "@/lib/siteRadius";
import {
    createGuardFormSubmitHandler,
    createGuardTextFieldProps,
    handleGuardFieldValueChange,
    handleGuardFormFieldInteraction,
} from "@/components/common/guard/guardFormValidation";

const isDialCodeOnlyMobileValue = (value: string) => {
    const subscriberDigits = String(value).trim().replace(/^\+\d+\s*/, "").replace(/\D/g, "");
    return subscriberDigits.length === 0;
};
import SiteQRSection from "./SiteQRSection";
import { useAuthStore } from "@/hooks/useAuthStore";
import { AuthStoreProps } from "@/context/createAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";

const SiteLocationPicker = dynamic(() => import("./SiteLocationPicker"), {
    ssr: false,
    loading: () => <div className="h-[400px] w-full animate-pulse rounded-md border border-border bg-muted" />,
});

const EditSite = ({ t }: { t: (key: string) => string }) => {
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const useStore = useAuthStore();
    const { adminData }: AuthStoreProps = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const canManageQR =
        adminData?.userType === UserType.COMPANY ||
        (adminData?.userType === UserType.SUPERVISOR && permissions.includes("site_qr"));
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const siteId: any = searchParams.get("id");
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [locationFiledDisable, setLocationFiledDisable] = useState<boolean>(true);
    const [countryId, setCountryId] = useState<any>();
    const [stateId, setStateId] = useState<any>();
    const [isDataLoaded, setIsDataLoaded] = useState(false);
    const schema = siteEditValidationSchema(t);
    const [showError404, setShowError404] = useState(false);
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);
    const mobileFieldFocusedRef = useRef(false);

    useEffect(() => {
        if (!siteId) {
            router.push("list");
        }
    }, [siteId, router]);

    // Get site details
    const { data: siteData, isFetching: siteFetching } = useQuery(
        useMemo(() => ["get-site-details", siteId], [siteId]),
        async () => {
            const isPermission = true;
            const response = await getOneSite(siteId, isPermission);
            if (response?.status == 2) {
                handleApiError(response);
            }
            if (response?.errorCode == 400 || response?.errorCode == 404) {
                setShowError404(true);
            }

            return response?.data;
        },
        {
            enabled: !!siteId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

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
            return [];
        },
        {
            enabled: !!stateId,
            refetchOnWindowFocus: false,
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            name: "",
            email: "",
            mobile: "",
            address: "",
            // street: "",
            city: "",
            state: "",
            country: "",
            // zipcode: "",
            countryId: "",
            stateId: "",
            cityId: "",
            latitude: "",
            longitude: "",
            allowedRadius: "",
            selfieReminderCount: "",
            selfieActionTimeoutMinutes: "",
        },
        validateOnMount: false,
        validateOnBlur: true,
        validateOnChange: true,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            setBtnLoading(true);
            try {
                const dataToSubmit: Record<string, unknown> = {
                    ...values,
                    siteId: siteId,
                };
                const latStr = String(values.latitude ?? "").trim();
                const lngStr = String(values.longitude ?? "").trim();
                if (!latStr || !lngStr) {
                    delete dataToSubmit.latitude;
                    delete dataToSubmit.longitude;
                } else {
                    dataToSubmit.latitude = Number(latStr);
                    dataToSubmit.longitude = Number(lngStr);
                }
                dataToSubmit.allowedRadius = parseKmInputToStoredKm(values.allowedRadius);
                if (values.selfieReminderCount !== "" && values.selfieReminderCount != null) {
                    dataToSubmit.selfieReminderCount = Number(values.selfieReminderCount);
                }
                if (values.selfieActionTimeoutMinutes !== "" && values.selfieActionTimeoutMinutes != null) {
                    dataToSubmit.selfieActionTimeoutMinutes = Number(values.selfieActionTimeoutMinutes);
                }

                await editSiteApi(dataToSubmit);
            } catch (error) {
                setBtnLoading(false);
                toast.error("Failed to update site. Please try again.");
            }
        },
    });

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
        (fieldName: string, options?: { blockSpaces?: boolean }) =>
            createGuardTextFieldProps(fieldName, getFieldProps as any, siteTextFieldHandlers, options),
        [getFieldProps, siteTextFieldHandlers]
    );

    const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setFieldValue("email", value, true);
        setFieldTouched("email", true, false);
    };

    const handleSiteFieldValueChange = useCallback(
        (field: string, value: unknown) => {
            handleGuardFieldValueChange({
                field,
                value,
                setFieldValue,
                setFieldError,
                setErrors,
                errors,
                setFieldTouched,
            });
        },
        [setFieldValue, setFieldError, setErrors, errors, setFieldTouched]
    );

    const handleMobileFieldValueChange = useCallback(
        (value: string) => {
            if (isDialCodeOnlyMobileValue(value) && !mobileFieldFocusedRef.current && !submitAttempted) {
                return;
            }

            handleGuardFieldValueChange({
                field: "mobile",
                value,
                setFieldValue,
                setFieldError,
                setErrors,
                errors,
                setFieldTouched,
            });
        },
        [setFieldValue, setFieldError, setErrors, errors, setFieldTouched, submitAttempted]
    );

    // Edit Site mutation with improved error handling
    const { mutateAsync: editSiteApi } = useMutation(
        async (data: any) => {
            return await editSite(data);
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                    setBtnLoading(false);
                } else {
                    toast.success(data.message);
                    setBtnLoading(false);
                    queryClient.invalidateQueries(["SiteList"]);
                    router.push(`list`);
                }
            },
            onError: (error: any) => {
                setBtnLoading(false);
            },
        }
    );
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

    // Populate form with existing site data
    useEffect(() => {
        if (siteData) {
            const site = siteData;

            // Set form values based on API response structure
            setFieldValue("name", site.name || "", false);
            setFieldValue("email", site.email || "", false);
            setFieldValue("mobile", site.mobile || "", false);

            // Handle address data structure
            const address = site.address || {};
            setFieldValue("address", address.fullAddress || "");
            // setFieldValue("street", address.street || "")
            setFieldValue("city", address.city || "");
            setFieldValue("state", address.state || "");
            setFieldValue("country", address.country || "");
            // setFieldValue("zipcode", address.zipCode || "")

            // Set coordinates if available
            // if (site.location && site.location.coordinates && site.location.coordinates.length >= 2) {
            //     setFieldValue("coordinates", site.location.coordinates)

            //     // Set location data for map
            //     setAllLocationData({
            //         markerPosition: {
            //             lat: site.location.coordinates[1],
            //             lng: site.location.coordinates[0]
            //         },
            //         formattedAdd: address.fullAddress || "",
            //         locationDetails: {
            //             address1: address.street || "",
            //             street: address.street || "",
            //             city: address.city || "",
            //             state: address.state || "",
            //             country: address.country || "",
            //             zipCode: address.zipCode || ""
            //         }
            //     })
            // }

            // Set dropdown IDs
            if (site.countryId) {
                setFieldValue("countryId", site.countryId);
                setCountryId(site.countryId);
            }
            if (siteData.stateId) {
                setFieldValue("stateId", siteData.stateId);
                setStateId(siteData.stateId);
            }
            if (siteData.cityId) {
                setFieldValue("cityId", siteData.cityId);
            }

            if (site.location?.coordinates?.length >= 2) {
                const lng = site.location.coordinates[0];
                const lat = site.location.coordinates[1];
                if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
                    setFieldValue("latitude", String(lat));
                    setFieldValue("longitude", String(lng));
                }
            }

            if (site.allowedRadius != null && site.allowedRadius !== undefined && Number.isFinite(Number(site.allowedRadius))) {
                setFieldValue("allowedRadius", storedKmToInputString(site.allowedRadius));
            } else {
                setFieldValue("allowedRadius", "");
            }
            setFieldValue(
                "selfieReminderCount",
                site.selfieReminderCount != null ? String(site.selfieReminderCount) : ""
            );
            setFieldValue(
                "selfieActionTimeoutMinutes",
                site.selfieActionTimeoutMinutes != null ? String(site.selfieActionTimeoutMinutes) : ""
            );

            // Enable location field if address exists
            if (address.fullAddress) {
                setLocationFiledDisable(false);
            }

            setIsDataLoaded(true);
        }
    }, [siteData]);

    // Separate effect for setting state when statesData loads
    // useEffect(() => {
    //     if (siteData && isDataLoaded && statesData && siteData.stateId && !values.stateId) {
    //         setFieldValue("stateId", siteData.stateId)
    //         setFieldValue("state", getStateName(siteData.stateId))
    //         setStateId(siteData.stateId)
    //     }
    // }, [statesData, siteData, isDataLoaded, values.stateId])

    // // Separate effect for setting city when citiesData loads
    // useEffect(() => {
    //     if (siteData && isDataLoaded && citiesData && siteData.cityId && !values.cityId) {
    //         setFieldValue("cityId", siteData.cityId)
    //         setFieldValue("city", getCityName(siteData.cityId))
    //     }
    // }, [citiesData, siteData, isDataLoaded, values.cityId])

    // Helper function to find country name by ID

    // Clear state and city data when country changes
    // useEffect(() => {
    //     if (isDataLoaded && countryId && values.countryId !== countryId) {
    //         setFieldValue("stateId", "")
    //         setFieldValue("state", "")
    //         setFieldValue("cityId", "")
    //         setFieldValue("city", "")
    //         setStateId(undefined)
    //     }
    // }, [countryId, isDataLoaded])

    // // Clear city data when state changes
    // useEffect(() => {
    //     if (values.stateId !== stateId) {
    //         setFieldValue("cityId", "")
    //         setFieldValue("city", "")
    //     }
    // }, [stateId])

    // const handleClickLocationData = (data: any) => {
    //     if (data) {
    //         setAllLocationData(data)

    //         // Update form fields with the location data
    //         const locationDetails = data.locationDetails
    //         const formattedAddress = data.formattedAdd

    //         // Set the main address field
    //         setFieldValue("address", formattedAddress || "")

    //         // Set individual address components
    //         if (locationDetails) {
    //             setFieldValue("street", locationDetails.address1 || locationDetails.street || "")
    //             setFieldValue("city", locationDetails.city || locationDetails.locality || "")
    //             setFieldValue("state", locationDetails.state || "")
    //             setFieldValue("country", locationDetails.country || "")
    //             setFieldValue("zipcode", locationDetails.zipCode || "")

    //             // Auto-select corresponding country, state, and city from dropdowns
    //             autoSelectLocationDropdowns(locationDetails)
    //         }
    //         // Set coordinates
    //         if (data.markerPosition) {
    //             setFieldValue("coordinates", [data.markerPosition.lng, data.markerPosition.lat])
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
    //             )

    //             if (matchedCountry) {
    //                 setFieldValue("countryId", matchedCountry._id)
    //                 setCountryId(matchedCountry._id)

    //                 // Wait a bit for state data to load
    //                 setTimeout(async () => {
    //                     // 2. Find and select state
    //                     if (locationDetails.state) {
    //                         const stateResponse = await stateList(matchedCountry._id)
    //                         const statesData = stateResponse?.data

    //                         if (statesData) {
    //                             const matchedState = statesData.find((state: any) =>
    //                                 state.name.toLowerCase() === locationDetails.state.toLowerCase()
    //                             )

    //                             if (matchedState) {
    //                                 setFieldValue("stateId", matchedState._id)
    //                                 setStateId(matchedState._id)

    //                                 // Wait a bit for city data to load
    //                                 setTimeout(async () => {
    //                                     // 3. Find and select city
    //                                     if (locationDetails.city || locationDetails.locality) {
    //                                         const cityResponse = await citiesList(matchedState._id)
    //                                         const citiesData = cityResponse?.data

    //                                         if (citiesData) {
    //                                             const cityName = locationDetails.city || locationDetails.locality
    //                                             const matchedCity = citiesData.find((city: any) =>
    //                                                 city.name.toLowerCase() === cityName.toLowerCase()
    //                                             )

    //                                             if (matchedCity) {
    //                                                 setFieldValue("cityId", matchedCity._id)
    //                                             }
    //                                         }
    //                                     }
    //                                 }, 500)
    //                             }
    //                         }
    //                     }
    //                 }, 500)
    //             }
    //         }
    //     } catch (error) {
    //         console.error("Error auto-selecting location dropdowns:", error)
    //     }
    // }

    const handleFindLocation = () => {
        setIsModalOpen(true);
    };

    if (showError404 || (!siteId && !siteFetching)) {
        return <Error404Container />;
    }

    return (
        <>
            {countryFetching || siteFetching ? (
                <Loading />
            ) : (
                <Card className="mb-6">
                    <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                        {/* <CardTitle>{t("site.edit_site")}</CardTitle> */}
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
                                                // prefixIcon={<Mail className="text-primary" />}
                                                placeholder={t("site.enter_email")}
                                                {...getSiteTextFieldProps("email")}
                                                onChange={handleEmailChange}
                                            />
                                            <ErrorMessage name="email" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        {/* Mobile */}
                                        <div
                                            id="mobile"
                                            onFocusCapture={() => {
                                                mobileFieldFocusedRef.current = true;
                                            }}
                                        >
                                            <label className="block text-md font-medium mb-2">
                                                {t("site.mobile")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <PhoneInput
                                                field={{
                                                    name: "mobile",
                                                    value: formik.values.mobile,
                                                    onChange: handleMobileFieldValueChange,
                                                    onBlur: () => setFieldTouched("mobile", true),
                                                }}
                                            />
                                            <ErrorMessage name="mobile" component="p" className="text-red-600 text-md mt-1" />
                                        </div>

                                        {/* Location */}
                                        <div data-guard-field="address">
                                            <label className="block text-md font-medium mb-2">
                                                {t("site.location")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <div className="relative">
                                                <InputIcon
                                                    id="address"
                                                    type="text"
                                                    placeholder={t("site.enter_location")}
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
                                                    handleSiteFieldValueChange("countryId", value);
                                                    setFieldValue("country", getCountryName(value));
                                                    setCountryId(value);
                                                    setFieldValue("stateId", "");
                                                    setFieldValue("state", "");
                                                    setFieldValue("cityId", "");
                                                    setFieldValue("city", "");
                                                    setStateId(undefined);
                                                }}
                                            >
                                                <SelectTrigger className="input-class h-10 text-md">
                                                    <SelectValue placeholder={t("site.select_country")} />
                                                </SelectTrigger>
                                                <SelectContent showSearch={true} searchPlaceholder={t("site.search_country") || "Search country..."}>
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
                                                <SelectContent showSearch={true} searchPlaceholder={t("site.search_state") || "Search state..."}>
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
                                                <SelectContent showSearch={true} searchPlaceholder={t("site.search_city") || "Search city..."}>
                                                    {stateFetching ? (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            {t("common.loading")}
                                                        </div>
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
                                                    </label>
                                                    <InputIcon
                                                        id="latitude"
                                                        type="text"
                                                        inputMode="decimal"
                                                        placeholder={t("site.enter_latitude")}
                                                        {...getSiteTextFieldProps("latitude")}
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
                                                            handleSiteFieldValueChange(
                                                                "allowedRadius",
                                                                sanitizeKmRadiusInput(e.target.value)
                                                            );
                                                        }}
                                                    />
                                                    <p className="text-muted-foreground text-sm mt-1">{t("site.allowed_radius_hint")}</p>
                                                    <ErrorMessage name="allowedRadius" component="p" className="text-red-600 text-md mt-1" />
                                                </div>
                                            </div>
                                            <div data-guard-field="longitude">
                                                <label htmlFor="longitude" className="block text-md font-medium mb-2">
                                                    {t("site.longitude")}
                                                </label>
                                                <InputIcon
                                                    id="longitude"
                                                    type="text"
                                                    inputMode="decimal"
                                                    placeholder={t("site.enter_longitude")}
                                                    {...getSiteTextFieldProps("longitude")}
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
                                                latitude={values.latitude || "22.307158"}
                                                longitude={values.longitude || "73.181221"}
                                                onPositionChange={(lat, lng) => {
                                                    setFieldValue("latitude", lat.toFixed(6));
                                                    setFieldValue("longitude", lng.toFixed(6));
                                                }}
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
                                            {btnLoading ? <Loader /> : t("site.update")}
                                        </Button>
                                    </CardFooter>
                                </form>
                            </FormikProvider>
                        </div>

                        {/* Google Map Modal */}
                        {/* <GoogleMapModal ... /> */}
                    </CardContent>

                    {/* QR Code Section */}
                    {!siteFetching && (
                        <CardContent className="px-4 xl:px-6 pb-6 pt-0 border-t border-slate-100 dark:border-slate-700">
                            <SiteQRSection
                                        siteId={siteId}
                                        qrKey={siteData?.qrKey}
                                        qrGeneratedAt={siteData?.qrGeneratedAt}
                                        t={t}
                                        timezone={companyTimezone}
                                        canManageQR={canManageQR}
                                    />
                        </CardContent>
                    )}
                </Card>
            )}
        </>
    );
};

export default EditSite;
