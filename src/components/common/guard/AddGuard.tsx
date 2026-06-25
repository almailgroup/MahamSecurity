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
    AddGuardPayload,
    getGuardTypeList,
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
import { GuardLeavePolicyField } from "@/components/common/guard/GuardLeavePolicyField";
import { GuardFormPrerequisitesAlert } from "@/components/common/guard/GuardFormPrerequisitesAlert";
import { useGuardFormPrerequisites, type GuardFormPrerequisiteGuardType, type GuardFormPrerequisiteKey } from "@/components/common/guard/useGuardFormPrerequisites";
import { GuardJoinDateField } from "@/components/common/guard/GuardJoinDateField";
import { GuardSelfieReminderField } from "@/components/common/guard/GuardSelfieReminderField";
import { GuardAddressLocationFields } from "@/components/common/guard/GuardAddressLocationFields";
import { validateGuardProfileImageFile } from "@/components/common/guard/guardProfileImageValidation";
import {
    buildGuardExtendedApiFields,
    buildGuardPresentAddressPayload,
    emptyGuardExtendedFormValues,
    omitPresentAddressFormFields,
    parseGuardDate,
    GUARD_ATTENDANCE_SETTING_QUERY_OPTIONS,
    resolveAttendanceSettingRecord,
    resolveDefaultSelfieReminderInterval,
} from "@/lib/guardFormPayload";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { deleteImageS3Bucket } from "@/aws/fileUpload";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import { useAuthStore } from "@/hooks/useAuthStore";
import {
    getTimezoneTodayLocalDate,
    toCompanyTimezoneLocalDate,
} from "@/helpers/timezoneHelper";
import FileUploader from "@/components/ui/FileUploader";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import IconPdf from "@/components/icons/IconPdf";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { UserType } from "@/actions/clientCommon";
import { getAttandanceSettingV2 } from "@/actions/profileAction";
import {
    GUARD_PAIRED_FIELD_LABEL_CLASS,
    GUARD_PAIRED_ROW_CLASS,
    GUARD_JOIN_WEEKOFF_ROW_CLASS,
} from "@/components/common/guard/guardFormFieldLayout";
import {
    blockSpaceKeyDown,
    clearGuardFieldError,
    clearGuardFieldErrorState,
    coerceGuardFieldErrorMessage,
    createGuardFieldBlurHandler,
    createGuardFormSubmitHandler,
    createGuardTextFieldProps,
    extractGuardNumberDuplicateMessage,
    getGuardFieldErrorClass,
    handleGuardFieldValueChange,
    handleGuardFormApiError,
    handleGuardFormFieldInteraction,
    isGuardNumberDuplicateApiError,
    markGuardFieldTouched,
    normalizeGuardApiErrorPayload,
} from "@/components/common/guard/guardFormValidation";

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

const ADD_GUARD_EMPLOYEE_TYPES_QUERY_KEY = "addGuardEmployeeTypes";

async function fetchAddGuardEmployeeTypes(): Promise<GuardFormPrerequisiteGuardType[]> {
    const guardTypeRes = await getGuardTypeList({ page: 1, limit: 500, isPermission: true });

    if (guardTypeRes?.status === 2) {
        handleApiError(guardTypeRes);
    }

    return ((guardTypeRes?.data ?? []) as GuardFormPrerequisiteGuardType[]).filter(
        (item) => item.isActive == 1
    );
}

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

const GUARD_PASSWORD_FORMAT_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/;

const getGuardPasswordDisplayError = (value: string, t: (key: string) => string): string | undefined => {
    const password = (value ?? "").trim();
    if (!password) {
        return t("guard_module.password_required");
    }
    if (!GUARD_PASSWORD_FORMAT_REGEX.test(password)) {
        return t("change_password.password_format");
    }
    return undefined;
};

const AddGuard = ({ t }: { t: (key: string) => string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const todayInCompanyTz = useMemo(
        () => getTimezoneTodayLocalDate(companyTimezone),
        [companyTimezone]
    );
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const router = useRouter();
    // Holds backend API errors independently from Formik's validation state.
    // These persist through blur/change re-validation and are only cleared on next submit.
    const backendErrorsRef = useRef<Record<string, string>>({});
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
        GUARD_ATTENDANCE_SETTING_QUERY_OPTIONS
    );

    const defaultSelfieReminderInterval = useMemo(
        () => resolveDefaultSelfieReminderInterval(attendanceSetting),
        [attendanceSetting]
    );

    const { prerequisites, isLoading: isPrerequisitesLoading } = useGuardFormPrerequisites();
    const { data: employeeTypes, isLoading: isEmployeeTypesLoading } = useQuery(
        [ADD_GUARD_EMPLOYEE_TYPES_QUERY_KEY],
        fetchAddGuardEmployeeTypes,
        {
            refetchOnMount: "always",
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            staleTime: 0,
            cacheTime: 0,
        }
    );
    const guardTypeOptions = employeeTypes ?? [];
    const siteOptions = prerequisites?.sites ?? [];
    const leavePolicyOptions = prerequisites?.leavePolicies ?? [];
    const prerequisiteMissing = useMemo((): GuardFormPrerequisiteKey[] => {
        const missing: GuardFormPrerequisiteKey[] = [];

        if (guardTypeOptions.length === 0) {
            missing.push("employeeType");
        }
        if ((prerequisites?.sites ?? []).length === 0) {
            missing.push("site");
        }
        if ((prerequisites?.leavePolicies ?? []).length === 0) {
            missing.push("leavePolicy");
        }

        return missing;
    }, [guardTypeOptions, prerequisites?.sites, prerequisites?.leavePolicies]);
    const prerequisitesReady =
        !isEmployeeTypesLoading &&
        !isPrerequisitesLoading &&
        Boolean(prerequisites) &&
        prerequisiteMissing.length === 0;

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
    const [profileImageError, setProfileImageError] = useState("");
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
            leavePolicyId: "",
            isPresentSameAsPermanent: false,
            ...emptyGuardExtendedFormValues,
        },

        validateOnMount: false,
        validateOnBlur: true,
        validateOnChange: submitAttempted,
        validate: async (values) => {
            const schemaErrors = await createGuardFormValidator(addGuardSchema, t)(values);
            // Merge persisted backend errors; schema errors take priority for the same field
            return { ...backendErrorsRef.current, ...schemaErrors };
        },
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
                    isPresentSameAsPermanent: values.isPresentSameAsPermanent ?? false,
                    nationality: values.nationality.trim(),
                    passportNumber: values.passportNumber.trim(),
                    civilId: values.civilId?.trim() || null,
                    passportExpiryDate: values.passportExpiryDate ?? null,
                    siteId: values.siteId?.trim() || null,
                    leavePolicyId: values.leavePolicyId?.trim() || null,
                    height: values.height?.trim() || undefined,
                    weight: values.weight?.trim() || undefined,
                    notes: values.notes?.trim() || undefined,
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
        touched,
    } = formik;

    useEffect(() => {
        if (attendanceSetting?.selfieReminderInterval == null) {
            return;
        }
        const parsed = Number(attendanceSetting.selfieReminderInterval);
        if (!Number.isFinite(parsed)) {
            return;
        }
        setFieldValue("selfieReminderInterval", parsed);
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
                backendErrors: backendErrorsRef.current,
                setFieldTouched,
                validateField,
            });
        },
        [setFieldValue, setFieldError, setErrors, errors, setFieldTouched, validateField]
    );

    const onGuardFormSubmit = useMemo(() => {
        const baseHandler = createGuardFormSubmitHandler({
            validateForm,
            setErrors,
            setFieldTouched,
            setSubmitAttempted,
            handleSubmit,
            formRef,
        });
        return async (event?: React.FormEvent<HTMLFormElement>) => {
            // Clear persisted backend errors before each new submission attempt
            backendErrorsRef.current = {};
            await baseHandler(event);
        };
    }, [validateForm, setErrors, setFieldTouched, handleSubmit]);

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

    const getFieldErrorClass = useCallback(
        (fieldName: string) => getGuardFieldErrorClass(errors, fieldName, submitAttempted, touched as unknown as Record<string, boolean | undefined>),
        [errors, submitAttempted, touched]
    );

    const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setFieldValue("email", value, true);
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
        setFieldValue("isPresentSameAsPermanent", checked);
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
                    // Extract and store backend errors in the ref so they persist through re-validation
                    const duplicateFallbackMessage = t("guard_module.employee_id_already_exists");
                    if (isGuardNumberDuplicateApiError(data)) {
                        const msg = extractGuardNumberDuplicateMessage(data, duplicateFallbackMessage);
                        backendErrorsRef.current = { guardNumber: msg };
                    } else {
                        const payload = normalizeGuardApiErrorPayload(data);
                        if (payload && typeof payload === "object") {
                            const extracted: Record<string, string> = {};
                            Object.keys(payload as Record<string, unknown>).forEach((key) => {
                                const message = coerceGuardFieldErrorMessage((payload as Record<string, unknown>)[key]);
                                if (message) {
                                    const fieldKey = key.split(".").pop() ?? key;
                                    extracted[fieldKey] = message;
                                }
                            });
                            backendErrorsRef.current = extracted;
                        }
                    }
                    handleGuardFormApiError({
                        data,
                        t,
                        setFieldError,
                        setFieldTouched,
                        setSubmitAttempted,
                        setErrors,
                        errors,
                        formRef,
                        duplicateFallbackMessage,
                    });
                    // Cleanup orphaned profile image if backend validation fails
                    if (variables.profileImage) {
                        try {
                            await deleteImageS3Bucket({ fileKey: variables.profileImage });
                        } catch (e) {
                            console.error("Failed to delete orphaned profile image from S3:", e);
                        }
                    }
                } else {
                    toast.success(data.message || "Guard added successfully.");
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
                setFieldTouched("dateOfBirth", true, false);
                return;
            }
            setFieldValue("dateOfBirth", date, true);
        } else {
            setFieldValue("dateOfBirth", null, true);
        }
        setFieldTouched("dateOfBirth", true, false);
    };

    const handleJoinDateChange = (date: Date | undefined) => {
        if (date) {
            setFieldValue("joinDate", date, true);
        } else {
            setFieldValue("joinDate", null, true);
        }
        setFieldTouched("joinDate", true, false);
    };

    const handleProfileImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) {
            return;
        }
        const validationError = validateGuardProfileImageFile(file, t);
        if (validationError) {
            setProfileImageError(validationError);
            setProfileImageFile(null);
            setProfileImagePreview(null);
            e.target.value = "";
            return;
        }
        setProfileImageError("");
        setProfileImageFile(file);
        setProfileImagePreview(URL.createObjectURL(file));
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

    const guardJoinDateMax = useMemo(() => getGuardJoinDateMax(), []);
    const guardJoinDateValue = useMemo(
        () => toCompanyTimezoneLocalDate(values.joinDate, companyTimezone),
        [values.joinDate, companyTimezone]
    );
    const dobDateValue = useMemo(
        () => toCompanyTimezoneLocalDate(values.dateOfBirth, companyTimezone) ?? undefined,
        [values.dateOfBirth, companyTimezone]
    );
    const adultMaxBirthDate = useMemo(() => getAdultMaxBirthDate(), []);

    const today = new Date();

    if (isPrerequisitesLoading || isEmployeeTypesLoading) {
        return (
            <Card className="mb-6">
                <CardContent className="flex items-center justify-center py-16">
                    <Loader className="h-6 w-6 animate-spin" />
                </CardContent>
            </Card>
        );
    }

    if (!prerequisitesReady && prerequisites) {
        return <GuardFormPrerequisitesAlert t={t} missing={prerequisiteMissing} />;
    }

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
                            onBlur={(e) => handleGuardFormFieldInteraction(setFieldTouched, e)}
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
                                                    setProfileImageError("");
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
                            {profileImageError ? (
                                <p className="mt-2 text-red-500 text-sm text-center">{profileImageError}</p>
                            ) : null}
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

                                <div className={GUARD_PAIRED_ROW_CLASS}>
                                    <div data-guard-field="guardNumber">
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
                                                handleGuardFieldValueChange({
                                                    field: "guardNumber",
                                                    value: e.target.value,
                                                    setFieldValue,
                                                    setFieldError,
                                                    setErrors,
                                                    errors,
                                                    backendErrors: backendErrorsRef.current,
                                                    setFieldTouched,
                                                    validateField,
                                                });
                                            }}
                                        />
                                        <ErrorMessage
                                            name="guardNumber"
                                            component="span"
                                            className="pt-1 text-red-500 text-sm"
                                        />
                                    </div>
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
                                        {((submitAttempted || touched.password) && errors.password) && (
                                            <span className="pt-1 text-red-500 text-sm">
                                                {getGuardPasswordDisplayError(values.password, t)}
                                            </span>
                                        )}
                                    </div>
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
                                            onChange: (value: string) => {
                                                const isBackendError =
                                                    backendErrorsRef.current &&
                                                    "mobile" in backendErrorsRef.current;
                                                setFieldValue(
                                                    "mobile",
                                                    value,
                                                    submitAttempted && !isBackendError
                                                );
                                                if (isBackendError && backendErrorsRef.current) {
                                                    setFieldError(
                                                        "mobile",
                                                        backendErrorsRef.current.mobile
                                                    );
                                                } else {
                                                    clearGuardFieldErrorState({
                                                        field: "mobile",
                                                        setFieldError,
                                                        setErrors,
                                                        errors,
                                                    });
                                                }
                                            },
                                            onBlur: () => setFieldTouched("mobile", true),
                                        }}
                                    />
                                    {(submitAttempted || touched.mobile) && errors.mobile && (
                                        <span className="pt-1 text-red-600 text-sm">{errors.mobile}</span>
                                    )}
                                </div>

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
                                                backendErrors: backendErrorsRef.current,
                                                setFieldTouched,
                                                validateField,
                                            });
                                        }}
                                    >
                                        <SelectTrigger className="input-class text-muted">
                                            <SelectValue placeholder={t("guard_module.select_guard_type")} />
                                        </SelectTrigger>
                                        <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_guard_type") || "Search employee type..."}>
                                            <SelectGroup>
                                                {guardTypeOptions.length > 0 ? (
                                                    guardTypeOptions.map((pkg) => (
                                                        <SelectItem key={pkg._id} value={pkg._id}>
                                                            {pkg.title}
                                                        </SelectItem>
                                                    ))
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
                                                backendErrors: backendErrorsRef.current,
                                                setFieldTouched,
                                                validateField,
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
                                        date={dobDateValue}
                                        onDateChange={handleFromDateChange}
                                        placeholder={t("date_time_picker.placeholder")}
                                        maxDate={adultMaxBirthDate}
                                        today={todayInCompanyTz}
                                    />
                                    <ErrorMessage name="dateOfBirth" component="div" className="text-red-500 text-sm mt-1" />
                                </div>

                                {/* Height */}
                                <div data-guard-field="height">
                                    <label htmlFor="height" className="block text-md mb-1.5">
                                        {t("guard_module.height")}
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

                                <div className={GUARD_JOIN_WEEKOFF_ROW_CLASS}>
                                    <GuardJoinWeekoffRow
                                        t={t}
                                        layoutClassName=""
                                        weekOffDays={values.weekOffDays}
                                        onWeekOffDaysChange={(next) => setFieldValue("weekOffDays", next)}
                                    />
                                    <GuardLeavePolicyField
                                        t={t}
                                        value={values.leavePolicyId ?? ""}
                                        options={leavePolicyOptions}
                                        errorClassName={getFieldErrorClass("leavePolicyId")}
                                        onValueChange={(value) => {
                                            handleGuardFieldValueChange({
                                                field: "leavePolicyId",
                                                value,
                                                setFieldValue,
                                                setFieldError,
                                                setErrors,
                                                errors,
                                                backendErrors: backendErrorsRef.current,
                                                setFieldTouched,
                                                validateField,
                                            });
                                        }}
                                    />
                                </div>

                                <div className={GUARD_PAIRED_ROW_CLASS}>
                                    <GuardJoinDateField
                                        t={t}
                                        date={guardJoinDateValue}
                                        onDateChange={handleJoinDateChange}
                                        placeholder={t("date_time_picker.placeholder")}
                                        minDate={GUARD_JOIN_DATE_MIN}
                                        maxDate={guardJoinDateMax}
                                        today={todayInCompanyTz}
                                    />
                                    {showSiteSelect && (
                                        <div className="w-full space-y-0" data-guard-field="siteId">
                                            <label htmlFor="siteId" className={GUARD_PAIRED_FIELD_LABEL_CLASS}>
                                                {t("guard_module.select_site")}
                                                <span className="text-red-600">*</span>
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
                                                        backendErrors: backendErrorsRef.current,
                                                        setFieldTouched,
                                                        validateField,
                                                    });
                                                }}
                                                disabled={false}
                                            >
                                                <SelectTrigger
                                                    className={cn(
                                                        "input-class h-10 text-md w-full",
                                                        getFieldErrorClass("siteId")
                                                    )}
                                                >
                                                    <SelectValue
                                                        placeholder={t("guard_module.select_site")}
                                                    />
                                                </SelectTrigger>
                                                <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_site") || "Search site..."}>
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

                                <div className={GUARD_PAIRED_ROW_CLASS}>
                                    <GuardNationalityField
                                        t={t}
                                        value={values.nationality}
                                        onChange={handleNationalityChange}
                                    />
                                    <GuardSelfieReminderField
                                        t={t}
                                        value={values.selfieReminderInterval ?? ""}
                                        defaultInterval={defaultSelfieReminderInterval}
                                        setFieldValue={setFieldValue}
                                        setFieldTouched={setFieldTouched}
                                        getFieldProps={getFieldProps as unknown as (name: string) => Record<string, unknown>}
                                        fieldErrorClassName={getFieldErrorClass("selfieReminderInterval")}
                                    />
                                </div>

                                <GuardExtendedFormFields
                                    t={t}
                                    values={extendedFormValues}
                                    setFieldValue={setFieldValue}
                                    setFieldTouched={setFieldTouched}
                                    setFieldError={setFieldError}
                                    setErrors={setErrors}
                                    errors={errors}
                                    getFieldProps={getGuardTextFieldProps}
                                    today={todayInCompanyTz}
                                    getFieldErrorClass={getFieldErrorClass}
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
                                    getFieldErrorClass={getFieldErrorClass}
                                />

                                {/* Notes */}
                                <div data-guard-field="notes">
                                    <label htmlFor="notes" className="block text-sm mb-1.5">
                                        {t("guard_module.notes")}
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
