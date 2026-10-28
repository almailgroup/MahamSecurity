"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useState, useMemo, useEffect, useCallback } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X, ArrowLeft, Camera } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
    countriesList,
    stateList,
    citiesList,
    getGuardByIdApi,
    editGuardApi,
    UpdateGuardPayload,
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
import { Switch } from "@/components/ui/switch";
import Image from "next/image";
import PhoneInput from "@/components/ui/phone-input";
import { InputIcon } from "@/components/ui/input-icon";
import { updateGuardValidationSchema } from "@/validation/validations";
import { handleApiError } from "@/lib/validation";
import {
    createGuardFormValidator,
    normalizeGuardPairFieldErrors,
    normalizeGuardMobileValue,
    resolveGuardMobileForUpdate,
} from "@/lib/guardExpiryValidation";
// import {
//     buildWeekoffPayload,
//     flattenWeekoffFromApi,
//     toYearWiseWeekoffPlans,
//     type WeekoffDatesApiInput,
// } from "@/lib/weekoffDates";
import { sanitizeWeekOffDays } from "@/lib/weekOffDays";
import { GuardExtendedFormFields } from "@/components/common/guard/GuardExtendedFormFields";
import { GuardNationalityField } from "@/components/common/guard/GuardNationalityField";
import { GuardJoinWeekoffRow } from "@/components/common/guard/GuardJoinWeekoffRow";
import { GuardLeavePolicyField } from "@/components/common/guard/GuardLeavePolicyField";
import GuardLeavePolicyChangeModal from "@/modals/GuardLeavePolicyChangeModal";
import {
    canChangeGuardLeavePolicy,
    previewGuardLeavePolicyChange,
    type PolicyChangePreview,
} from "@/actions/guardLeavePolicyAction";
import { useGuardFormPrerequisites } from "@/components/common/guard/useGuardFormPrerequisites";
import { GuardJoinDateField } from "@/components/common/guard/GuardJoinDateField";
import {
    GUARD_PAIRED_FIELD_HINT_CLASS,
    GUARD_PAIRED_FIELD_LABEL_CLASS,
    GUARD_PAIRED_ROW_CLASS,
    GUARD_JOIN_WEEKOFF_ROW_CLASS,
} from "@/components/common/guard/guardFormFieldLayout";
import { GuardAddressLocationFields } from "@/components/common/guard/GuardAddressLocationFields";
import { validateGuardProfileImageFile } from "@/components/common/guard/guardProfileImageValidation";
import {
    buildGuardExtendedApiFields,
    buildGuardPresentAddressPayload,
    omitPresentAddressFormFields,
    parseGuardDate,
    presentAddressLine,
    GUARD_ATTENDANCE_SETTING_QUERY_OPTIONS,
    resolveAttendanceSettingRecord,
} from "@/lib/guardFormPayload";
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
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { deleteImageS3Bucket, generateS3Thumbnail } from "@/aws/fileUpload";
import {
    buildS3ThumbnailKey,
    mapUploadedDocumentsWithThumbnails,
    s3PublicUrl,
} from "@/helpers/s3ThumbnailHelper";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;
import React, { useRef } from "react";
import Loading from "../loader";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import FileUploader from "@/components/ui/FileUploader";
import IconPdf from "@/components/icons/IconPdf";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import {
    getTimezoneTodayLocalDate,
    toCompanyTimezoneLocalDate,
} from "@/helpers/timezoneHelper";
import { cn } from "@/lib/utils";
import { getAttandanceSettingV2 } from "@/actions/profileAction";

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

const EditGuard = ({ t }: { t: (key: string) => string }) => {
    const { navigateTo } = useAppNavigation();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;

    const toCompanyTimezoneDate = (value: Date | string | null | undefined): Date | undefined =>
        toCompanyTimezoneLocalDate(value, companyTimezone) ?? undefined;

    const todayInCompanyTz = useMemo(
        () => getTimezoneTodayLocalDate(companyTimezone),
        [companyTimezone]
    );
    const queryClient = useQueryClient();
    const [btnLoading, setBtnLoading] = useState(false);
    const [policyChangeOpen, setPolicyChangeOpen] = useState(false);
    const [policyChangePreview, setPolicyChangePreview] = useState<PolicyChangePreview | null>(null);
    const appliedLeavePolicyIdRef = useRef<string | null>(null);
    const router = useRouter();
    const [countryId, setCountryId] = useState<any>();
    const [stateId, setStateId] = useState<any>();
    const [presentCountryId, setPresentCountryId] = useState<any>();
    const [presentStateId, setPresentStateId] = useState<any>();
    const [sameAsCurrent, setSameAsCurrent] = useState(false);
    const presentAddressSnapshot = useRef<Record<string, string> | null>(null);
    const [locationFiledDisable, setLocationFiledDisable] = useState<boolean>(true);
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const guardId: any = searchParams.get("id");
    const updateGuardSchema = updateGuardValidationSchema(t);
    const [isDataLoaded, setIsDataLoaded] = useState(false);
    const userType = Number(adminData?.userType);
    const showSiteSelect = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType);
    // Holds backend API errors independently from Formik's validation state.
    // These persist through blur/change re-validation and are only cleared on next submit.
    const backendErrorsRef = useRef<Record<string, string>>({});

    const { data: attendanceSetting } = useQuery(
        useMemo(() => ["getAttendanceSettingV2ForEditGuard"], []),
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

    const { prerequisites } = useGuardFormPrerequisites();
    const guardTypeOptions = prerequisites?.guardTypes ?? [];
    const siteOptions = prerequisites?.sites ?? [];
    const leavePolicyOptions = prerequisites?.leavePolicies ?? [];

    const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
    const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
    const [profileImageError, setProfileImageError] = useState("");
    const [isProfileImageRemoved, setIsProfileImageRemoved] = useState<boolean>(false);

    // Defer S3 deletions until successful save
    const pendingDeletionsRef = useRef<string[]>([]);
    // Track newly uploaded images to clean them up if backend fails
    const newlyUploadedProfileImageRef = useRef<string | null>(null);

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
        setIsProfileImageRemoved(false);
    };

    // country list
    const listCountriesQueryKey: [string] = useMemo(() => ["list-countries"], []);
    const { data: countriesData, isFetching: countryFetching } = useQuery(
        listCountriesQueryKey,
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
    const listStatesQueryKey: [string, any] = useMemo(() => ["list-states", countryId], [countryId]);
    const { data: statesData, isFetching: stateFetching } = useQuery(
        listStatesQueryKey,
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
    const listCityQueryKey: [string, any] = useMemo(() => ["list-cities", stateId], [stateId]);
    const { data: citiesData, isFetching: cityFetching } = useQuery(
        listCityQueryKey,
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

    const { data: guardData, isLoading: isGuardDetailLoading } = useQuery(
        useMemo(() => ["get-guard-details", guardId], [guardId]),
        async () => {
            const isPermission = true;
            const response = await getGuardByIdApi(guardId, isPermission);
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled: !!guardId,
            refetchOnMount: "always",
            refetchOnWindowFocus: false,
            staleTime: 0,
            cacheTime: 0,
        }
    );

    const [submitAttempted, setSubmitAttempted] = useState(false);

    useEffect(() => {
        if (!guardId) return;
        setIsDataLoaded(false);
        setSubmitAttempted(false);
    }, [guardId]);

    const formik = useFormik<
        Omit<UpdateGuardPayload, "experience" | "civilId" | "civilIdExpiryDate" | "passportExpiryDate" | "drivingLicenceExpiryDate"> &
        {
            experience: number | string;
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
            presentAddressStreet?: string;
            presentAddressZipCode?: string;
        }
    >({
        enableReinitialize: true,
        initialValues: {
            guardId: guardData?._id ?? "",
            name: guardData?.name ?? "",
            email: guardData?.email ?? "",
            mobile: guardData?.mobile ?? "",
            guardNumber: guardData?.guard?.guardNumber ?? "",
            gender: guardData?.guard?.gender ?? "",
            dateOfBirth: guardData?.guard?.dateOfBirth
                ? toCompanyTimezoneLocalDate(guardData.guard.dateOfBirth, companyTimezone)
                : null,
            height: guardData?.guard?.height ?? "",
            weight: guardData?.guard?.weight ?? "",
            guardType: guardData?.guardType?._id ?? "",
            joinDate: guardData?.guard?.joinDate
                ? toCompanyTimezoneLocalDate(guardData.guard.joinDate, companyTimezone)
                : null,
            city: guardData?.address?.city ?? "",
            state: guardData?.address?.state ?? "",
            country: guardData?.address?.country ?? "",
            address: guardData?.address?.fullAddress ?? "",
            notes: guardData?.guard?.notes ?? "",
            guardDocument: guardData?.guardDocuments ?? [],
            removeDocument: guardData?.removeDocument || [],
            location: guardData?.location ?? { type: "Point", coordinates: [0, 0] },
            countryId: guardData?.countryId ?? "",
            stateId: guardData?.stateId ?? "",
            cityId: guardData?.cityId ?? "",
            weekOffDays: sanitizeWeekOffDays(
                (guardData?.guard as { weekOffDays?: number[] } | undefined)?.weekOffDays ?? []
            ),
            // weekoffDateKeys: flattenWeekoffFromApi(
            //     (guardData as { weekoffDates?: WeekoffDatesApiInput } | undefined)?.weekoffDates,
            //     companyTimezone
            // ),
            nationality: guardData?.nationality ?? guardData?.guard?.nationality ?? "",
            civilId: guardData?.guard?.civilId ?? "",
            civilIdExpiryDate: parseGuardDate(guardData?.guard?.civilIdExpiryDate),
            passportNumber: guardData?.guard?.passportNumber ?? "",
            passportExpiryDate: parseGuardDate(guardData?.guard?.passportExpiryDate),
            drivingLicence: guardData?.guard?.drivingLicence ?? "",
            drivingLicenceExpiryDate: parseGuardDate(guardData?.guard?.drivingLicenceExpiryDate),
            presentAddressFull: presentAddressLine(guardData?.guard?.presentAddress),
            presentAddressCountryId: guardData?.presentAddressCountryId ?? "",
            presentAddressStateId: guardData?.presentAddressStateId ?? "",
            presentAddressCityId: guardData?.presentAddressCityId ?? "",
            presentAddressCountry: guardData?.guard?.presentAddress?.country ?? "",
            presentAddressState: guardData?.guard?.presentAddress?.state ?? "",
            presentAddressCity: guardData?.guard?.presentAddress?.city ?? "",
            presentAddressStreet: guardData?.guard?.presentAddress?.street ?? "",
            presentAddressZipCode: guardData?.guard?.presentAddress?.zipCode ?? "",
            isPresentSameAsPermanent: guardData?.guard?.isPresentSameAsPermanent ?? false,
            qualification: guardData?.guard?.qualification?.trim() ?? "",
            experience:
                guardData?.guard?.experience === 0 || guardData?.guard?.experience
                    ? guardData.guard.experience
                    : "",
            siteManagementId: guardData?.guard?.siteManagementId ?? "",
            leavePolicyId:
                guardData?.guard?.leavePolicyId ??
                guardData?.leavePolicyDetails?._id ??
                "",
            assetReturnEnabled: Boolean(
                (guardData?.guard as { assetReturnEnabled?: boolean } | undefined)?.assetReturnEnabled
            ),
        },
        validateOnMount: false,
        validateOnBlur: true,
        validateOnChange: submitAttempted,
        validate: async (values) => {
            const schemaErrors = await createGuardFormValidator(updateGuardSchema, t)(values);
            // Merge persisted backend errors; schema errors take priority for the same field
            return normalizeGuardPairFieldErrors(
                { ...backendErrorsRef.current, ...schemaErrors },
                t
            );
        },
        onSubmit: async (values) => {
            try {
                setBtnLoading(true);

                let uploadedFileObjects: any = [];

                const newFiles = values.guardDocument.filter((item: any) => item.file && item.file instanceof File);

                const filesToUpload = newFiles.map((item: any) => item.file);

                if (filesToUpload.length > 0) {
                    try {
                        const uploadedFiles = await uploadS3File(filesToUpload, "document");
                        const uploadedFileData = await mapUploadedDocumentsWithThumbnails(
                            filesToUpload,
                            uploadedFiles
                        );
                        uploadedFileObjects = [...uploadedFileObjects, ...uploadedFileData];
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || t("common.failed_to_upload"));
                        setBtnLoading(false);
                        return;
                    }
                }

                const { weekOffDays, ...restValues } = omitPresentAddressFormFields(values as unknown as Record<string, unknown>) as { weekOffDays: number[] } & Record<string, unknown>;

                const countryName = getCountryName(values.countryId);
                const stateName = getStateName(values.stateId);
                const cityName = getCityName(values.cityId);

                let uploadedProfileImageUrl = guardData?.profileImage || null;
                // Clear any previous pending deletions before calculating new ones
                pendingDeletionsRef.current = [];

                if (isProfileImageRemoved) {
                    uploadedProfileImageUrl = null;
                    if (guardData?.profileImage) {
                        pendingDeletionsRef.current.push(guardData.profileImage);
                        const oldThumb = buildS3ThumbnailKey(guardData.profileImage);
                        if (oldThumb) pendingDeletionsRef.current.push(oldThumb);
                    }
                } else if (profileImageFile) {
                    try {
                        uploadedProfileImageUrl = (await uploadS3File(profileImageFile, "profile")) as string;
                        newlyUploadedProfileImageRef.current = uploadedProfileImageUrl;
                        const thumb = await generateS3Thumbnail(uploadedProfileImageUrl);
                        if (!thumb.success) {
                            console.warn("Employee profile thumbnail failed:", thumb.error);
                        }
                        // Automatically queue old profile image for deletion if it exists
                        if (guardData?.profileImage && guardData.profileImage !== uploadedProfileImageUrl) {
                            pendingDeletionsRef.current.push(guardData.profileImage);
                            const oldThumb = buildS3ThumbnailKey(guardData.profileImage);
                            if (oldThumb) pendingDeletionsRef.current.push(oldThumb);
                        }
                    } catch (uploadError: any) {
                        toast.error(uploadError.message || t("common.failed_to_upload"));
                        setBtnLoading(false);
                        return;
                    }
                }

                const appliedPolicyId = appliedLeavePolicyIdRef.current;
                if (
                    values.leavePolicyId &&
                    appliedPolicyId &&
                    String(values.leavePolicyId) !== String(appliedPolicyId)
                ) {
                    toast.error(t("guard_module.leave_policy_change_pending"));
                    setBtnLoading(false);
                    return;
                }

                const payload: UpdateGuardPayload = {
                    ...(restValues as unknown as UpdateGuardPayload),
                    guardId: values.guardId || guardId || guardData?._id || "",
                    email: values.email?.trim() || "",
                    mobile: resolveGuardMobileForUpdate(values.mobile),
                    ...buildGuardExtendedApiFields(
                        values as unknown as Parameters<typeof buildGuardExtendedApiFields>[0]
                    ),
                    presentAddress: buildGuardPresentAddressPayload(values) ?? undefined,
                    presentAddressCountryId: values.presentAddressCountryId || null,
                    presentAddressStateId: values.presentAddressStateId || null,
                    presentAddressCityId: values.presentAddressCityId || null,
                    isPresentSameAsPermanent: values.isPresentSameAsPermanent ?? false,
                    nationality: values.nationality?.trim() || undefined,
                    // Allow clearing identity fields on update by sending null explicitly.
                    passportNumber: values.passportNumber?.trim() ? values.passportNumber.trim() : null,
                    passportExpiryDate: values.passportNumber?.trim()
                        ? values.passportExpiryDate ?? null
                        : null,
                    civilId: values.civilId?.trim() ? values.civilId.trim() : null,
                    civilIdExpiryDate: values.civilId?.trim()
                        ? values.civilIdExpiryDate ?? null
                        : null,
                    drivingLicence: values.drivingLicence?.trim() ? values.drivingLicence.trim() : null,
                    drivingLicenceExpiryDate: values.drivingLicence?.trim()
                        ? values.drivingLicenceExpiryDate ?? null
                        : null,
                    siteManagementId: values.siteManagementId?.trim() || null,
                    leavePolicyId: (appliedPolicyId ?? values.leavePolicyId)?.toString().trim() || null,
                    assetReturnEnabled: Boolean(values.assetReturnEnabled),
                    height: values.height?.trim() || undefined,
                    weight: values.weight?.trim() || undefined,
                    guardNumber:
                        typeof values.guardNumber === "string" && values.guardNumber.trim().length > 0
                            ? values.guardNumber.trim()
                            : undefined,
                    joinDate:
                        values.joinDate instanceof Date
                            ? formatDateAsYmd(values.joinDate)
                            : values.joinDate || null,
                    country: countryName,
                    state: stateName,
                    city: cityName,
                    guardDocument: [...uploadedFileObjects],
                    weekOffDays: sanitizeWeekOffDays(weekOffDays as number[]),
                    // weekoffDates: buildWeekoffPayload(
                    //     weekoffDateKeys as string[],
                    //     toYearWiseWeekoffPlans(
                    //         (guardData as { weekoffDates?: WeekoffDatesApiInput } | undefined)?.weekoffDates
                    //     ),
                    //     companyTimezone
                    // ),
                    profileImage: uploadedProfileImageUrl,
                    notes: typeof values.notes === "string" && values.notes.trim() ? values.notes.trim() : null,
                };

                if (values.removeDocument && values.removeDocument.length > 0) {
                    const docsToRemove = guardData?.guardDocuments?.filter((doc: any) =>
                        values.removeDocument?.includes(doc._id)
                    );
                    if (docsToRemove && docsToRemove.length > 0) {
                        docsToRemove.forEach((doc: any) => {
                            if (doc.fileUrl) {
                                pendingDeletionsRef.current.push(doc.fileUrl);
                            }
                            if (doc.thumbnail) {
                                pendingDeletionsRef.current.push(doc.thumbnail);
                            } else if (doc.fileUrl) {
                                const derivedThumb = buildS3ThumbnailKey(doc.fileUrl);
                                if (derivedThumb) pendingDeletionsRef.current.push(derivedThumb);
                            }
                        });
                    }
                }

                await editGuard(payload);
            } catch (error) {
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

    const handleFromDateChange = (date: Date | undefined) => {
        const maxBirthDate = getAdultMaxBirthDate();
        if (date) {
            if (date > maxBirthDate) {
                setFieldValue("dateOfBirth", null);
                setFieldTouched("dateOfBirth", true, false);
                setFieldError("dateOfBirth", t("guard_module.dateOfBirth_must_be_18"));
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

    const formRef = useRef<HTMLFormElement>(null);

    const onGuardFormSubmit = useMemo(() => {
        const baseHandler = createGuardFormSubmitHandler({
            validateForm,
            setErrors,
            setFieldError,
            setFieldTouched,
            setSubmitAttempted,
            handleSubmit,
            formRef,
            t,
        });
        return async (event?: React.FormEvent<HTMLFormElement>) => {
            // Clear persisted backend errors before each new submission attempt
            backendErrorsRef.current = {};
            await baseHandler(event);
        };
    }, [validateForm, setErrors, setFieldError, setFieldTouched, handleSubmit, t]);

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

    const adultMaxBirthDate = useMemo(() => getAdultMaxBirthDate(), []);
    const dobDateValue = useMemo(
        () => toCompanyTimezoneDate(values.dateOfBirth) || undefined,
        [values.dateOfBirth, companyTimezone]
    );
    const guardJoinDateMax = useMemo(() => getGuardJoinDateMax(), []);
    const guardJoinDateValue = useMemo(
        () => toCompanyTimezoneDate(values.joinDate) ?? null,
        [values.joinDate, companyTimezone]
    );
    const extendedFormValues = useMemo(
        () => ({
            civilId: values.civilId || "",
            civilIdExpiryDate:
                toCompanyTimezoneDate(values.civilIdExpiryDate) ?? values.civilIdExpiryDate ?? null,
            passportNumber: values.passportNumber || "",
            passportExpiryDate:
                toCompanyTimezoneDate(values.passportExpiryDate) ?? values.passportExpiryDate ?? null,
            drivingLicence: values.drivingLicence || "",
            drivingLicenceExpiryDate:
                toCompanyTimezoneDate(values.drivingLicenceExpiryDate) ??
                values.drivingLicenceExpiryDate ??
                null,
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
            companyTimezone,
        ]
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

    const { mutateAsync: editGuard } = useMutation(
        async (data: UpdateGuardPayload) => {
            console.log("check data for edit:", data);
            return await editGuardApi(data);
        },
        {
            onSuccess: async (data: any) => {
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
                            backendErrorsRef.current = normalizeGuardPairFieldErrors(extracted, t);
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
                    if (newlyUploadedProfileImageRef.current) {
                        try {
                            await deleteImageS3Bucket({ fileKey: newlyUploadedProfileImageRef.current });
                        } catch (e) {
                            console.error("Failed to delete orphaned profile image from S3:", e);
                        }
                        newlyUploadedProfileImageRef.current = null;
                    }
                } else {
                    // Execute queued S3 deletions if the API call succeeds
                    if (pendingDeletionsRef.current.length > 0) {
                        await Promise.all(
                            pendingDeletionsRef.current.map(async (fileKey) => {
                                try {
                                    await deleteImageS3Bucket({ fileKey });
                                } catch (e) {
                                    console.error("Failed to delete from S3:", e);
                                }
                            })
                        );
                        pendingDeletionsRef.current = [];
                    }

                    toast.success(data.message || "Employee updated successfully.");
                    router.push(`list`);
                    queryClient.invalidateQueries(["GuardList"]);
                    queryClient.invalidateQueries(["get-guard-details", guardId]);
                    newlyUploadedProfileImageRef.current = null;
                }
                setBtnLoading(false);
            },
            onError: async (error) => {
                setBtnLoading(false);
                if (newlyUploadedProfileImageRef.current) {
                    try {
                        await deleteImageS3Bucket({ fileKey: newlyUploadedProfileImageRef.current });
                    } catch (e) {
                        console.error("Failed to delete orphaned profile image from S3:", e);
                    }
                    newlyUploadedProfileImageRef.current = null;
                }
            },
        }
    );

    useEffect(() => {
        if (!values.guardType) {
            if (guardData?.guardType?._id) {
                setFieldValue("guardType", guardData.guardType._id);
            }
        }
    }, [guardData?.guardType?._id, values.guardType, setFieldValue]);

    useEffect(() => {
        if (!values.leavePolicyId) {
            const existingLeavePolicyId =
                guardData?.guard?.leavePolicyId ?? guardData?.leavePolicyDetails?._id;
            if (existingLeavePolicyId) {
                setFieldValue("leavePolicyId", String(existingLeavePolicyId));
            }
        }
    }, [
        guardData?.guard?.leavePolicyId,
        guardData?.leavePolicyDetails?._id,
        values.leavePolicyId,
        setFieldValue,
    ]);

    useEffect(() => {
        if (guardData?.guardDocuments && guardData.guardDocuments.length > 0) {
            const formattedImages = guardData.guardDocuments.map((doc: any) => {
                const originalPath = `${BASE_URL}/${doc.fileUrl}`;
                const thumbPath =
                    (doc.thumbnail ? `${BASE_URL}/${doc.thumbnail}` : null) ||
                    s3PublicUrl(buildS3ThumbnailKey(doc.fileUrl)) ||
                    originalPath;
                return {
                    path: thumbPath,
                    originalPath,
                    name: doc.name,
                    thumbnail: doc.thumbnail || null,
                    _id: doc._id,
                };
            });

            formik.setFieldValue("guardDocument", formattedImages);
        }
    }, [guardData]);

    // Helper functions to get names by ID
    const getCountryName = (countryId: string) => {
        const country = countriesData?.find((c: any) => c._id === countryId);
        return country?.name || "";
    };

    const getStateName = (stateId: string) => {
        const state = statesData?.find((s: any) => s._id === stateId);
        return state?.name || "";
    };

    const getCityName = (cityId: string) => {
        const city = citiesData?.find((c: any) => c._id === cityId);
        return city?.name || "";
    };

    const getCountryIdByName = (name?: string) => {
        return countriesData?.find((country: any) => country.name === name)?._id || "";
    };

    const getPresentStateIdByName = (name?: string) => {
        return presentStatesData?.find((state: any) => state.name === name)?._id || "";
    };

    const getPresentCityName = (cityId: string) => {
        const city = presentCitiesData?.find((c: any) => c._id === cityId);
        return city?.name || "";
    };

    const getPresentStateName = (stateId: string) => {
        const state = presentStatesData?.find((s: any) => s._id === stateId);
        return state?.name || "";
    };

    // FIX 7: Enhanced useEffect to clear invalid selections
    useEffect(() => {
        if (statesData && formik.values.stateId) {
            const stateExists = statesData.find((state: any) => state._id === formik.values.stateId);
            if (!stateExists) {
                formik.setFieldValue("stateId", "");
                formik.setFieldValue("state", "");
                formik.setFieldValue("cityId", "");
                formik.setFieldValue("city", "");
                formik.setFieldError("stateId", "");
                formik.setFieldError("cityId", "");
                setStateId("");
            }
        }
    }, [statesData, formik.values.stateId]);

    useEffect(() => {
        if (sameAsCurrent) {
            return;
        }

        if (citiesData && formik.values.cityId) {
            const cityExists = citiesData.find((city: any) => city._id === formik.values.cityId);
            if (!cityExists) {
                formik.setFieldValue("cityId", "");
                formik.setFieldValue("city", "");
                formik.setFieldError("cityId", "");
            }
        }
    }, [citiesData, formik.values.cityId, sameAsCurrent, values.presentAddressCityId]);

    useEffect(() => {
        if (!guardData) return;

        const site = guardData;
        const guard = site.guard;
        const address = site.address || {};

        setFieldValue("guardId", site._id ?? "");
        setFieldValue("name", site.name || "");
        setFieldValue("email", site.email || "");
        setFieldValue("mobile", site.mobile || "");
        setFieldValue("guardNumber", guard?.guardNumber ?? "");
        setFieldValue("gender", guard?.gender ?? "");
        setFieldValue(
            "dateOfBirth",
            guard?.dateOfBirth ? toCompanyTimezoneLocalDate(guard.dateOfBirth, companyTimezone) : null
        );
        setFieldValue("height", guard?.height ?? "");
        setFieldValue("weight", guard?.weight ?? "");
        setFieldValue("guardType", site.guardType?._id ?? "");
        setFieldValue(
            "joinDate",
            guard?.joinDate ? toCompanyTimezoneLocalDate(guard.joinDate, companyTimezone) : null
        );
        setFieldValue("address", address.fullAddress || "");
        setFieldValue("city", address.city || "");
        setFieldValue("state", address.state || "");
        setFieldValue("country", address.country || "");
        setFieldValue("notes", guard?.notes ?? "");
        setFieldValue("removeDocument", site.removeDocument || []);
        setFieldValue("location", site.location ?? { type: "Point", coordinates: [0, 0] });
        setFieldValue(
            "weekOffDays",
            sanitizeWeekOffDays((guard as { weekOffDays?: number[] } | undefined)?.weekOffDays ?? [])
        );
        setFieldValue(
            "assetReturnEnabled",
            Boolean((guard as { assetReturnEnabled?: boolean } | undefined)?.assetReturnEnabled)
        );
        setFieldValue(
            "nationality",
            guard?.nationality ?? (site as { nationality?: string }).nationality ?? ""
        );
        setFieldValue("civilId", guard?.civilId ?? "");
        setFieldValue("passportNumber", guard?.passportNumber ?? "");
        setFieldValue("drivingLicence", guard?.drivingLicence ?? "");
        setFieldValue("qualification", guard?.qualification?.trim() ?? "");
        setFieldValue(
            "experience",
            guard?.experience === 0 || guard?.experience ? String(guard.experience) : ""
        );
        setFieldValue("presentAddressFull", presentAddressLine(guard?.presentAddress));
        setFieldValue("presentAddressCountry", guard?.presentAddress?.country ?? "");
        setFieldValue("presentAddressState", guard?.presentAddress?.state ?? "");
        setFieldValue("presentAddressCity", guard?.presentAddress?.city ?? "");
        setFieldValue("presentAddressStreet", guard?.presentAddress?.street ?? "");
        setFieldValue("presentAddressZipCode", guard?.presentAddress?.zipCode ?? "");
        setFieldValue("siteManagementId", guard?.siteManagementId ?? "");
        setFieldValue("civilIdExpiryDate", parseGuardDate(guard?.civilIdExpiryDate));
        setFieldValue("passportExpiryDate", parseGuardDate(guard?.passportExpiryDate));
        setFieldValue("drivingLicenceExpiryDate", parseGuardDate(guard?.drivingLicenceExpiryDate));

        if (site.countryId) {
            setFieldValue("countryId", site.countryId);
            setCountryId(site.countryId);
        }
        if (site.stateId) {
            setFieldValue("stateId", site.stateId);
            setStateId(site.stateId);
        }
        if (site.cityId) {
            setFieldValue("cityId", site.cityId);
        }

        if (site.presentAddressCountryId) {
            setFieldValue("presentAddressCountryId", site.presentAddressCountryId);
            setPresentCountryId(site.presentAddressCountryId);
        }
        if (site.presentAddressStateId) {
            setFieldValue("presentAddressStateId", site.presentAddressStateId);
            setPresentStateId(site.presentAddressStateId);
        }
        if (site.presentAddressCityId) {
            setFieldValue("presentAddressCityId", site.presentAddressCityId);
        }

        if (address.fullAddress) {
            setLocationFiledDisable(false);
        }

        if (site.profileImage && BASE_URL) {
            const thumbKey = buildS3ThumbnailKey(site.profileImage);
            setProfileImagePreview(s3PublicUrl(thumbKey) || `${BASE_URL}/${site.profileImage}`);
        } else {
            setProfileImagePreview(null);
        }

        setErrors({});
        setSubmitAttempted(false);
        clearGuardFieldError(setFieldError, "nationality");
        clearGuardFieldError(setFieldError, "siteManagementId");
        setFieldTouched("nationality", false, false);
        setFieldTouched("siteManagementId", false, false);
        setFieldTouched("mobile", false, false);

        setSameAsCurrent(guardData?.guard?.isPresentSameAsPermanent ?? false);
        appliedLeavePolicyIdRef.current =
            guardData?.guard?.leavePolicyId ?? guardData?.leavePolicyDetails?._id ?? null;

        setIsDataLoaded(true);
    }, [guardData, guardId, setFieldValue, setFieldError, setFieldTouched, setErrors]);

    useEffect(() => {
        if (!values.email || values.email.length <= 100) return;
        setFieldTouched("email", true, false);
        void validateField("email");
    }, [values.email, setFieldTouched, validateField]);

    useEffect(() => {
        if (!values.dateOfBirth) return;
        const maxBirthDate = getAdultMaxBirthDate();
        const dob = values.dateOfBirth instanceof Date ? values.dateOfBirth : new Date(values.dateOfBirth);
        if (!Number.isNaN(dob.getTime()) && dob > maxBirthDate) {
            setFieldTouched("dateOfBirth", true, false);
            setFieldError("dateOfBirth", t("guard_module.dateOfBirth_must_be_18"));
        }
    }, [values.dateOfBirth, setFieldError, setFieldTouched, t]);

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const handleLeavePolicyValueChange = async (value: string) => {
        const currentPolicyId =
            appliedLeavePolicyIdRef.current ??
            guardData?.guard?.leavePolicyId ??
            guardData?.leavePolicyDetails?._id;

        if (!currentPolicyId || String(currentPolicyId) === value) {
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
            return;
        }

        if (!guardId) return;

        const canChangeResponse = await canChangeGuardLeavePolicy(guardId);
        if (canChangeResponse?.status === 2) {
            handleApiError(canChangeResponse);
            return;
        }
        if (!canChangeResponse?.data?.canChange) {
            toast.error(t("guard_module.leave_policy_change_blocked"));
            return;
        }

        const previewResponse = await previewGuardLeavePolicyChange(guardId, value);
        if (previewResponse?.status === 2) {
            handleApiError(previewResponse);
            return;
        }

        setFieldValue("leavePolicyId", value);
        setPolicyChangePreview(previewResponse.data as PolicyChangePreview);
        setPolicyChangeOpen(true);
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
            file,
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file),
            thumbnail: null,
        }));

        formik.setFieldValue("guardDocument", [...(formik.values.guardDocument || []), ...uploadedDocs]);

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };
    // Helper function to check if file is PDF
    const isPDF = (file: any) => {
        const fileName = file?.name || file?.path || "";
        const pdfExt = fileName?.toLowerCase().endsWith(".pdf");
        if (pdfExt) {
            return true;
        } else {
            return false;
        }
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

    const handleRemoveImage = (removeIndex: number) => {
        const removedItem = formik.values.guardDocument[removeIndex];

        if (removedItem && removedItem._id) {
            const updatedRemoveDocs = [...(formik.values.removeDocument || []), removedItem._id];
            formik.setFieldValue("removeDocument", updatedRemoveDocs);
        }

        const updatedDocs = formik.values.guardDocument.filter((_: any, i: number) => i !== removeIndex);

        formik.setFieldValue("guardDocument", updatedDocs);
    };

    return (
        <>
            {countryFetching || isGuardDetailLoading || !isDataLoaded ? (
                <Loading />
            ) : (
                <Card className="mb-6">
                    <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                        {/* <CardTitle>{t("guard_module.edit_guard")}</CardTitle> */}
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
                                                            setIsProfileImageRemoved(true);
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
                                            <label htmlFor="name" className="block text-sm mb-1.5">
                                                {t("guard_module.name")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Input
                                                id="name"
                                                type="text"
                                                placeholder={t("guard_module.enter_name")}
                                                {...getGuardTextFieldProps("name")}
                                            />
                                            <ErrorMessage name="name" component="span" className="pt-1 text-red-500 text-md" />
                                        </div>

                                        {/* Email */}
                                        <div data-guard-field="email">
                                            <label htmlFor="email" className="block text-sm mb-1.5">
                                                {t("guard_module.email")}
                                            </label>
                                            <Input
                                                id="email"
                                                name="email"
                                                type="email"
                                                placeholder={t("guard_module.enter_email")}
                                                value={values.email || ""}
                                                onChange={handleEmailChange}
                                                onKeyDown={blockSpaceKeyDown}
                                                onBlur={handleEmailBlur}
                                            />
                                            {(submitAttempted || touched.email) && errors.email && (
                                                <span className="pt-1 text-red-500 text-sm">{errors.email}</span>
                                            )}
                                        </div>

                                        <div data-guard-field="guardNumber">
                                            <label htmlFor="guardNumber" className="block text-sm font-medium mb-1.5">
                                                {t("guard_module.guard_number")}
                                                <span className="text-red-600">*</span>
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
                                                className="pt-1 text-red-500 text-md"
                                            />
                                        </div>

                                        <div className={GUARD_PAIRED_ROW_CLASS}>
                                            <div data-guard-field="mobile">
                                                <label htmlFor="number" className="block text-sm font-medium mb-1.5">
                                                    {t("guard_module.mobile")}
                                                </label>
                                                    <PhoneInput
                                                        field={{
                                                            name: "mobile",
                                                            value: values.mobile ?? "",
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
                                                    <span className="pt-1 text-red-500 text-sm">{errors.mobile}</span>
                                                )}
                                            </div>
                                            <div data-guard-field="guardType">
                                                <label htmlFor="guardType" className="block text-sm font-medium mb-1.5">
                                                    {t("guard_module.select_guard_type")}
                                                    <span className="text-red-600">*</span>
                                                </label>
                                                <Select
                                                    value={values.guardType || ""}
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
                                                    disabled={false}
                                                >
                                                    <SelectTrigger className="input-class text-muted h-10 text-sm w-full">
                                                        <SelectValue placeholder={t("guard_module.select_guard_type")} />
                                                    </SelectTrigger>
                                                    <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_guard_type") || "Search employee type..."}>
                                                        {(() => {
                                                            const typeMap = new Map<string, { _id: string; title: string }>();
                                                            guardTypeOptions.forEach((pkg) => {
                                                                typeMap.set(pkg._id, { _id: pkg._id, title: pkg.title });
                                                            });

                                                            const extraOption = guardData?.guardType && !typeMap.has(guardData.guardType._id)
                                                                ? { _id: guardData.guardType._id, title: guardData.guardType.title }
                                                                : null;
                                                            if (extraOption) {
                                                                typeMap.set(extraOption._id, extraOption);
                                                            }

                                                            return Array.from(typeMap.values()).map((gt) => (
                                                                <SelectItem key={gt._id} value={gt._id} className="text-md">
                                                                    {gt.title}
                                                                </SelectItem>
                                                            ));
                                                        })()}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>

                                        <div data-guard-field="gender">
                                            <label htmlFor="gender" className="block text-sm font-medium mb-1.5">
                                                {t("guard_module.gender")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <Select
                                                value={values.gender || guardData?.guard?.gender || ""}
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
                                                <SelectTrigger className="input-class text-muted">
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
                                            <ErrorMessage
                                                name="dateOfBirth"
                                                component="div"
                                                className="text-red-500 text-sm mt-1"
                                            />
                                        </div>

                                        {/* Height */}
                                        <div data-guard-field="height">
                                            <label htmlFor="height" className="block text-sm mb-1.5">
                                                {t("guard_module.height")}
                                            </label>
                                            <Input
                                                id="height"
                                                type="number"
                                                placeholder={t("guard_module.enter_height")}
                                                {...getGuardTextFieldProps("height")}
                                                onChange={(e) => setFieldValue("height", e.target.value)}
                                            />
                                            <ErrorMessage name="height" component="span" className="pt-1 text-red-500 text-md" />
                                        </div>

                                        <div data-guard-field="weight">
                                            <label htmlFor="weight" className="block text-sm mb-1.5">
                                                {t("guard_module.weight")}
                                            </label>
                                            <Input
                                                id="weight"
                                                type="number"
                                                placeholder={t("guard_module.enter_weight")}
                                                {...getGuardTextFieldProps("weight")}
                                                onChange={(e) => setFieldValue("weight", e.target.value)}
                                            />
                                            <ErrorMessage name="weight" component="span" className="pt-1 text-red-500 text-md" />
                                        </div>

                                        <div className={GUARD_JOIN_WEEKOFF_ROW_CLASS}>
                                            <GuardJoinWeekoffRow
                                                t={t}
                                                layoutClassName=""
                                                weekOffDays={values.weekOffDays}
                                                onWeekOffDaysChange={(next) => {
                                                    setFieldValue("weekOffDays", next);
                                                    markGuardFieldTouched(setFieldTouched, "weekOffDays");
                                                }}
                                            />
                                            <div className="w-full space-y-0">
                                                <label htmlFor="assetReturnEnabled" className={GUARD_PAIRED_FIELD_LABEL_CLASS}>
                                                    {t("guard_module.asset_return_enabled")}
                                                </label>
                                                <p className={GUARD_PAIRED_FIELD_HINT_CLASS}>
                                                    {t("guard_module.asset_return_enabled_note")}
                                                </p>
                                                <div className="flex items-center h-10">
                                                    <Switch
                                                        id="assetReturnEnabled"
                                                        checked={Boolean(values.assetReturnEnabled)}
                                                        onCheckedChange={(checked) => setFieldValue("assetReturnEnabled", checked)}
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className={GUARD_PAIRED_ROW_CLASS}>
                                            <GuardJoinDateField
                                                t={t}
                                                required={false}
                                                date={guardJoinDateValue}
                                                onDateChange={handleJoinDateChange}
                                                placeholder={t("date_time_picker.placeholder")}
                                                minDate={GUARD_JOIN_DATE_MIN}
                                                maxDate={guardJoinDateMax}
                                                today={todayInCompanyTz}
                                                disabled
                                            />
                                            {showSiteSelect && (
                                                <div className="w-full space-y-0" data-guard-field="siteManagementId">
                                                    <label htmlFor="siteManagementId" className={GUARD_PAIRED_FIELD_LABEL_CLASS}>
                                                        {t("guard_module.select_site")}
                                                        <span className="text-red-600">*</span>
                                                    </label>
                                                    <Select
                                                        value={values.siteManagementId || ""}
                                                        onValueChange={(value) => {
                                                            handleGuardFieldValueChange({
                                                                field: "siteManagementId",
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
                                                        disabled={true}
                                                    >
                                                        <SelectTrigger
                                                            className={cn(
                                                                "input-class h-10 text-md w-full",
                                                                getFieldErrorClass("siteManagementId")
                                                            )}
                                                        >
                                                            <SelectValue
                                                                placeholder={t("guard_module.select_site")}
                                                            />
                                                        </SelectTrigger>
                                                        <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_site") || "Search site..."}>
                                                            {(() => {
                                                                const siteMap = new Map<string, { _id: string; name: string }>();
                                                                siteOptions
                                                                    .filter((site) => site.isActive !== 0)
                                                                    .forEach((site) => {
                                                                        siteMap.set(site._id, { _id: site._id, name: site.name });
                                                                    });
                                                                if (
                                                                    guardData?.siteDetails &&
                                                                    !siteMap.has(guardData.siteDetails._id)
                                                                ) {
                                                                    siteMap.set(guardData.siteDetails._id, {
                                                                        _id: guardData.siteDetails._id,
                                                                        name: guardData.siteDetails.name,
                                                                    });
                                                                }
                                                                return Array.from(siteMap.values()).map((site) => (
                                                                    <SelectItem key={site._id} value={site._id} className="text-md">
                                                                        {site.name}
                                                                    </SelectItem>
                                                                ));
                                                            })()}
                                                        </SelectContent>
                                                    </Select>
                                                    <ErrorMessage
                                                        name="siteManagementId"
                                                        component="span"
                                                        className="text-red-600 text-sm"
                                                    />
                                                </div>
                                            )}
                                        </div>

                                        <div className={GUARD_PAIRED_ROW_CLASS}>
                                            <GuardNationalityField
                                                t={t}
                                                value={values.nationality || ""}
                                                fieldErrorClassName={getFieldErrorClass("nationality")}
                                                onChange={(value) => {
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
                                                }}
                                            />
                                            <GuardLeavePolicyField
                                                t={t}
                                                value={values.leavePolicyId ?? ""}
                                                options={leavePolicyOptions}
                                                errorClassName={getFieldErrorClass("leavePolicyId")}
                                                currentPolicy={
                                                    guardData?.leavePolicyDetails
                                                        ? {
                                                              _id: guardData.leavePolicyDetails._id,
                                                              policyName: guardData.leavePolicyDetails.policyName,
                                                          }
                                                        : null
                                                }
                                                onValueChange={handleLeavePolicyValueChange}
                                            />
                                        </div>

                                        <GuardExtendedFormFields
                                            t={t}
                                            showPassportFields
                                            submitAttempted={submitAttempted}
                                            touched={touched as Record<string, boolean | undefined>}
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
                                                    accept={{
                                                        "image/png": [".png"],
                                                        "image/jpeg": [".jpg", ".jpeg"],
                                                        "image/webp": [".webp"],
                                                        "application/pdf": [".pdf"],
                                                    }}
                                                    className={cn("my-custom", formik.values.guardDocument.length > 0 && "border-none")}
                                                    selectedFiles={values.guardDocument}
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
                                                    {formik.values.guardDocument.map((file: any, idx: any) => (
                                                        <div key={idx} className="relative w-24 h-24 border border-input rounded overflow-hidden">
                                                            {isPDF(file) ? (
                                                                <IconPdf />
                                                            ) : (
                                                                <Image
                                                                    src={file.path}
                                                                    alt={`preview-${idx}`}
                                                                    className="object-cover"
                                                                    fill
                                                                />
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
                                        <Button
                                            type="submit"
                                            disabled={btnLoading}
                                            className="min-w-28"
                                        >
                                            {btnLoading ? <Loader /> : t("common.update")}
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
            )}
            <GuardLeavePolicyChangeModal
                open={policyChangeOpen}
                close={() => {
                    setPolicyChangeOpen(false);
                    setPolicyChangePreview(null);
                    const appliedId = appliedLeavePolicyIdRef.current;
                    if (appliedId) {
                        setFieldValue("leavePolicyId", String(appliedId));
                    }
                }}
                guardId={guardId}
                preview={policyChangePreview}
                t={t}
                onConfirmed={(newPolicyId) => {
                    appliedLeavePolicyIdRef.current = newPolicyId;
                    setFieldValue("leavePolicyId", newPolicyId);
                    queryClient.invalidateQueries(["get-guard-details", guardId]);
                }}
            />
        </>
    );
};

export default EditGuard;
