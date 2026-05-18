"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useMemo } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { InputPassWord } from "@/components/ui/input-password";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
    countriesList,
    stateList,
    citiesList,
    addGuardApi,
    getGuardTypeList,
    AddGuardPayload,
} from "@/actions/authAction";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import Image from "next/image";
import PhoneInput from "@/components/ui/phone-input";
import { addGuardValidationSchema } from "@/validation/validations";
import { createZodValidator, handleApiError } from "@/lib/validation";
import { buildWeekoffPayload } from "@/lib/weekoffDates";
import { WeekoffDatesField } from "@/components/common/guard/WeekoffDatesField";
import { uploadMultipleFiles } from "@/helpers/uploadImageHelper";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import FileUploader from "@/components/ui/FileUploader";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import IconPdf from "@/components/icons/IconPdf";
import { useAppNavigation } from "@/hooks/useAppNavigation";

export interface FileDetail {
    name: string;
    size: number;
    type: "image" | "pdf" | "video";
    path: string;
    thumbnail?: string | null;
    file: File;
    url: string;
}

const todayDate = new Date().toISOString().split("T")[0];

/** Join date only — AdvanceDatePicker year list uses min/max date bounds. */
const GUARD_JOIN_DATE_MIN = new Date(1950, 0, 1);
const getGuardJoinDateMax = () => {
    const y = new Date().getFullYear() + 5;
    return new Date(y, 11, 31);
};

const formatDateAsYmd = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};
const getAdultMaxBirthDate = () => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 18);
    date.setHours(23, 59, 59, 999);
    return date;
};

const AddGuard = ({ t }: { t: (key: string) => string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const todayInCompanyTz = (() => {
        const ymd = formatDateInTimezone(new Date(), companyTimezone, "YYYY-MM-DD");
        const d = new Date(ymd + "T00:00:00");
        return isNaN(d.getTime()) ? new Date() : d;
    })();
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    const [countryId, setCountryId] = useState<any>();
    const [stateId, setStateId] = useState<any>();
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const addGuardSchema = addGuardValidationSchema(t);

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

    const formik = useFormik<AddGuardPayload & { weekoffDateKeys: string[] }>({
        enableReinitialize: true,

        initialValues: {
            name: "",
            email: "",
            mobile: "",
            password: "",
            gender: "",
            dateOfBirth: null,
            height: "",
            weight: "",
            // language: "",
            guard: "",
            guardType: "",
            joinDate: null,
            // street: "",
            city: "",
            state: "",
            country: "",
            // zipcode: "",
            address: "",
            notes: "",
            guardDocument: [],
            location: {
                type: "Point",
                coordinates: [0, 0],
            },
            countryId: "",
            stateId: "",
            cityId: "",
            weekoffDateKeys: [],
        },

        validateOnBlur: false,
        validate: createZodValidator(addGuardSchema),
        onSubmit: async (values) => {
            try {
                setBtnLoading(true);
                let uploadedFileObjects: {
                    name: string;
                    size: number;
                    type: string;
                    path: string;
                    thumbnail: null;
                }[] = [];

                const filesToUpload = values.guardDocument.map((item: any) => item.file); // Use actual File objects
                if (filesToUpload.length > 0) {
                    try {
                        const uploadedFiles = await uploadMultipleFiles(filesToUpload, "document");
                        uploadedFileObjects = uploadedFiles.map((uploaded: any, index: number) => ({
                            name: filesToUpload[index].name,
                            size: filesToUpload[index].size,
                            type: filesToUpload[index].type,
                            path: uploaded.path,
                            thumbnail: null, // or generate if needed
                        }));
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || "Failed to upload files.");
                        setBtnLoading(false);
                        return;
                    }
                }

                const { weekoffDateKeys, ...rest } = values;
                const weekoffDates = buildWeekoffPayload(
                    weekoffDateKeys,
                    undefined,
                    adminData?.attendanceTimezone
                );
                const payload: AddGuardPayload = {
                    ...rest,
                    joinDate:
                        values.joinDate instanceof Date
                            ? formatDateAsYmd(values.joinDate)
                            : values.joinDate || null,
                    guardDocument: uploadedFileObjects,
                    ...(weekoffDates.length > 0 ? { weekoffDates } : {}),
                };

                await addGuard(payload);
            } catch {
                setBtnLoading(false);
            }
        },
    });

    const { mutateAsync: addGuard } = useMutation(
        async (data: AddGuardPayload) => {
            return await addGuardApi(data);
        },
        {
            onSuccess: async (data: any) => {
                const errorStatus = data?.status;
                if (errorStatus == 2) {
                    handleApiError(data?.error, setFieldError);
                } else {
                    toast.success(data.message||"Guard added successfully.");
                    router.push(`list`);
                    queryClient.invalidateQueries(["GuardList"]);
                }
                setBtnLoading(false);
            },
            onError: (error) => {
                setBtnLoading(false);
            },
        }
    );

    const { mutateAsync: uploadProfile } = useMutation(
        async (data: any) => {
            const response = await uploadMultipleFiles(data, "document");
            return response;
        },
        {
            onSuccess: async (res) => { },
            onError: (error: any) => {
                const errorMessage = error || "Something went wrong! Please try again.";
                toast.error(errorMessage);
            },
            onSettled: () => setBtnLoading(false),
        }
    );

    const {
        data: guardTypeData,
        isFetching,
        isLoading,
        refetch,
    } = useQuery(
        useMemo(() => ["guard-type-data-list", currentPage, limit], [currentPage, limit]),
        async () => {
            const response = await getGuardTypeList({
                page: currentPage,
                limit: limit,
                isPermission: true,
            });
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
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

    const handleFromDateChange = (date: Date | undefined) => {
        const maxBirthDate = getAdultMaxBirthDate();
        if (date) {
            if (date > maxBirthDate) {
                setFieldValue("dateOfBirth", null);
                setFieldError("dateOfBirth", t("guard_module.dateOfBirth_must_be_18"));
                return;
            }
            setFieldValue("dateOfBirth", date); // Store as Date object for validation
        } else {
            setFieldValue("dateOfBirth", null); // Store as null for validation
        }
        setFieldError("dateOfBirth", ""); // Clear error when date is selected or cleared
    };

    const handleJoinDateChange = (date: Date | undefined) => {
        // Fix: Handle undefined/cleared dates properly
        if (date) {
            setFieldValue("joinDate", date); // Store as Date object for validation
        } else {
            setFieldValue("joinDate", null); // Store as null for validation
        }
        setFieldError("joinDate", ""); // Clear error when date is selected or cleared
    };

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

    // Auto select country, state, and city when selecting location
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

    const handleFindLocation = () => {
        setIsModalOpen(true);
    };

    // const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    //     const files = Array.from(e.target.files || []);
    const handleFileChange = async (files: File[]) => {
        if (files.length === 0) return;

        const selectedFiles = formik.values.guardDocument || [];
        const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];
        // File validation logic
        if (files.length + selectedFiles.length > 5) {
            toast.error(t("leave.max_file_limit"));
            return;
        }

        const hasInvalidType = files.some((file) => !allowedTypes.includes(file.type));
        if (hasInvalidType) {
            toast.error(t("guard_module.invalid_file_type"));
            return;
        }

        // File size check (5 MB = 5 * 1024 * 1024 bytes)
        const maxFileSize = 5 * 1024 * 1024;
        const hasOversizedFile = files.some((file) => file.size > maxFileSize);
        if (hasOversizedFile) {
            toast.error(t("common.file_too_large")); // e.g. "Each file must be less than 5 MB."
            return;
        }

        const uploadedDocs = files.map((file: File) => ({
            file, // include actual File object here for uploading
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file), // only for preview
            thumbnail: null,
        }));

        formik.setFieldValue("guardDocument", [...(formik.values.guardDocument || []), ...uploadedDocs]);
    };

    // Helper function to check if file is PDF
    const isPDF = (file: any) => {
        return file.type === "application/pdf";
    };

    // Helper function to get file icon for non-images
    const getFileIcon = (fileType: string) => {
        if (fileType === "application/pdf") {
            return (
                <div className="w-full h-full flex items-center justify-center bg-red-100">
                    <span className="text-red-600 font-semibold text-xs">PDF</span>
                </div>
            );
        }
        return null;
    };

    const handleRemoveImage = (index: number) => {
        const updatedImages = [...formik.values.guardDocument];
        updatedImages.splice(index, 1);
        formik.setFieldValue("guardDocument", updatedImages);
    };

    const preventPlusMinus = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "+" || e.key === "-") {
            e.preventDefault();
        }
    };
    const today = new Date();

    const { handleSubmit, resetForm, getFieldProps, setFieldError, setFieldValue, setFieldTouched, values, errors } =
        formik;

    return (
        <Card className="mb-6">
            <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                {/* <CardTitle>{t("guard_module.add_guard")}</CardTitle> */}
                <div className="flex justify-end items-center gap-2">
                    <Button className={"ps-2"} size={"sm"} onClick={() => navigateTo("guard/list")}>
                        <ArrowLeft className="me-1" /> {t("general_module.back")}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
                            {/* Two fields per row */}
                            <div className="grid grid-cols-2 gap-4">
                                {/* Name */}
                                <div>
                                    <label htmlFor="name" className="block text-md">
                                        {t("guard_module.name")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Input
                                        id="name"
                                        type="text"
                                        placeholder={t("guard_module.enter_name")}
                                        {...getFieldProps("name")}
                                    />
                                    <ErrorMessage name="name" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                {/* Email */}
                                <div>
                                    <label htmlFor="email" className="block text-md">
                                        {t("guard_module.email")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Input
                                        id="email"
                                        type="email"
                                        placeholder={t("guard_module.enter_email")}
                                        {...getFieldProps("email")}
                                        autoComplete=""
                                        value={formik.values.email || ""}
                                    />
                                    <ErrorMessage name="email" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                {/* Mobile */}
                                {/* <div>
                                    <label htmlFor="mobile" className="block text-sm">{t("guard_module.mobile")}</label>
                                    <Input id="mobile" type="text" placeholder={t("guard_module.enter_mobile")} {...getFieldProps("mobile")} />
                                    <ErrorMessage name="mobile" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}

                                <div>
                                    <label htmlFor="number" className="block text-md">
                                        {t("guard_module.mobile")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <PhoneInput
                                        field={{
                                            name: "mobile",
                                            value: formik.values.mobile,
                                            onChange: (value: string) => setFieldValue("mobile", value),
                                            onBlur: () => setFieldTouched("mobile", true),
                                        }}
                                    />
                                    <ErrorMessage name="mobile" component="span" className="pt-1 text-red-600 text-sm" />
                                </div>

                                {/* Password */}
                                <div>
                                    <label htmlFor="password" className="block text-md">
                                        {t("guard_module.password")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <InputPassWord
                                        id="password"
                                        type="password"
                                        placeholder={t("guard_module.enter_password")}
                                        {...getFieldProps("password")}
                                        autoComplete="new-password"
                                    />
                                    <ErrorMessage name="password" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                <div>
                                    <label htmlFor="gender" className="block text-md">
                                        {t("guard_module.gender")}
                                        <span className="text-red-600">*</span>
                                    </label>

                                    <Select
                                        value={values.gender}
                                        onValueChange={(value) => {
                                            setFieldValue("gender", value);
                                        }}
                                    >
                                        <SelectTrigger className="input-class text-md">
                                            <SelectValue placeholder={t("guard_module.select_gender")} />
                                        </SelectTrigger>

                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>{t("guard_module.select_gender")}</SelectLabel>

                                                <SelectItem value="male">{t("guard_module.male")}</SelectItem>
                                                <SelectItem value="female">{t("guard_module.female")}</SelectItem>
                                                <SelectItem value="other">{t("guard_module.other")}</SelectItem>
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>

                                    <ErrorMessage name="gender" component="span" className="text-red-600 text-sm" />
                                </div>

                                <div>
                                    {/* <InputIcon
                                        name="dateOfBirth"
                                        type="date"
                                        value={formatDateForInput(values.dateOfBirth)} // format Date -> "YYYY-MM-DD"
                                        onChange={(e) => {
                                            const dateValue = e.target.value ? new Date(e.target.value) : null;
                                            setFieldValue("dateOfBirth", dateValue); // save as Date object
                                        }}
                                        onBlur={() => setFieldTouched("joinDate", true)}
                                        max={todayDate}
                                        prefixIcon={<Calendar className="text-primary" />}
                                        labelText={t("guard_module.date_of_birth")}
                                        placeholder="Enter the date"
                                        className="w-full text-md"
                                    /> */}

                                    <label htmlFor="fromDate" className="block text-sm font-medium mb-1">
                                        {t("guard_module.date_of_birth")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <AdvanceDatePicker
                                        date={values.dateOfBirth || undefined}
                                        onDateChange={handleFromDateChange}
                                        placeholder={t("date_time_picker.placeholder")}
                                        maxDate={getAdultMaxBirthDate()}
                                        today={todayInCompanyTz}
                                    />
                                    <ErrorMessage name="dateOfBirth" component="div" className="text-red-500 text-sm mt-1" />
                                </div>

                                {/* Height */}
                                <div>
                                    <label htmlFor="height" className="block text-md">
                                        {t("guard_module.height")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Input
                                        id="height"
                                        type="number"
                                        placeholder={t("guard_module.enter_height")}
                                        {...getFieldProps("height")}
                                        onChange={(e) => setFieldValue("height", e.target.value)}
                                        onKeyDown={preventPlusMinus}
                                    />
                                    <ErrorMessage name="height" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                {/* Weight */}
                                <div>
                                    <label htmlFor="weight" className="block text-md">
                                        {t("guard_module.weight")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Input
                                        id="weight"
                                        type="number"
                                        placeholder={t("guard_module.enter_weight")}
                                        {...getFieldProps("weight")}
                                        onChange={(e) => setFieldValue("weight", e.target.value)}
                                        onKeyDown={preventPlusMinus}
                                    />
                                    <ErrorMessage name="weight" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                {/* Language */}
                                {/* <div>
                                    <label htmlFor="language" className="block text-sm">{t("guard_module.language")}</label>
                                    <Input id="language" type="text" placeholder={t("guard_module.enter_language")} {...getFieldProps("language")} />
                                    <ErrorMessage name="language" component="span" className="pt-1 text-red-500 text-sm" />
                                </div> */}

                                <div>
                                    <label htmlFor="package" className="block text-md">
                                        {t("guard_module.select_guard_type")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Select
                                        value={values.guardType}
                                        onValueChange={(value) => {
                                            setFieldValue("guardType", value);
                                        }}
                                    >
                                        <SelectTrigger className="input-class text-muted">
                                            <SelectValue placeholder={t("guard_module.select_guard_type")} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {/* <SelectGroup>
                                                <SelectLabel>{t("guard_module.select_guard_type")}</SelectLabel>
                                                {isLoading && <SelectItem value="loading">Loading...</SelectItem>}
                                                {guardTypeData?.data && guardTypeData?.data.length > 0 ? (
                                                    guardTypeData?.data
                                                        .filter((pkg: any) => pkg.isActive == 1) // ✅ Only active guard types
                                                        .map((pkg: any) => (
                                                            <SelectItem key={pkg._id} value={pkg._id}>
                                                                {pkg.title}
                                                            </SelectItem>
                                                        ))
                                                ) : (
                                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                                        {t("general_module.no_guards_found")}
                                                    </div>
                                                )}
                                            </SelectGroup> */}
                                            <SelectGroup>
                                                <SelectLabel>{t("guard_module.select_guard_type")}</SelectLabel>
                                                {isLoading && <SelectItem value="loading">Loading...</SelectItem>}
                                                {guardTypeData?.data && guardTypeData?.data.length > 0 ? (
                                                    (() => {
                                                        const activeGuardTypes = guardTypeData.data.filter(
                                                            (pkg: any) => pkg.isActive == 1
                                                        );
                                                        return activeGuardTypes.length > 0 ? (
                                                            activeGuardTypes.map((pkg: any) => (
                                                                <SelectItem key={pkg._id} value={pkg._id}>
                                                                    {pkg.title}
                                                                </SelectItem>
                                                            ))
                                                        ) : (
                                                            <div className="px-3 py-2 text-sm text-muted-foreground">
                                                                {t("general_module.no_data_found")}
                                                            </div>
                                                        );
                                                    })()
                                                ) : (
                                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                                        {t("general_module.no_guards_found")}
                                                    </div>
                                                )}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>

                                    <ErrorMessage name="guardType" component="span" className="text-red-600 text-sm" />
                                </div>

                                <div>
                                    {/* <InputIcon
                                        name="joinDate"
                                        type="date"
                                        value={formatDateForInput(values.joinDate)} // format Date -> "YYYY-MM-DD"
                                        onChange={(e) => {
                                            const dateValue = e.target.value ? new Date(e.target.value) : null;
                                            setFieldValue("joinDate", dateValue); // save as Date object
                                        }}
                                        onBlur={() => setFieldTouched("joinDate", true)}
                                        min={todayDate}
                                        prefixIcon={<Calendar className="text-primary" />}
                                        labelText="Join Date"
                                        placeholder="Enter the date"
                                        className="w-full"
                                    /> */}
                                    <label htmlFor="package" className="block text-md">
                                        {t("guard_module.join_date")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <AdvanceDatePicker
                                        date={values.joinDate || undefined}
                                        onDateChange={handleJoinDateChange}
                                        placeholder={t("date_time_picker.placeholder")}
                                        // disabled={shouldDisableFields}
                                        minDate={GUARD_JOIN_DATE_MIN}
                                        maxDate={getGuardJoinDateMax()}
                                        today={todayInCompanyTz}
                                    />

                                    <ErrorMessage name="joinDate" component="div" className="text-red-500 text-sm mt-1" />
                                </div>

                                <div className="col-span-2">
                                    <WeekoffDatesField
                                        value={values.weekoffDateKeys}
                                        onChange={(next) => setFieldValue("weekoffDateKeys", next)}
                                        t={t}
                                        attendanceTimezone={adminData?.attendanceTimezone}
                                    />
                                </div>

                                <div>
                                    <label className="block text-md mb-2">
                                        {t("guard_module.address")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <div className="relative">
                                        <Input
                                            id="address"
                                            type="text"
                                            placeholder={t("guard_module.enterAddress")}
                                            {...getFieldProps("address")}
                                        // disabled={locationFiledDisable}
                                        />
                                        {/* <span className="absolute top-1/2 right-4 -translate-y-1/2">
                                            <LocateFixed
                                                className="w-6 h-6 text-primary cursor-pointer"
                                                onClick={handleFindLocation}
                                            />
                                        </span> */}
                                    </div>
                                    <ErrorMessage name="address" component="p" className="text-red-600 text-sm mt-1" />
                                </div>

                                {/* Country */}
                                <div>
                                    <label className="block text-md mb-2">
                                        {t("site.country")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Select
                                        value={getFieldProps("countryId").value}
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
                                    >
                                        <SelectTrigger className="input-class h-10 text-md">
                                            <SelectValue placeholder={t("site.select_country")} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {countriesData?.map((country: any) => (
                                                <SelectItem key={country._id} value={country._id} className="text-md">
                                                    {country.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <ErrorMessage name="countryId" component="p" className="text-red-600 text-sm mt-1" />
                                </div>

                                {/* State */}
                                <div>
                                    <label className="block text-md mb-2">{t("site.state")}</label>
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
                                        <SelectContent>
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
                                    <ErrorMessage name="stateId" component="p" className="text-red-600 text-sm mt-1" />
                                </div>

                                {/* City */}
                                <div>
                                    <label className="block text-md mb-2">{t("site.city")}</label>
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
                                        <SelectContent>
                                            {stateFetching ? (
                                                <div className="px-3 py-2 text-sm text-muted-foreground">{t("common.loading")}</div>
                                            ) : statesData?.length == 0 ? (
                                                cityFetching ? (
                                                    <div className="px-3 py-2 text-sm text-muted-foreground">
                                                        {t("common.loading")}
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
                                    <ErrorMessage name="cityId" component="p" className="text-red-600 text-sm mt-1" />
                                </div>

                                {/* Zipcode */}
                                {/* <div>
                                    <label htmlFor="zipcode" className="block text-sm">{t("guard_module.zipcode")}</label>
                                    <Input id="zipcode" type="text" placeholder={t("guard_module.enter_zipcode")} {...getFieldProps("zipcode")} />
                                    <ErrorMessage name="zipcode" component="span" className="pt-1 text-red-500 text-md" />
                                </div> */}

                                {/* Notes */}
                                <div>
                                    <label htmlFor="notes" className="block text-sm">
                                        {t("guard_module.notes")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Textarea
                                        id="notes"
                                        placeholder={t("guard_module.enter_notes")}
                                        className={cn(
                                            "h-full max-h-[calc(100%-34px)]",
                                            formik.values.guardDocument.length > 0 && "max-h-[calc(100%-22px)]"
                                        )}
                                        {...getFieldProps("notes")}
                                    />
                                    <ErrorMessage name="notes" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                {/* File Upload */}
                                <div className={cn("mt-0")}>
                                    <label className="block text-md">{t("guard_module.guard_image")}</label>
                                    {/* <input type="file" accept="image/*" multiple onChange={handleFileChange} /> */}
                                    <div className={cn("", formik.values.guardDocument.length > 0 && "border rounded-md")}>
                                        <FileUploader
                                            onChange={handleFileChange}
                                            multiple
                                            maxFiles={5}
                                            accept="image/*,.pdf"
                                            className={cn("my-custom", formik.values.guardDocument.length > 0 && "border-none")}
                                            selectedFiles={values.guardDocument
                                                .filter((file: any) => file?.file instanceof File)
                                                .map((doc: any) => doc.file)} // Extract the File objects
                                            selectFileText={t("common.select_image")}
                                            selectedFilesText={t("common.image_selected")}
                                            fileTypeText={t("common.supported_guard_file_types")}
                                        />
                                        <ErrorMessage
                                            name="guardDocument"
                                            component="span"
                                            className="pt-1 text-red-500 text-sm"
                                        />

                                        <div className="flex flex-wrap p-2 gap-2">
                                            {formik.values.guardDocument.map((file, idx) => (
                                                <div key={idx} className="relative w-24 h-24 border rounded overflow-hidden">
                                                    {isPDF(file) ? (
                                                        <IconPdf />
                                                    ) : (
                                                        <Image src={file.path} alt={`preview-${idx}`} className="object-cover" fill />
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveImage(idx)}
                                                        className="absolute top-1 right-1 bg-white rounded-full p-1 shadow"
                                                    >
                                                        <X className="w-4 h-4 text-red-600" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <div className="p-0 xl:p-0 flex items-center justify-end">
                                <Button type="submit" disabled={btnLoading} className="min-w-28">
                                    {btnLoading ? <Loader /> : t("common.submit")}
                                </Button>
                            </div>
                        </form>
                    </FormikProvider>
                </div>
            </CardContent>
            {/* <GoogleMapModal
                open={isModalOpen}
                close={() => setIsModalOpen(false)}
                handleClickLocationData={handleClickLocationData}
                locationData={allLocationData}
                isDisable={false}
            /> */}
        </Card>
    );
};

export default AddGuard;
