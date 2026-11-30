"use client";
import {
    createCompanySettings,
    CreateCompanySettingsPayload,
    getCompanySettings,
} from "@/actions/profileAction";
import {
    canonicalizeTimezone,
    filterTimezoneOptions,
    getTimezonesList,
    mergeTimezoneSelectedIfMissing,
} from "@/helpers/timezoneHelper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { changeCompanySettingValidationSchema } from "@/validation/validations";
import { ErrorMessage, FormikProvider, useFormik } from "formik";
import { Loader, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "react-query";
import { toast } from "react-toastify";
import Loading2 from "../loader2";
import { citiesList, countriesList, stateList } from "@/actions/authAction";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { generateS3Thumbnail } from "@/aws/fileUpload";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";
import Image from "next/image";
import ImagePreviewModal from "../ImagePreviewModal";
import { InputIcon } from "@/components/ui/input-icon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const EmailSettings = ({ t }: { t: (key: string) => string }) => {
    const [countryId, setCountryId] = useState<any>();
    const [stateId, setStateId] = useState<any>();
    const [selectedImage, setSelectedImage] = useState<string | null>();
    const [uploadedImage, setUploadedImage] = useState("");
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    const { data: companySettingData, isFetching } = useQuery(
        useMemo(() => ["getCompanySettingData"], []),
        async () => {
            const response = await getCompanySettings();
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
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

    // Get timezones locally from Intl (no API call needed)
    const timezoneData = useMemo(() => getTimezonesList(), []);
    const [timezoneSearch, setTimezoneSearch] = useState("");
    const timezoneSearchInputRef = useRef<HTMLInputElement>(null);

    const schema = changeCompanySettingValidationSchema(t);
    const { mutateAsync: createCompanySettingsApi, isLoading: btnLoading } = useMutation(
        async (data: CreateCompanySettingsPayload) => {
            const response = await createCompanySettings(data);
            return response;
        },
        {
            onSuccess: (response) => {
                const errorStatus = response?.status;
                if (errorStatus == 2) {
                    handleApiError(response?.error, setFieldError);
                } else {
                    toast.success(response.message);
                }
            },
            onError: (error: any) => {
                console.log(error);
            },
            onSettled: () => { },
        }
    );

    const formik = useFormik({
        enableReinitialize: true,
        initialValues: {
            companyName: companySettingData?.companyName ?? "",
            address: companySettingData?.address?.fullAddress ?? "",
            city: companySettingData?.address?.city ?? "",
            state: companySettingData?.address?.state ?? "",
            country: companySettingData?.address?.country ?? "",
            countryId: companySettingData?.countryId ?? "",
            stateId: companySettingData?.stateId ?? "",
            cityId: companySettingData?.cityId ?? "",
            logo: companySettingData?.logo ?? "",
            zipcode: companySettingData?.address?.zipCode ?? "",
            attendanceTimezone: companySettingData?.attendanceTimezone
                ? canonicalizeTimezone(companySettingData.attendanceTimezone)
                : "",
        },
        // validateOnBlur: false,
        validate: createZodValidator(schema),
        onSubmit: async (values) => {
            if (uploadedImage !== "") {
                await uploadProfile(uploadedImage);
            } else {
                await createCompanySettingsApi(values);
            }
        },
    });
    const { mutateAsync: uploadProfile } = useMutation(
        async (data: any) => {
            const uploadedKey = (await uploadS3File(data, "logo")) as string;
            // Creates logo/.../thumbnail/{name}.webp — original stays in logo/ (SVG is not overwritten)
            const thumb = await generateS3Thumbnail(uploadedKey);
            if (!thumb.success) {
                console.warn("Company logo thumbnail failed:", thumb.error);
            }
            return uploadedKey;
        },
        {
            onSuccess: async (res) => {
                await createCompanySettingsApi({ ...values, logo: res });
            },
            onError: (error: any) => {
                const errorMessage = error || t("cms.something_went_wrong");
                toast.error(errorMessage);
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

    useEffect(() => {
        if (companySettingData) {
            // Set dropdown IDs
            if (companySettingData.countryId) {
                setFieldValue("countryId", companySettingData.countryId);
                setCountryId(companySettingData.countryId);
            }
            if (companySettingData.stateId) {
                setFieldValue("stateId", companySettingData.stateId);
                setStateId(companySettingData.stateId);
            }
            if (companySettingData.cityId) {
                setFieldValue("cityId", companySettingData.cityId);
            }
        }
    }, [companySettingData]);

    const handleImageChange = async (event: any) => {
        const file: any = event.target.files?.[0];
        if (file) {
            const allowedExtensions = /(\.svg)$/i;
            const fileName = file?.name;
            if (!allowedExtensions.exec(fileName)) {
                toast.error(t("error.select_only_svg_file"));
            } else {
                setUploadedImage(file);
                const userImgSrc = URL.createObjectURL(file); // Create a temporary URL for the file
                setSelectedImage(userImgSrc); // Set the selected image to the state
            }
        }
    };
    const removeImage = () => {
        setUploadedImage("");
        setSelectedImage("");
        setFieldValue("logo", "");
    };
    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };
    useEffect(() => {
        if (companySettingData?.logo) {
            const originalUrl = `${BASE_URL}/${companySettingData.logo}`;
            const thumbKey = buildS3ThumbnailKey(companySettingData.logo);
            // Small UI image = thumbnail; click preview uses original (see onClick below)
            setSelectedImage(s3PublicUrl(thumbKey) || originalUrl);
        }
    }, [companySettingData]);

    const { handleSubmit, getFieldProps, setFieldError, setFieldValue, setFieldTouched, values } = formik;

    const filteredTimezones = useMemo(
        () =>
            mergeTimezoneSelectedIfMissing(
                filterTimezoneOptions(timezoneData, timezoneSearch),
                timezoneData,
                values.attendanceTimezone
            ),
        [timezoneData, timezoneSearch, values.attendanceTimezone]
    );
    const isTimezoneLocked = !!companySettingData?.attendanceTimezone;

    return (
        <>
            <Card>
                {isFetching || countryFetching ? (
                    <Loading2 />
                ) : (
                    <>
                        <CardHeader className="pb-0 xl:pb-0"></CardHeader>
                        <CardContent>
                            <FormikProvider value={formik}>
                                <form onSubmit={handleSubmit} className="space-y-6 px-6 py-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 xl:gap-6 mb-4 xl:mb-6">
                                        <div>
                                            <label htmlFor="companyName" className="block text-md font-medium mb-2">
                                                {t("general_module.company_name")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Input
                                                type="text"
                                                placeholder={t("general_module.enter_company_name")}
                                                {...getFieldProps("companyName")}
                                            />
                                            <ErrorMessage
                                                name="companyName"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="address" className="block text-md font-medium mb-2">
                                                {t("general_module.address")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <InputIcon
                                                type="text"
                                                placeholder={t("general_module.enter_address")}
                                                {...getFieldProps("address")}
                                            />
                                            <ErrorMessage name="address" component="span" className="pt-1 text-red-600 text-sm" />
                                        </div>

                                        {/* Country */}
                                        <div>
                                            <label className="block text-md font-medium mb-2">
                                                {t("site.country")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Select
                                                value={values.countryId || ""}
                                                onValueChange={(value) => {
                                                    setFieldValue("countryId", value);
                                                    setFieldTouched("countryId", false);
                                                    setFieldValue("country", getCountryName(value)); // Set country name
                                                    setCountryId(value);
                                                    setFieldValue("stateId", "");
                                                    setFieldValue("state", ""); // Clear state name
                                                    setFieldValue("cityId", "");
                                                    setFieldValue("city", ""); // Clear city name
                                                    setStateId(undefined);
                                                }}
                                                disabled={countryFetching}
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
                                            <ErrorMessage
                                                name="countryId"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                        </div>

                                        {/* State */}
                                        <div>
                                            <label className="block text-md font-medium mb-2">{t("site.state")}</label>
                                            <Select
                                                value={values.stateId || ""}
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
                                            <ErrorMessage name="stateId" component="span" className="pt-1 text-red-600 text-sm" />
                                        </div>

                                        {/* City */}
                                        <div>
                                            <label className="block text-md font-medium mb-2">{t("site.city")}</label>
                                            <Select
                                                value={values.cityId || ""}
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
                                            <ErrorMessage name="cityId" component="span" className="pt-1 text-red-600 text-sm" />
                                        </div>

                                        <div>
                                            <label htmlFor="code" className="block text-md font-medium mb-2">
                                                {t("general_module.zipcode")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Input
                                                id="zipcode"
                                                type="text"
                                                placeholder={t("general_module.enter_zipcode")}
                                                // inputMode="numeric"
                                                pattern="[a-zA-Z0-9]*"
                                                {...getFieldProps("zipcode")}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    // Only allow alphanumeric characters (letters and numbers, no special characters)
                                                    if (/^[a-zA-Z0-9]*$/.test(value)) {
                                                        setFieldValue("zipcode", value);
                                                    }
                                                }}
                                            />

                                            <ErrorMessage name="zipcode" component="span" className="pt-1 text-red-600 text-sm" />
                                        </div>

                                        <div>
                                            <label className="block text-md font-medium mb-2">
                                                Attendance Timezone
                                            </label>
                                            <Select
                                                value={values.attendanceTimezone || ""}
                                                disabled={isTimezoneLocked}
                                                onOpenChange={(open) => {
                                                    if (!open) setTimezoneSearch("");
                                                    else setTimeout(() => timezoneSearchInputRef.current?.focus(), 0);
                                                }}
                                                onValueChange={(value) => {
                                                    setFieldValue("attendanceTimezone", value);
                                                    setTimezoneSearch("");
                                                }}
                                            >
                                                <SelectTrigger className="input-class h-10 text-md">
                                                    <SelectValue placeholder="Select attendance timezone" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <div
                                                        className="sticky top-0 z-10 border-b border-border bg-card p-2"
                                                        onPointerDown={(e) => e.stopPropagation()}
                                                    >
                                                        <Input
                                                            ref={timezoneSearchInputRef}
                                                            type="search"
                                                            autoComplete="off"
                                                            placeholder="Search timezones…"
                                                            value={timezoneSearch}
                                                            onChange={(e) => setTimezoneSearch(e.target.value)}
                                                            onPointerDown={(e) => e.stopPropagation()}
                                                            onKeyDown={(e) => e.stopPropagation()}
                                                            onKeyUp={(e) => e.stopPropagation()}
                                                            className="h-8 text-md"
                                                        />
                                                    </div>
                                                    {filteredTimezones.length > 0 ? (
                                                        filteredTimezones.map((timezone: any) => (
                                                            <SelectItem
                                                                key={timezone.value}
                                                                value={timezone.value}
                                                                className="text-md"
                                                            >
                                                                {timezone.name}
                                                            </SelectItem>
                                                        ))
                                                    ) : (
                                                        <div className="px-3 py-2 text-sm text-muted-foreground">
                                                            No timezone found
                                                        </div>
                                                    )}
                                                </SelectContent>
                                            </Select>
                                            <ErrorMessage
                                                name="attendanceTimezone"
                                                component="span"
                                                className="pt-1 text-red-600 text-sm"
                                            />
                                            {isTimezoneLocked && (
                                                <p className="pt-1 text-xs text-muted-foreground">
                                                    {t("company_module.timezone_locked_message")}
                                                </p>
                                            )}
                                        </div>

                                        <div>
                                            <label htmlFor="logo" className="block text-md font-medium mb-2">
                                                {t("general_module.logo")}
                                            </label>
                                            {([UserType.COMPANY].includes(adminData.userType) ||
                                                ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                                    permissions.includes("company_setting_update"))) && (
                                                    <input
                                                        type="file"
                                                        id="upload-file"
                                                        accept=".svg,image/svg+xml"
                                                        onChange={handleImageChange}
                                                    />
                                                )}
                                            {selectedImage && (
                                                <div className="mt-4">
                                                    <div className="profile-preview-wrapper w-[120px] h-[120px] border-border relative rounded-md border flex items-center justify-center p-2">
                                                        <span className="absolute -top-0 -right-0 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition-colors">
                                                            <X className="w-3 h-3 text:red" onClick={() => removeImage()} />
                                                        </span>
                                                        {/* eslint-disable-next-line @next/next/no-img-element -- SVG logos break with next/image */}
                                                        <img
                                                            onClick={() =>
                                                                handleClickImage(
                                                                    companySettingData?.logo
                                                                        ? `${BASE_URL}/${companySettingData.logo}`
                                                                        : selectedImage || ""
                                                                )
                                                            }
                                                            src={selectedImage}
                                                            alt="Preview"
                                                            className="object-contain w-full h-full object-center cursor-pointer"
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {([UserType.COMPANY].includes(adminData.userType) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            permissions.includes("company_setting_update"))) && (
                                            <CardFooter className="p-0 xl:p-0 flex items-center justify-end">
                                                <Button disabled={btnLoading} type="submit" className="min-w-28">
                                                    {btnLoading ? <Loader /> : t("auth.save")}
                                                </Button>
                                            </CardFooter>
                                        )}
                                </form>
                            </FormikProvider>
                        </CardContent>
                    </>
                )}
            </Card>
            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )}
        </>
    );
};

export default EmailSettings;
