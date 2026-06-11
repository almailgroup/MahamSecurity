    "use client";
    import { Button } from "@/components/ui/button";
    import { Input } from "@/components/ui/input";
    import { useCallback, useEffect, useState, useMemo, useRef } from "react";
    import { useFormik, FormikProvider, ErrorMessage } from "formik";
    import { useMutation, useQuery, useQueryClient } from "react-query";
    import { toast } from "react-toastify";
    import { Loader, X, ArrowLeft, Camera } from "lucide-react";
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
    import { handleApiError } from "@/lib/validation";
    import { createGuardFormValidator } from "@/lib/guardExpiryValidation";
    // import { buildWeekoffPayload } from "@/lib/weekoffDates";
    import { sanitizeWeekOffDays } from "@/lib/weekOffDays";
    import { GuardExtendedFormFields } from "@/components/common/guard/GuardExtendedFormFields";
    import { GuardNationalityField } from "@/components/common/guard/GuardNationalityField";
    import { GuardJoinWeekoffRow } from "@/components/common/guard/GuardJoinWeekoffRow";
    import { GuardJoinDateField } from "@/components/common/guard/GuardJoinDateField";
    import { GuardSelfieReminderField } from "@/components/common/guard/GuardSelfieReminderField";
    import {
        GUARD_PAIRED_FIELD_LABEL_CLASS,
        GUARD_PAIRED_ROW_CLASS,
    } from "@/components/common/guard/guardFormFieldLayout";
    import { GuardAddressLocationFields } from "@/components/common/guard/GuardAddressLocationFields";
    import {
        buildGuardExtendedApiFields,
        buildGuardPresentAddressPayload,
        emptyGuardExtendedFormValues,
        omitPresentAddressFormFields,
        parseGuardDate,
        resolveAttendanceSettingRecord,
        resolveDefaultSelfieReminderInterval,
    } from "@/lib/guardFormPayload";
    import { uploadS3File } from "@/helpers/uploadImageHelper";
    import { deleteImageS3Bucket } from "@/aws/fileUpload";
    import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
    import { useAuthStore } from "@/hooks/useAuthStore";
    import { formatDateInTimezone } from "@/helpers/timezoneHelper";
    import FileUploader from "@/components/ui/FileUploader";
    import { Textarea } from "@/components/ui/textarea";
    import { cn } from "@/lib/utils";
    import IconPdf from "@/components/icons/IconPdf";
    import { useAppNavigation } from "@/hooks/useAppNavigation";
    import { sitesList } from "@/actions/siteAction";
    import { UserType } from "@/actions/clientCommon";
    import {
        blockSpaceKeyDown,
        createGuardFieldBlurHandler,
        applyGuardNumberDuplicateFieldError,
        clearGuardFieldError,
        createGuardFormSubmitHandler,
        createGuardTextFieldProps,
        extractGuardNumberDuplicateMessage,
        handleGuardFieldValueChange,
        handleGuardFormFieldInteraction,
        isGuardNumberDuplicateApiError,
        scrollToFirstGuardFormError,
    } from "@/components/common/guard/guardFormValidation";
    import { getAttandanceSettingV2 } from "@/actions/profileAction";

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
        const [presentCountryId, setPresentCountryId] = useState<any>();
        const [presentStateId, setPresentStateId] = useState<any>();
        const [sameAsCurrent, setSameAsCurrent] = useState(false);
        const presentAddressSnapshot = useRef<Record<string, string> | null>(null);
        const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
        const [currentPage, setCurrentPage] = useState(1);
        const [limit, setLimit] = useState(10);
        const addGuardSchema = addGuardValidationSchema(t);
        const userType = Number(adminData?.userType);
        const showSiteSelect = [UserType.COMPANY, UserType.SUPERVISOR].includes(userType);

        const { data: attendanceSetting } = useQuery(
            useMemo(() => ["getAttendanceSettingV2ForAddGuard"], []),
            async () => {
                const response = await getAttandanceSettingV2();
                if (response?.status == 2) {
                    handleApiError(response);
                    return null;
                }
                return resolveAttendanceSettingRecord(response?.data);
            },
            {
                refetchOnWindowFocus: false,
                staleTime: 60_000,
            }
        );

        const defaultSelfieReminderInterval = useMemo(
            () => resolveDefaultSelfieReminderInterval(attendanceSetting),
            [attendanceSetting]
        );

        const { data: siteOptions = [], isLoading: isSiteLoading } = useQuery(
            useMemo(() => ["sitesForAddGuard", userType], [userType]),
            async () => {
                const response = await sitesList({ page: 1, limit: 500, isPermission: true });
                if (response?.status === 2) {
                    handleApiError(response);
                    return [];
                }
                return (response.data as { _id: string; name: string; isActive?: number }[]) ?? [];
            },
            {
                enabled: showSiteSelect,
                refetchOnWindowFocus: false,
                staleTime: 60_000,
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
            },
            {
                enabled: !!stateId,
                refetchOnWindowFocus: false,
            }
        );

        // present address state list
        const { data: presentStatesData, isFetching: presentStateFetching } = useQuery(
            useMemo(() => ["list-states", presentCountryId, "present"], [presentCountryId]),
            async () => {
                if (presentCountryId) {
                    const response = await stateList(presentCountryId);
                    return response?.data;
                }
            },
            {
                enabled: !!presentCountryId,
                refetchOnWindowFocus: false,
            }
        );

        // present address city list
        const { data: presentCitiesData, isFetching: presentCityFetching } = useQuery(
            useMemo(() => ["list-cities", presentStateId, "present"], [presentStateId]),
            async () => {
                if (presentStateId) {
                    const response = await citiesList(presentStateId);
                    return response?.data;
                }
            },
            {
                enabled: !!presentStateId,
                refetchOnWindowFocus: false,
            }
        );

        const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
        const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
        const [submitAttempted, setSubmitAttempted] = useState(false);

        const formik = useFormik<
            Omit<AddGuardPayload, "experience" | "civilId" | "civilIdExpiryDate" | "passportExpiryDate" | "drivingLicenceExpiryDate" | "selfieReminderInterval"> &
                {
                    experience: number | string;
                    selfieReminderInterval: number | string;
                    civilId: string;
                    civilIdExpiryDate: Date | null;
                    passportExpiryDate: Date | null;
                    drivingLicenceExpiryDate: Date | null;
                    weekOffDays: number[];
                    // weekoffDateKeys: string[];
                    presentAddressFull: string;
                    presentAddressCountryId: string;
                    presentAddressStateId: string;
                    presentAddressCityId: string;
                    presentAddressCountry: string;
                    presentAddressState: string;
                    presentAddressCity: string;
                }
        >({
            enableReinitialize: true,

            initialValues: {
                name: "",
                email: "",
                guardNumber: "",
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
                presentAddressCountryId: "",
                presentAddressStateId: "",
                presentAddressCityId: "",
                presentAddressCountry: "",
                presentAddressState: "",
                presentAddressCity: "",
                weekOffDays: [],
                // weekoffDateKeys: [],
                siteId: "",
                ...emptyGuardExtendedFormValues,
            },

            validateOnMount: false,
            validateOnBlur: false,
            validateOnChange: submitAttempted,
            validate: createGuardFormValidator(addGuardSchema, t, { checkPassport: true }),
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
                            const uploadedFiles = await uploadS3File(filesToUpload, "document");
                            uploadedFileObjects = uploadedFiles.map((uploaded: any, index: number) => ({
                                name: filesToUpload[index].name,
                                size: filesToUpload[index].size,
                                type: filesToUpload[index].type,
                                path: uploaded.path,
                                thumbnail: null, // or generate if needed
                            }));
                        } catch (uploadError: any) {
                            toast.error(uploadError.message || t("common.failed_to_upload"));
                            setBtnLoading(false);
                            return;
                        }
                    }

                    const { weekOffDays, ...rest } = omitPresentAddressFormFields(values as unknown as Record<string, unknown>) as { weekOffDays: number[] } & Record<string, unknown>;
                    // const weekoffDates = buildWeekoffPayload(
                    //     weekoffDateKeys as string[],
                    //     undefined,
                    //     adminData?.attendanceTimezone
                    // );
                    let uploadedProfileImageUrl = null;
                    if (profileImageFile) {
                        try {
                            uploadedProfileImageUrl = await uploadS3File(profileImageFile, "profile");
                        } catch (uploadError: any) {
                            toast.error(uploadError.message || t("common.failed_to_upload"));
                            setBtnLoading(false);
                            return;
                        }
                    }

                    const presentAddressPayload = buildGuardPresentAddressPayload(values);
                    
                    const payload: AddGuardPayload = {
                        ...(rest as unknown as AddGuardPayload),
                        ...buildGuardExtendedApiFields(
                            values as unknown as Parameters<typeof buildGuardExtendedApiFields>[0],
                            defaultSelfieReminderInterval
                        ),
                        presentAddress: presentAddressPayload,
                        presentAddressCountryId: values.presentAddressCountryId || null,
                        presentAddressStateId: values.presentAddressStateId || null,
                        presentAddressCityId: values.presentAddressCityId || null,
                        nationality: values.nationality || "",
                        civilId: values.civilId?.trim() || null,
                        passportNumber: values.passportNumber || "",
                        passportExpiryDate: values.passportExpiryDate ?? null,
                        siteId: values.siteId?.trim() ? values.siteId.trim() : null,
                        ...(values.guardNumber?.trim() ? { guardNumber: values.guardNumber.trim() } : {}),
                        joinDate:
                            values.joinDate instanceof Date
                                ? formatDateAsYmd(values.joinDate)
                                : values.joinDate || null,
                        guardDocument: uploadedFileObjects,
                        profileImage: uploadedProfileImageUrl,
                        weekOffDays: sanitizeWeekOffDays(weekOffDays as number[]),
                        // ...(weekoffDates.length > 0 ? { weekoffDates } : {}),
                    };

                    await addGuard(payload);
                } catch {
                    setBtnLoading(false);
                }
            },
        });

        const {
            handleSubmit,
            resetForm,
            getFieldProps,
            setFieldError,
            setErrors,
            setFieldValue,
            setFieldTouched,
            validateField,
            validateForm,
            values,
            errors,
        } = formik;

        const hasAppliedSettingDefault = useRef(false);
        useEffect(() => {
            if (hasAppliedSettingDefault.current || attendanceSetting?.selfieReminderInterval == null) {
                return;
            }
            const parsed = Number(attendanceSetting.selfieReminderInterval);
            if (!Number.isFinite(parsed)) {
                return;
            }
            setFieldValue("selfieReminderInterval", parsed);
            hasAppliedSettingDefault.current = true;
        }, [attendanceSetting?.selfieReminderInterval, setFieldValue]);

        const formRef = useRef<HTMLFormElement>(null);

        const extendedFormValues = useMemo(
            () => ({
                civilId: values.civilId || "",
                civilIdExpiryDate: values.civilIdExpiryDate ?? null,
                passportNumber: values.passportNumber || "",
                passportExpiryDate: values.passportExpiryDate ?? null,
                drivingLicence: values.drivingLicence || "",
                drivingLicenceExpiryDate: values.drivingLicenceExpiryDate ?? null,
                qualification: values.qualification || "",
                experience: values.experience ?? "",
            }),
            [
                values.civilId,
                values.civilIdExpiryDate,
                values.passportNumber,
                values.passportExpiryDate,
                values.drivingLicence,
                values.drivingLicenceExpiryDate,
                values.qualification,
                values.experience,
            ]
        );

        const handleNationalityChange = useCallback(
            (value: string) => {
                handleGuardFieldValueChange({
                    field: "nationality",
                    value,
                    setFieldValue,
                    setFieldError,
                    setErrors,
                    errors,
                });
            },
            [setFieldValue, setFieldError, setErrors, errors]
        );

        const onGuardFormSubmit = useMemo(
            () =>
                createGuardFormSubmitHandler({
                    validateForm,
                    setErrors,
                    setFieldTouched,
                    setSubmitAttempted,
                    handleSubmit,
                    formRef,
                }),
            [validateForm, setErrors, setFieldTouched, handleSubmit]
        );

        const guardTextFieldHandlers = useMemo(
            () => ({
                setFieldValue,
                setFieldTouched,
                validateField,
            }),
            [setFieldValue, setFieldTouched, validateField]
        );

        const getGuardTextFieldProps = useCallback(
            (fieldName: string, options?: { blockSpaces?: boolean }) =>
                createGuardTextFieldProps(fieldName, getFieldProps as any, guardTextFieldHandlers, options),
            [getFieldProps, guardTextFieldHandlers]
        );

        const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            const value = e.target.value;
            setFieldValue("email", value, submitAttempted);
            setFieldTouched("email", true, false);
        };

        const handleEmailBlur = useMemo(
            () =>
                createGuardFieldBlurHandler({
                    fieldName: "email",
                    ...guardTextFieldHandlers,
                }),
            [guardTextFieldHandlers]
        );

        const copyPermanentToPresent = useCallback(() => {
            setFieldValue("presentAddressFull", values.address || "");
            setFieldValue("presentAddressCountryId", values.countryId || "");
            setFieldValue("presentAddressStateId", values.stateId || "");
            setFieldValue("presentAddressCityId", values.cityId || "");
            setFieldValue("presentAddressCountry", values.country || "");
            setFieldValue("presentAddressState", values.state || "");
            setFieldValue("presentAddressCity", values.city || "");
            setPresentCountryId(values.countryId || undefined);
            setPresentStateId(values.stateId || undefined);
            clearGuardFieldError(setFieldError, "presentAddressFull");
            clearGuardFieldError(setFieldError, "presentAddressCountryId");
            clearGuardFieldError(setFieldError, "presentAddressStateId");
            clearGuardFieldError(setFieldError, "presentAddressCityId");
        }, [
            values.address,
            values.countryId,
            values.stateId,
            values.cityId,
            values.country,
            values.state,
            values.city,
            setFieldValue,
            setFieldError,
        ]);

        useEffect(() => {
            if (sameAsCurrent) {
                copyPermanentToPresent();
            }
        }, [sameAsCurrent, copyPermanentToPresent]);

        useEffect(() => {
            if (sameAsCurrent && values.cityId && presentCitiesData && presentCitiesData.length > 0) {
                const cityExists = presentCitiesData.find((city: any) => city._id === values.cityId);
                if (cityExists && values.presentAddressCityId !== values.cityId) {
                    setFieldValue("presentAddressCityId", values.cityId);
                    clearGuardFieldError(setFieldError, "presentAddressCityId");
                }
            }
        }, [sameAsCurrent, values.cityId, presentCitiesData, values.presentAddressCityId, setFieldValue, setFieldError]);

        const handleSameAsCurrentChange = (checked: boolean) => {
            if (checked) {
                presentAddressSnapshot.current = {
                    presentAddressFull: values.presentAddressFull || "",
                    presentAddressCountryId: values.presentAddressCountryId || "",
                    presentAddressStateId: values.presentAddressStateId || "",
                    presentAddressCityId: values.presentAddressCityId || "",
                    presentAddressCountry: values.presentAddressCountry || "",
                    presentAddressState: values.presentAddressState || "",
                    presentAddressCity: values.presentAddressCity || "",
                };
                copyPermanentToPresent();
            } else {
                const snapshot = presentAddressSnapshot.current;
                if (snapshot) {
                    setFieldValue("presentAddressFull", snapshot.presentAddressFull);
                    setFieldValue("presentAddressCountryId", snapshot.presentAddressCountryId);
                    setFieldValue("presentAddressStateId", snapshot.presentAddressStateId);
                    setFieldValue("presentAddressCityId", snapshot.presentAddressCityId);
                    setFieldValue("presentAddressCountry", snapshot.presentAddressCountry);
                    setFieldValue("presentAddressState", snapshot.presentAddressState);
                    setFieldValue("presentAddressCity", snapshot.presentAddressCity);
                    setPresentCountryId(snapshot.presentAddressCountryId || undefined);
                    setPresentStateId(snapshot.presentAddressStateId || undefined);
                }
                presentAddressSnapshot.current = null;
            }
            setSameAsCurrent(checked);
        };

        const { mutateAsync: addGuard } = useMutation(
            async (data: AddGuardPayload) => {
                return await addGuardApi(data);
            },
            {
                onSuccess: async (data: any, variables: AddGuardPayload) => {
                    const errorStatus = data?.status;
                    if (errorStatus == 2) {
                        if (isGuardNumberDuplicateApiError(data)) {
                            const duplicateMessage = extractGuardNumberDuplicateMessage(
                                data,
                                t("guard_module.employee_id_already_exists")
                            );
                            applyGuardNumberDuplicateFieldError({
                                setFieldError,
                                setFieldTouched,
                                setSubmitAttempted,
                                setErrors,
                                errors,
                                message: duplicateMessage,
                            });
                            scrollToFirstGuardFormError(formRef.current, { guardNumber: duplicateMessage });
                        } else if (typeof data?.error === "string") {
                            toast.error(t(data.error) || data.error);
                        } else {
                            handleApiError(data?.error, setFieldError);
                        }
                        // Cleanup orphaned profile image if backend validation fails
                        if (variables.profileImage) {
                            try {
                                await deleteImageS3Bucket({ fileKey: variables.profileImage });
                            } catch (e) {
                                console.error("Failed to delete orphaned profile image from S3:", e);
                            }
                        }
                    } else {
                        toast.success(data.message||"Guard added successfully.");
                        router.push(`list`);
                        queryClient.invalidateQueries(["GuardList"]);
                    }
                    setBtnLoading(false);
                },
                onError: async (error, variables) => {
                    setBtnLoading(false);
                    if (variables.profileImage) {
                        try {
                            await deleteImageS3Bucket({ fileKey: variables.profileImage });
                        } catch (e) {
                            console.error("Failed to delete orphaned profile image from S3:", e);
                        }
                    }
                },
            }
        );

        const { mutateAsync: uploadProfile } = useMutation(
            async (data: any) => {
                const response = await uploadS3File(data, "document");
                return response;
            },
            {
                onSuccess: async (res) => { },
                onError: (error: any) => {
                    const errorMessage = error || t("cms.something_went_wrong");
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

        const getPresentStateName = (stateId: string) => {
            const state = presentStatesData?.find((s: any) => s._id === stateId);
            return state?.name || "";
        };

        const getPresentCityName = (cityId: string) => {
            const city = presentCitiesData?.find((c: any) => c._id === cityId);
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

        const handleProfileImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (file) {
                const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
                if (!allowedTypes.includes(file.type)) {
                    toast.error(t("Invalid file type. Only images are allowed."));
                    return;
                }
                setProfileImageFile(file);
                setProfileImagePreview(URL.createObjectURL(file));
            }
        };

        const handleFindLocation = () => {
            setIsModalOpen(true);
        };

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
                            <form
                                ref={formRef}
                                onSubmit={onGuardFormSubmit}
                                onChange={(e) => handleGuardFormFieldInteraction(setFieldTouched, e)}
                                className="space-y-4 px-6 py-4"
                            >
                                <div className="flex justify-center mb-6">
                                    <div className="w-32 h-32 relative">
                                        <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center border-2 border-gray-200">
                                            {profileImagePreview ? (
                                                <Image
                                                    src={profileImagePreview}
                                                    alt="Profile Preview"
                                                    width={240}
                                                    height={240}
                                                    className="w-full h-full object-cover object-center"
                                                />
                                            ) : (
                                                <div className="flex items-center justify-center bg-gray-100 text-gray-400 w-full h-full">
                                                    <Camera className="w-8 h-8" />
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <label
                                                htmlFor="profile-upload"
                                                className="absolute cursor-pointer -bottom-0 end-1.5 w-8 h-8 rounded-full border-border bg-primary flex items-center justify-center border shadow-sm"
                                            >
                                                <Camera className="text-white w-4" />
                                            </label>
                                            <input
                                                className="hidden"
                                                type="file"
                                                id="profile-upload"
                                                accept="image/*"
                                                onChange={handleProfileImageChange}
                                            />
                                            {profileImagePreview && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setProfileImageFile(null);
                                                        setProfileImagePreview(null);
                                                        const fileInput = document.getElementById('profile-upload') as HTMLInputElement;
                                                        if (fileInput) fileInput.value = '';
                                                    }}
                                                    className="absolute -top-0 -start-0 w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 shadow-sm border border-white"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                {/* Two fields per row */}
                                <div className="grid grid-cols-2 gap-4">
                                    {/* Name */}
                                    <div data-guard-field="name">
                                        <label htmlFor="name" className="block text-md mb-1.5">
                                            {t("guard_module.name")}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <Input
                                            id="name"
                                            type="text"
                                            placeholder={t("guard_module.enter_name")}
                                            {...getGuardTextFieldProps("name")}
                                        />
                                        <ErrorMessage name="name" component="span" className="pt-1 text-red-500 text-sm" />
                                    </div>

                                    {/* Email */}
                                    <div data-guard-field="email">
                                        <label htmlFor="email" className="block text-md mb-1.5">
                                            {t("guard_module.email")}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <Input
                                            id="email"
                                            name="email"
                                            type="email"
                                            placeholder={t("guard_module.enter_email")}
                                            autoComplete=""
                                            value={values.email || ""}
                                            onChange={handleEmailChange}
                                            onKeyDown={blockSpaceKeyDown}
                                            onBlur={handleEmailBlur}
                                        />
                                        <ErrorMessage name="email" component="span" className="pt-1 text-red-500 text-sm" />
                                    </div>

                                    <div className="col-span-2" data-guard-field="guardNumber">
                                        <label htmlFor="guardNumber" className="block text-md mb-1.5">
                                            {t("guard_module.guard_number")}
                                        </label>
                                        <Input
                                            id="guardNumber"
                                            type="text"
                                            placeholder={t("guard_module.guard_number_placeholder")}
                                            maxLength={50}
                                            {...getGuardTextFieldProps("guardNumber")}
                                            onChange={(e) => {
                                                clearGuardFieldError(setFieldError, "guardNumber");
                                                setErrors?.({ ...(errors as Record<string, string>), guardNumber: "" });

                                                handleGuardFieldValueChange({
                                                    field: "guardNumber",
                                                    value: e.target.value,
                                                    setFieldValue,
                                                    setFieldError,
                                                    setErrors,
                                                    errors,
                                                });
                                            }}
                                        />
                                        <ErrorMessage
                                            name="guardNumber"
                                            component="span"
                                            className="pt-1 text-red-500 text-sm"
                                        />
                                    </div>

                                    {/* Mobile */}
                                    {/* <div>
                                        <label htmlFor="mobile" className="block text-sm mb-1.5">{t("guard_module.mobile")}</label>
                                        <Input id="mobile" type="text" placeholder={t("guard_module.enter_mobile")} {...getFieldProps("mobile")} />
                                        <ErrorMessage name="mobile" component="span" className="pt-1 text-red-500 text-md" />
                                    </div> */}

                                    <div data-guard-field="mobile">
                                        <label htmlFor="number" className="block text-md mb-1.5">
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
                                    <div data-guard-field="password">
                                        <label htmlFor="password" className="block text-md mb-1.5">
                                            {t("guard_module.password")}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <InputPassWord
                                            id="password"
                                            type="password"
                                            placeholder={t("guard_module.enter_password")}
                                            {...getGuardTextFieldProps("password", { blockSpaces: true })}
                                            autoComplete="new-password"
                                        />
                                        <ErrorMessage name="password" component="span" className="pt-1 text-red-500 text-sm" />
                                    </div>

                                    <div data-guard-field="gender">
                                        <label htmlFor="gender" className="block text-md mb-1.5">
                                            {t("guard_module.gender")}
                                            <span className="text-red-600">*</span>
                                        </label>

                                        <Select
                                            value={values.gender}
                                            onValueChange={(value) => {
                                                handleGuardFieldValueChange({
                                                    field: "gender",
                                                    value,
                                                    setFieldValue,
                                                    setFieldError,
                                                    setErrors,
                                                    errors,
                                                });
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

                                    <div data-guard-field="dateOfBirth">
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
                                    <div data-guard-field="height">
                                        <label htmlFor="height" className="block text-md mb-1.5">
                                            {t("guard_module.height")}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <Input
                                            id="height"
                                            type="number"
                                            placeholder={t("guard_module.enter_height")}
                                            {...getGuardTextFieldProps("height")}
                                            onChange={(e) => setFieldValue("height", e.target.value)}
                                            onKeyDown={preventPlusMinus}
                                        />
                                        <ErrorMessage name="height" component="span" className="pt-1 text-red-500 text-sm" />
                                    </div>

                                    {/* Weight */}
                                    <div data-guard-field="weight">
                                        <label htmlFor="weight" className="block text-md mb-1.5">
                                            {t("guard_module.weight")}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <Input
                                            id="weight"
                                            type="number"
                                            placeholder={t("guard_module.enter_weight")}
                                            {...getGuardTextFieldProps("weight")}
                                            onChange={(e) => setFieldValue("weight", e.target.value)}
                                            onKeyDown={preventPlusMinus}
                                        />
                                        <ErrorMessage name="weight" component="span" className="pt-1 text-red-500 text-sm" />
                                    </div>

                                    {/* Language */}
                                    {/* <div>
                                        <label htmlFor="language" className="block text-sm mb-1.5">{t("guard_module.language")}</label>
                                        <Input
                                            id="language"
                                            type="text"
                                            placeholder={t("guard_module.enter_language")}
                                            {...getGuardTextFieldProps("language")}
                                        />
                                        <ErrorMessage name="language" component="span" className="pt-1 text-red-500 text-sm" />
                                    </div> */}

                                    <div data-guard-field="guardType">
                                        <label htmlFor="package" className="block text-md mb-1.5">
                                            {t("guard_module.select_guard_type")}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <Select
                                            value={values.guardType}
                                            onValueChange={(value) => {
                                                handleGuardFieldValueChange({
                                                    field: "guardType",
                                                    value,
                                                    setFieldValue,
                                                    setFieldError,
                                                    setErrors,
                                                    errors,
                                                });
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

                                    <GuardSelfieReminderField
                                        t={t}
                                        value={values.selfieReminderInterval ?? ""}
                                        defaultInterval={defaultSelfieReminderInterval}
                                        setFieldValue={setFieldValue}
                                        setFieldTouched={setFieldTouched}
                                        getFieldProps={getFieldProps as unknown as (name: string) => Record<string, unknown>}
                                    />

                                    <GuardJoinWeekoffRow
                                        t={t}
                                        weekOffDays={values.weekOffDays}
                                        onWeekOffDaysChange={(next) => setFieldValue("weekOffDays", next)}
                                    />

                                    <div className={GUARD_PAIRED_ROW_CLASS}>
                                        <GuardJoinDateField
                                            t={t}
                                            date={parseGuardDate(values.joinDate)}
                                            onDateChange={handleJoinDateChange}
                                            placeholder={t("date_time_picker.placeholder")}
                                            minDate={GUARD_JOIN_DATE_MIN}
                                            maxDate={getGuardJoinDateMax()}
                                            today={todayInCompanyTz}
                                        />
                                        {showSiteSelect && (
                                            <div className="w-full space-y-0" data-guard-field="siteId">
                                                <label htmlFor="siteId" className={GUARD_PAIRED_FIELD_LABEL_CLASS}>
                                                    {t("guard_module.select_site")}
                                                </label>
                                                <Select
                                                    value={values.siteId || ""}
                                                    onValueChange={(value) => {
                                                        handleGuardFieldValueChange({
                                                            field: "siteId",
                                                            value,
                                                            setFieldValue,
                                                            setFieldError,
                                                            setErrors,
                                                            errors,
                                                        });
                                                    }}
                                                    disabled={isSiteLoading}
                                                >
                                                    <SelectTrigger className="input-class h-10 text-md w-full">
                                                        <SelectValue
                                                            placeholder={
                                                                isSiteLoading
                                                                    ? t("common.loading")
                                                                    : t("guard_module.select_site")
                                                            }
                                                        />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {siteOptions
                                                            .filter((site) => site.isActive !== 0)
                                                            .map((site) => (
                                                                <SelectItem key={site._id} value={site._id} className="text-md">
                                                                    {site.name}
                                                                </SelectItem>
                                                            ))}
                                                    </SelectContent>
                                                </Select>
                                                <ErrorMessage
                                                    name="siteId"
                                                    component="span"
                                                    className="text-red-600 text-sm"
                                                />
                                            </div>
                                        )}
                                    </div>

                                    <GuardNationalityField
                                        t={t}
                                        value={values.nationality}
                                        onChange={handleNationalityChange}
                                    />

                                    <GuardExtendedFormFields
                                        t={t}
                                        values={extendedFormValues}
                                        setFieldValue={setFieldValue}
                                        setFieldTouched={setFieldTouched}
                                        setFieldError={setFieldError}
                                        getFieldProps={getGuardTextFieldProps}
                                        today={todayInCompanyTz}
                                    />

                                    <GuardAddressLocationFields
                                        t={t}
                                        getFieldProps={getGuardTextFieldProps as unknown as (name: string) => Record<string, unknown>}
                                        setFieldValue={setFieldValue}
                                        setFieldTouched={setFieldTouched}
                                        setFieldError={setFieldError}
                                        setErrors={setErrors}
                                        errors={errors}
                                        address={values.address}
                                        presentAddressFull={values.presentAddressFull}
                                        sameAsCurrent={sameAsCurrent}
                                        onSameAsCurrentChange={handleSameAsCurrentChange}
                                        countryId={countryId}
                                        stateId={stateId}
                                        presentCountryId={presentCountryId}
                                        presentStateId={presentStateId}
                                        setCountryId={setCountryId}
                                        setStateId={setStateId}
                                        setPresentCountryId={setPresentCountryId}
                                        setPresentStateId={setPresentStateId}
                                        countriesData={countriesData}
                                        statesData={statesData}
                                        citiesData={citiesData}
                                        presentStatesData={presentStatesData}
                                        presentCitiesData={presentCitiesData}
                                        stateFetching={stateFetching}
                                        cityFetching={cityFetching}
                                        presentStateFetching={presentStateFetching}
                                        presentCityFetching={presentCityFetching}
                                        getCountryName={getCountryName}
                                        getStateName={getStateName}
                                        getCityName={getCityName}
                                        getPresentStateName={getPresentStateName}
                                        getPresentCityName={getPresentCityName}
                                    />

                                    {/* Notes */}
                                    <div data-guard-field="notes">
                                        <label htmlFor="notes" className="block text-sm mb-1.5">
                                            {t("guard_module.notes")}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <Textarea
                                            id="notes"
                                            placeholder={t("guard_module.enter_notes")}
                                            className="h-[120px] resize-none"
                                            {...getGuardTextFieldProps("notes")}
                                        />
                                        <ErrorMessage name="notes" component="span" className="pt-1 text-red-500 text-sm" />
                                    </div>

                                    {/* File Upload */}
                                    <div className={cn("mt-0")}>
                                        <label className="block text-md mb-1.5">{t("guard_module.guard_image")}</label>
                                        <div className={cn("", formik.values.guardDocument.length > 0 && "border rounded-md")}>
                                            <FileUploader
                                                onChange={handleFileChange}
                                                multiple
                                                maxFiles={5}
                                                accept="image/*,.pdf"
                                                className={cn("my-custom", formik.values.guardDocument.length > 0 && "border-none")}
                                                selectedFiles={values.guardDocument
                                                    .filter((file: any) => file?.file instanceof File)
                                                    .map((doc: any) => doc.file)}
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
                                                    <div key={idx} className="relative w-24 h-24 border border-input rounded overflow-hidden">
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
