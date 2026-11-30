"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { Loader, X, ArrowLeft, Camera } from "lucide-react";
import Loading from "../loader";
import { InputPassWord } from "@/components/ui/input-password";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { countriesList, stateList, citiesList } from "@/actions/authAction";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MultiSelect } from "@/components/ui/multi-select";
import Image from "next/image";
import PhoneInput from "@/components/ui/phone-input";
import { addGuardValidationSchema } from "@/validation/validations";
import {
    createGuardFormValidator,
    normalizeGuardMobileValue,
    normalizeGuardPairFieldErrors,
} from "@/lib/guardExpiryValidation";
import { GuardExtendedFormFields } from "@/components/common/guard/GuardExtendedFormFields";
import { GuardNationalityField } from "@/components/common/guard/GuardNationalityField";
import { GuardJoinWeekoffRow } from "@/components/common/guard/GuardJoinWeekoffRow";
import { GuardLeavePolicyField } from "@/components/common/guard/GuardLeavePolicyField";
import GuardLeavePolicyChangeModal from "@/modals/GuardLeavePolicyChangeModal";
import type {
    GuardFormPrerequisiteLeavePolicy,
    GuardFormPrerequisiteSite,
} from "@/components/common/guard/useGuardFormPrerequisites";
import {
    canChangeGuardLeavePolicy,
    previewGuardLeavePolicyChange,
    type PolicyChangePreview,
} from "@/actions/guardLeavePolicyAction";
import { sitesList } from "@/actions/siteAction";
import { getLeavePoliciesApi } from "@/actions/companyLeavePolicyAction";
import { LeavePolicyApplicableFor } from "@/components/common/company-leave-policy/companyLeavePolicyEnums";
import {
    addSiteSupervisor,
    editSiteSupervisor,
    getOneSiteSupervisor,
    type SiteSupervisorPayload,
} from "@/actions/siteSupervisorAction";
import { handleApiError } from "@/lib/validation";
import { GuardJoinDateField } from "@/components/common/guard/GuardJoinDateField";
import { GuardAddressLocationFields } from "@/components/common/guard/GuardAddressLocationFields";
import { validateGuardProfileImageFile } from "@/components/common/guard/guardProfileImageValidation";
import {
    buildGuardExtendedApiFields,
    buildGuardPresentAddressPayload,
    emptyGuardExtendedFormValues,
    parseGuardDate,
    presentAddressLine,
} from "@/lib/guardFormPayload";
import { sanitizeWeekOffDays } from "@/lib/weekOffDays";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { generateS3Thumbnail } from "@/aws/fileUpload";
import {
    buildS3ThumbnailKey,
    mapUploadedDocumentsWithThumbnails,
    s3PublicUrl,
} from "@/helpers/s3ThumbnailHelper";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import { useAuthStore } from "@/hooks/useAuthStore";
import { getTimezoneTodayLocalDate, toCompanyTimezoneLocalDate } from "@/helpers/timezoneHelper";
import FileUploader from "@/components/ui/FileUploader";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import IconPdf from "@/components/icons/IconPdf";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import Error404Container from "@/components/Other/Error/Error404";
import {
    GUARD_PAIRED_FIELD_LABEL_CLASS,
    GUARD_PAIRED_ROW_CLASS,
} from "@/components/common/guard/guardFormFieldLayout";
import {
    blockSpaceKeyDown,
    clearGuardFieldError,
    clearGuardFieldErrorState,
    createGuardFieldBlurHandler,
    createGuardFormSubmitHandler,
    createGuardTextFieldProps,
    getGuardFieldErrorClass,
    handleGuardFieldValueChange,
    handleGuardFormFieldInteraction,
} from "@/components/common/guard/guardFormValidation";

const IMAGE_BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

const API_FIELD_TO_FORM: Record<string, string> = {
    supervisorNumber: "guardNumber",
};

/** Field errors from a 422 body: `{ error: { supervisorNumber: "..." } }`. */
const readApiFieldErrors = (response: { error?: unknown }): Record<string, string> => {
    const body = response?.error;
    if (!body || typeof body !== "object") return {};
    const nested = (body as { error?: unknown }).error;
    const source = nested && typeof nested === "object" ? nested : body;
    const errors: Record<string, string> = {};
    for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
        if (typeof value === "string" && value.trim()) {
            errors[API_FIELD_TO_FORM[key] ?? key] = value;
        }
    }
    return errors;
};

const JOIN_DATE_MIN = new Date(1950, 0, 1);
const getJoinDateMax = () => {
    const y = new Date().getFullYear() + 5;
    return new Date(y, 11, 31);
};

const getAdultMaxBirthDate = () => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 18);
    date.setHours(23, 59, 59, 999);
    return date;
};

const formatDateAsYmd = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const PASSWORD_FORMAT_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/;

const getPasswordDisplayError = (value: string, t: (key: string) => string): string | undefined => {
    const password = (value ?? "").trim();
    if (!password) {
        return t("guard_module.password_required");
    }
    if (!PASSWORD_FORMAT_REGEX.test(password)) {
        return t("change_password.password_format");
    }
    return undefined;
};

type NewDocument = { file: File; name: string; size: number; type: string; path: string; thumbnail: string | null };
type ExistingDocument = { _id: string; name?: string; fileUrl: string; fileType?: string; thumbnail?: string | null };

type SiteSupervisorFormValues = typeof emptyGuardExtendedFormValues & {
    name: string;
    email: string;
    guardNumber: string;
    mobile: string;
    password: string;
    gender: string;
    dateOfBirth: Date | null;
    height: string;
    weight: string;
    joinDate: Date | null;
    city: string;
    state: string;
    country: string;
    address: string;
    notes: string;
    guardDocument: NewDocument[];
    countryId: string;
    stateId: string;
    cityId: string;
    presentAddressCountryId: string;
    presentAddressStateId: string;
    presentAddressCityId: string;
    presentAddressCountry: string;
    presentAddressState: string;
    presentAddressCity: string;
    isPresentSameAsPermanent: boolean;
    weekOffDays: number[];
    siteManagementIds: string[];
    leavePolicyId: string;
};

const AddSiteSupervisor = ({ t, siteSupervisorId }: { t: (key: string) => string; siteSupervisorId?: string }) => {
    const isEdit = Boolean(siteSupervisorId);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const todayInCompanyTz = useMemo(
        () => getTimezoneTodayLocalDate(companyTimezone),
        [companyTimezone]
    );
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const [countryId, setCountryId] = useState<any>();
    const [stateId, setStateId] = useState<any>();
    const [presentCountryId, setPresentCountryId] = useState<any>();
    const [presentStateId, setPresentStateId] = useState<any>();
    const [sameAsCurrent, setSameAsCurrent] = useState(false);
    const presentAddressSnapshot = useRef<Record<string, string> | null>(null);
    const validationSchema = addGuardValidationSchema(t);
    const [notFound, setNotFound] = useState(false);
    const [existingDocuments, setExistingDocuments] = useState<ExistingDocument[]>([]);
    const [removedDocumentIds, setRemovedDocumentIds] = useState<string[]>([]);
    const [policyChangeOpen, setPolicyChangeOpen] = useState(false);
    const [policyChangePreview, setPolicyChangePreview] = useState<PolicyChangePreview | null>(null);
    const appliedLeavePolicyIdRef = useRef<string | null>(null);

    const { data: supervisorData, isLoading: isSupervisorLoading } = useQuery(
        ["siteSupervisorDetails", siteSupervisorId],
        async () => {
            const response = await getOneSiteSupervisor(siteSupervisorId as string);
            if (response?.status == 2) {
                handleApiError(response);
                if (response?.errorCode == 400 || response?.errorCode == 404) setNotFound(true);
                return null;
            }
            return response?.data;
        },
        { enabled: isEdit, refetchOnMount: "always", refetchOnWindowFocus: false, staleTime: 0, cacheTime: 0 }
    );

    const { data: activeSites, isLoading: isSitesLoading } = useQuery(
        ["siteSupervisorSiteOptions"],
        async () => {
            const response = await sitesList({ page: 1, limit: 500, isPermission: true });
            if (response?.status === 2) {
                handleApiError(response);
            }
            return ((response?.data ?? []) as GuardFormPrerequisiteSite[]).filter((site) => site.isActive !== 0);
        },
        { refetchOnMount: "always", refetchOnWindowFocus: false, staleTime: 0, cacheTime: 0 }
    );
    const siteOptions = useMemo(
        () => (activeSites ?? []).map((site) => ({ _id: site._id, title: site.name })),
        [activeSites]
    );

    const { data: siteLeavePolicies, isLoading: isLeavePoliciesLoading } = useQuery(
        ["siteSupervisorLeavePolicies"],
        async () => {
            const response = await getLeavePoliciesApi({
                page: 1,
                limit: 500,
                usableFor: LeavePolicyApplicableFor.SITE,
                isPermission: true,
            });
            if (response?.status === 2) {
                handleApiError(response);
            }
            return ((response?.data ?? []) as GuardFormPrerequisiteLeavePolicy[]).map((item) => ({
                _id: item._id,
                policyName: item.policyName,
            }));
        },
        { refetchOnMount: "always", refetchOnWindowFocus: false, staleTime: 0, cacheTime: 0 }
    );
    const leavePolicyOptions = siteLeavePolicies ?? [];

    const { data: countriesData } = useQuery(
        useMemo(() => ["list-countries"], []),
        async () => {
            const response = await countriesList({ params: { isAll: 1 } });
            return response?.data;
        },
        { enabled: true, refetchOnWindowFocus: false }
    );

    const { data: statesData, isFetching: stateFetching } = useQuery(
        useMemo(() => ["list-states", countryId], [countryId]),
        async () => {
            if (countryId) {
                const response = await stateList(countryId);
                return response?.data;
            }
        },
        { enabled: !!countryId, refetchOnWindowFocus: false }
    );

    const { data: citiesData, isFetching: cityFetching } = useQuery(
        useMemo(() => ["list-cities", stateId], [stateId]),
        async () => {
            if (stateId) {
                const response = await citiesList(stateId);
                return response?.data;
            }
        },
        { enabled: !!stateId, refetchOnWindowFocus: false }
    );

    const { data: presentStatesData, isFetching: presentStateFetching } = useQuery(
        useMemo(() => ["list-states", presentCountryId, "present"], [presentCountryId]),
        async () => {
            if (presentCountryId) {
                const response = await stateList(presentCountryId);
                return response?.data;
            }
        },
        { enabled: !!presentCountryId, refetchOnWindowFocus: false }
    );

    const { data: presentCitiesData, isFetching: presentCityFetching } = useQuery(
        useMemo(() => ["list-cities", presentStateId, "present"], [presentStateId]),
        async () => {
            if (presentStateId) {
                const response = await citiesList(presentStateId);
                return response?.data;
            }
        },
        { enabled: !!presentStateId, refetchOnWindowFocus: false }
    );

    const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
    const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
    const [isProfileImageRemoved, setIsProfileImageRemoved] = useState(false);
    const [profileImageError, setProfileImageError] = useState("");
    const [submitAttempted, setSubmitAttempted] = useState(false);

    useEffect(() => {
        if (!supervisorData) return;
        const supervisor = supervisorData.supervisor ?? {};
        setCountryId(supervisorData.countryId || undefined);
        setStateId(supervisorData.stateId || undefined);
        setPresentCountryId(supervisor.presentAddressCountryId || undefined);
        setPresentStateId(supervisor.presentAddressStateId || undefined);
        setSameAsCurrent(Boolean(supervisor.isPresentSameAsPermanent));
        setExistingDocuments(supervisorData.documents ?? []);
        setRemovedDocumentIds([]);
        setProfileImageFile(null);
        setIsProfileImageRemoved(false);
        setProfileImagePreview(
            supervisorData.profileImage
                ? s3PublicUrl(buildS3ThumbnailKey(supervisorData.profileImage)) ||
                      `${IMAGE_BASE_URL}/${supervisorData.profileImage}`
                : null
        );
        appliedLeavePolicyIdRef.current =
            supervisor.leavePolicyId != null
                ? String(supervisor.leavePolicyId)
                : supervisorData.leavePolicy?._id != null
                  ? String(supervisorData.leavePolicy._id)
                  : null;
    }, [supervisorData]);

    const initialValues = useMemo<SiteSupervisorFormValues>(() => {
        const supervisor = supervisorData?.supervisor ?? {};
        return {
            ...emptyGuardExtendedFormValues,
            name: supervisorData?.name ?? "",
            email: supervisorData?.email ?? "",
            guardNumber: supervisor.supervisorNumber ?? "",
            mobile: supervisorData?.mobile ?? "",
            password: "",
            gender: supervisor.gender ?? "",
            dateOfBirth: supervisor.dateOfBirth ? toCompanyTimezoneLocalDate(supervisor.dateOfBirth, companyTimezone) : null,
            height: supervisor.height ?? "",
            weight: supervisor.weight ?? "",
            joinDate: supervisor.joinDate ? toCompanyTimezoneLocalDate(supervisor.joinDate, companyTimezone) : null,
            city: supervisorData?.address?.city ?? "",
            state: supervisorData?.address?.state ?? "",
            country: supervisorData?.address?.country ?? "",
            address: supervisorData?.address?.fullAddress ?? "",
            notes: supervisor.notes ?? "",
            guardDocument: [],
            countryId: supervisorData?.countryId ?? "",
            stateId: supervisorData?.stateId ?? "",
            cityId: supervisorData?.cityId ?? "",
            presentAddressCountryId: supervisor.presentAddressCountryId ?? "",
            presentAddressStateId: supervisor.presentAddressStateId ?? "",
            presentAddressCityId: supervisor.presentAddressCityId ?? "",
            presentAddressCountry: supervisor.presentAddress?.country ?? "",
            presentAddressState: supervisor.presentAddress?.state ?? "",
            presentAddressCity: supervisor.presentAddress?.city ?? "",
            isPresentSameAsPermanent: Boolean(supervisor.isPresentSameAsPermanent),
            weekOffDays: sanitizeWeekOffDays(supervisor.weekOffDays ?? []),
            siteManagementIds: (supervisor.siteManagementIds ?? []).map(String),
            leavePolicyId:
                supervisor.leavePolicyId != null
                    ? String(supervisor.leavePolicyId)
                    : supervisorData?.leavePolicy?._id != null
                      ? String(supervisorData.leavePolicy._id)
                      : "",
            nationality: supervisor.nationality ?? "",
            civilId: supervisor.civilId ?? "",
            civilIdExpiryDate: parseGuardDate(supervisor.civilIdExpiryDate),
            passportNumber: supervisor.passportNumber ?? "",
            passportExpiryDate: parseGuardDate(supervisor.passportExpiryDate),
            drivingLicence: supervisor.drivingLicence ?? "",
            drivingLicenceExpiryDate: parseGuardDate(supervisor.drivingLicenceExpiryDate),
            presentAddressFull: presentAddressLine(supervisor.presentAddress),
            qualification: supervisor.qualification ?? "",
            experience: supervisor.experience === 0 || supervisor.experience ? supervisor.experience : "",
        };
    }, [supervisorData, companyTimezone]);

    const formik = useFormik<SiteSupervisorFormValues>({
        enableReinitialize: true,
        initialValues,
        validateOnMount: false,
        validateOnBlur: true,
        validateOnChange: submitAttempted,
        validate: async (values) => {
            const {
                guardType: _guardType,
                siteManagementId: _siteManagementId,
                password: passwordError,
                ...schemaErrors
            } = await createGuardFormValidator(validationSchema, t)(values as unknown as Record<string, unknown>);
            const errors: Record<string, string> = { ...schemaErrors };
            if (!isEdit && passwordError) errors.password = passwordError;
            const selectedSiteIds = Array.isArray(values.siteManagementIds)
                ? values.siteManagementIds.filter(Boolean)
                : [];
            if (selectedSiteIds.length === 0) {
                errors.siteManagementIds = t("site.select_at_least_one_site");
            }
            return normalizeGuardPairFieldErrors(errors, t);
        },
        onSubmit: async (values, helpers) => {
            if (isEdit) {
                const appliedPolicyId = appliedLeavePolicyIdRef.current;
                if (
                    values.leavePolicyId &&
                    appliedPolicyId &&
                    String(values.leavePolicyId) !== String(appliedPolicyId)
                ) {
                    toast.error(t("guard_module.leave_policy_change_pending"));
                    return;
                }
            }

            let uploadedDocuments: SiteSupervisorPayload["siteSupervisorDocument"] = [];
            if (values.guardDocument.length > 0) {
                try {
                    const files = values.guardDocument.map((doc) => doc.file);
                    const uploaded = await uploadS3File(files, "document");
                    uploadedDocuments = await mapUploadedDocumentsWithThumbnails(files, uploaded);
                } catch (uploadError: any) {
                    toast.error(uploadError?.message || t("common.failed_to_upload"));
                    return;
                }
            }

            let profileImage: string | null = isEdit && !isProfileImageRemoved ? supervisorData?.profileImage ?? null : null;
            if (profileImageFile) {
                try {
                    profileImage = (await uploadS3File(profileImageFile, "profile")) as string;
                    // Original path in DB; thumbnail at profile/.../thumbnail/{name}.webp
                    const thumb = await generateS3Thumbnail(profileImage);
                    if (!thumb.success) {
                        console.warn("Site supervisor profile thumbnail failed:", thumb.error);
                    }
                } catch (uploadError: any) {
                    toast.error(uploadError?.message || t("common.failed_to_upload"));
                    return;
                }
            }

            const activeSiteIds = new Set(siteOptions.map((site) => site._id));
            const payload: SiteSupervisorPayload = {
                ...buildGuardExtendedApiFields(values),
                name: values.name.trim(),
                email: values.email?.trim() || "",
                mobile: normalizeGuardMobileValue(values.mobile) ?? "",
                ...(isEdit ? { siteSupervisorId } : { password: values.password }),
                ...(values.guardNumber?.trim() ? { supervisorNumber: values.guardNumber.trim() } : {}),
                gender: values.gender,
                dateOfBirth: values.dateOfBirth,
                height: values.height?.trim() || undefined,
                weight: values.weight?.trim() || undefined,
                joinDate: values.joinDate ? formatDateAsYmd(values.joinDate) : null,
                address: values.address,
                city: values.city,
                state: values.state,
                country: values.country,
                countryId: values.countryId,
                stateId: values.stateId,
                cityId: values.cityId,
                notes: values.notes?.trim() || undefined,
                profileImage,
                nationality: values.nationality.trim(),
                presentAddress: buildGuardPresentAddressPayload(values),
                presentAddressCountryId: values.presentAddressCountryId || null,
                presentAddressStateId: values.presentAddressStateId || null,
                presentAddressCityId: values.presentAddressCityId || null,
                isPresentSameAsPermanent: values.isPresentSameAsPermanent,
                siteManagementIds: values.siteManagementIds.filter((id) => activeSiteIds.has(id)),
                leavePolicyId: values.leavePolicyId,
                weekOffDays: sanitizeWeekOffDays(values.weekOffDays),
                siteSupervisorDocument: uploadedDocuments,
                ...(isEdit ? { removeDocument: removedDocumentIds } : {}),
            };

            const response = isEdit ? await editSiteSupervisor(payload) : await addSiteSupervisor(payload);
            if (response?.status == 2) {
                const fieldErrors = readApiFieldErrors(response);
                const messages = Object.values(fieldErrors);
                if (messages.length > 0) {
                    setSubmitAttempted(true);
                    await helpers.setErrors(fieldErrors);
                    await Promise.all(
                        Object.keys(fieldErrors).map((field) => helpers.setFieldTouched(field, true, false))
                    );
                    const firstField = Object.keys(fieldErrors)[0];
                    requestAnimationFrame(() => {
                        document
                            .querySelector<HTMLElement>(`[data-guard-field="${firstField}"]`)
                            ?.scrollIntoView({ behavior: "smooth", block: "center" });
                    });
                    return;
                }
                handleApiError(response);
                return;
            }
            toast.success(response?.message);
            queryClient.invalidateQueries(["SiteSupervisorList"]);
            navigateTo("site-supervisor/list");
        },
    });

    const {
        handleSubmit,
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

    const handleFieldValueChange = useCallback(
        (field: string, value: string) => {
            handleGuardFieldValueChange({
                field,
                value,
                setFieldValue,
                setFieldError,
                setErrors,
                errors,
                backendErrors: {},
                setFieldTouched,
                validateField,
            });
        },
        [setFieldValue, setFieldError, setErrors, errors, setFieldTouched, validateField]
    );

    const handleLeavePolicyValueChange = async (value: string) => {
        if (!isEdit || !siteSupervisorId) {
            handleFieldValueChange("leavePolicyId", value);
            return;
        }

        const currentPolicyId =
            appliedLeavePolicyIdRef.current ??
            supervisorData?.supervisor?.leavePolicyId ??
            supervisorData?.leavePolicy?._id;

        if (!currentPolicyId || String(currentPolicyId) === value) {
            handleFieldValueChange("leavePolicyId", value);
            return;
        }

        const canChangeResponse = await canChangeGuardLeavePolicy(siteSupervisorId);
        if (canChangeResponse?.status === 2) {
            handleApiError(canChangeResponse);
            return;
        }
        if (!canChangeResponse?.data?.canChange) {
            toast.error(t("guard_module.leave_policy_change_blocked"));
            return;
        }

        const previewResponse = await previewGuardLeavePolicyChange(siteSupervisorId, value);
        if (previewResponse?.status === 2) {
            handleApiError(previewResponse);
            return;
        }

        setFieldValue("leavePolicyId", value);
        setPolicyChangePreview(previewResponse.data as PolicyChangePreview);
        setPolicyChangeOpen(true);
    };

    const onFormSubmit = useMemo(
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
            }),
        [validateForm, setErrors, setFieldError, setFieldTouched, handleSubmit, t]
    );

    const textFieldHandlers = useMemo(
        () => ({ setFieldValue, setFieldTouched, validateField }),
        [setFieldValue, setFieldTouched, validateField]
    );

    const getTextFieldProps = useCallback(
        (fieldName: string, options?: { blockSpaces?: boolean }) =>
            createGuardTextFieldProps(fieldName, getFieldProps as any, textFieldHandlers, options),
        [getFieldProps, textFieldHandlers]
    );

    const getFieldErrorClass = useCallback(
        (fieldName: string) =>
            getGuardFieldErrorClass(errors, fieldName, submitAttempted, touched as unknown as Record<string, boolean | undefined>),
        [errors, submitAttempted, touched]
    );

    const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFieldValue("email", e.target.value, true);
        setFieldTouched("email", true, false);
    };

    const handleEmailBlur = useMemo(
        () => createGuardFieldBlurHandler({ fieldName: "email", ...textFieldHandlers }),
        [textFieldHandlers]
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
                Object.entries(snapshot).forEach(([field, value]) => setFieldValue(field, value));
                setPresentCountryId(snapshot.presentAddressCountryId || undefined);
                setPresentStateId(snapshot.presentAddressStateId || undefined);
            }
            presentAddressSnapshot.current = null;
        }
        setFieldValue("isPresentSameAsPermanent", checked);
        setSameAsCurrent(checked);
    };

    const getCountryName = (id: string) => countriesData?.find((c: any) => c._id === id)?.name || "";
    const getStateName = (id: string) => statesData?.find((s: any) => s._id === id)?.name || "";
    const getCityName = (id: string) => citiesData?.find((c: any) => c._id === id)?.name || "";
    const getPresentStateName = (id: string) => presentStatesData?.find((s: any) => s._id === id)?.name || "";
    const getPresentCityName = (id: string) => presentCitiesData?.find((c: any) => c._id === id)?.name || "";

    const handleDateOfBirthChange = (date: Date | undefined) => {
        const maxBirthDate = getAdultMaxBirthDate();
        if (date && date > maxBirthDate) {
            setFieldValue("dateOfBirth", null);
            setFieldError("dateOfBirth", t("guard_module.dateOfBirth_must_be_18"));
            setFieldTouched("dateOfBirth", true, false);
            return;
        }
        setFieldValue("dateOfBirth", date ?? null, true);
        setFieldTouched("dateOfBirth", true, false);
    };

    const handleJoinDateChange = (date: Date | undefined) => {
        setFieldValue("joinDate", date ?? null, true);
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
            e.target.value = "";
            return;
        }
        setProfileImageError("");
        setProfileImageFile(file);
        setProfileImagePreview(URL.createObjectURL(file));
    };

    const handleClearProfileImage = () => {
        setProfileImageFile(null);
        setProfileImagePreview(null);
        setProfileImageError("");
        setIsProfileImageRemoved(true);
        const fileInput = document.getElementById("profile-upload") as HTMLInputElement | null;
        if (fileInput) fileInput.value = "";
    };

    const handleFileChange = async (files: File[]) => {
        if (files.length === 0) return;

        const selectedCount = values.guardDocument.length + existingDocuments.length;
        const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];
        if (files.length + selectedCount > 5) {
            toast.error(t("leave.max_file_limit"));
            return;
        }
        if (files.some((file) => !allowedTypes.includes(file.type))) {
            toast.error(t("guard_module.invalid_file_type"));
            return;
        }
        const maxFileSize = 5 * 1024 * 1024;
        if (files.some((file) => file.size > maxFileSize)) {
            toast.error(t("common.file_too_large"));
            return;
        }

        const newDocs: NewDocument[] = files.map((file) => ({
            file,
            name: file.name,
            size: file.size,
            type: file.type,
            path: URL.createObjectURL(file),
            thumbnail: null,
        }));

        setFieldValue("guardDocument", [...values.guardDocument, ...newDocs]);
    };

    const handleRemoveNewDocument = (index: number) => {
        const updatedDocs = [...values.guardDocument];
        updatedDocs.splice(index, 1);
        setFieldValue("guardDocument", updatedDocs);
    };

    const handleRemoveExistingDocument = (doc: ExistingDocument) => {
        setExistingDocuments((docs) => docs.filter((item) => item._id !== doc._id));
        setRemovedDocumentIds((ids) => [...ids, doc._id]);
    };

    const preventPlusMinus = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "+" || e.key === "-") {
            e.preventDefault();
        }
    };

    const joinDateMax = useMemo(() => getJoinDateMax(), []);
    const joinDateValue = useMemo(
        () => values.joinDate ?? undefined,
        [values.joinDate]
    );
    const dobDateValue = useMemo(() => values.dateOfBirth ?? undefined, [values.dateOfBirth]);
    const adultMaxBirthDate = useMemo(() => getAdultMaxBirthDate(), []);

    if (notFound) {
        return <Error404Container />;
    }

    if (isSitesLoading || isLeavePoliciesLoading || (isEdit && isSupervisorLoading)) {
        return (
            <Card className="mb-6">
                <CardContent className="p-4 xl:p-6">
                    <Loading />
                </CardContent>
            </Card>
        );
    }

    const hasDocuments = values.guardDocument.length > 0 || existingDocuments.length > 0;

    return (
        <>
        <Card className="mb-6">
            <CardHeader className="flex-row justify-end items-center space-y-0 flex-wrap gap-4">
                <div className="flex justify-end items-center gap-2">
                    <Button className={"ps-2"} size={"sm"} onClick={() => navigateTo("site-supervisor/list")}>
                        <ArrowLeft className="me-1" /> {t("general_module.back")}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="dialog-body">
                    <FormikProvider value={formik}>
                        <form
                            ref={formRef}
                            onSubmit={onFormSubmit}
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
                                                onClick={handleClearProfileImage}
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

                            <div className="grid grid-cols-2 gap-4">
                                <div data-guard-field="name">
                                    <label htmlFor="name" className="block text-md mb-1.5">
                                        {t("guard_module.name")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Input
                                        id="name"
                                        type="text"
                                        placeholder={t("guard_module.enter_name")}
                                        {...getTextFieldProps("name")}
                                    />
                                    <ErrorMessage name="name" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                <div data-guard-field="email">
                                    <label htmlFor="email" className="block text-md mb-1.5">
                                        {t("guard_module.email")}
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
                                    {(submitAttempted || touched.email) && errors.email && (
                                        <span className="pt-1 text-red-500 text-sm">{errors.email}</span>
                                    )}
                                </div>

                                <div className={GUARD_PAIRED_ROW_CLASS}>
                                    <div data-guard-field="guardNumber">
                                        <label htmlFor="guardNumber" className="block text-md mb-1.5">
                                            {t("site.site_supervisor_id")}
                                        </label>
                                        <Input
                                            id="guardNumber"
                                            type="text"
                                            placeholder={t("site.enter_site_supervisor_id")}
                                            maxLength={30}
                                            {...getTextFieldProps("guardNumber")}
                                            onChange={(e) => handleFieldValueChange("guardNumber", e.target.value)}
                                        />
                                        <ErrorMessage name="guardNumber" component="span" className="pt-1 text-red-500 text-sm" />
                                    </div>
                                    {!isEdit && (
                                        <div data-guard-field="password">
                                            <label htmlFor="password" className="block text-md mb-1.5">
                                                {t("guard_module.password")}
                                                <span className="text-red-600">*</span>
                                            </label>
                                            <InputPassWord
                                                id="password"
                                                type="password"
                                                placeholder={t("guard_module.enter_password")}
                                                {...getTextFieldProps("password", { blockSpaces: true })}
                                                autoComplete="new-password"
                                            />
                                            {(submitAttempted || touched.password) && errors.password && (
                                                <span className="pt-1 text-red-500 text-sm">
                                                    {getPasswordDisplayError(values.password, t)}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div data-guard-field="mobile">
                                    <label htmlFor="number" className="block text-md mb-1.5">
                                        {t("guard_module.mobile")}
                                    </label>
                                    <PhoneInput
                                        field={{
                                            name: "mobile",
                                            value: values.mobile,
                                            onChange: (value: string) => {
                                                setFieldValue("mobile", value, submitAttempted);
                                                clearGuardFieldErrorState({
                                                    field: "mobile",
                                                    setFieldError,
                                                    setErrors,
                                                    errors,
                                                });
                                            },
                                            onBlur: () => setFieldTouched("mobile", true),
                                        }}
                                    />
                                    {(submitAttempted || touched.mobile) && errors.mobile && (
                                        <span className="pt-1 text-red-500 text-sm">{errors.mobile}</span>
                                    )}
                                </div>

                                <div data-guard-field="gender">
                                    <label htmlFor="gender" className="block text-md mb-1.5">
                                        {t("guard_module.gender")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <Select
                                        value={values.gender}
                                        onValueChange={(value) => handleFieldValueChange("gender", value)}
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
                                    <label htmlFor="dateOfBirth" className="block text-sm font-medium mb-1">
                                        {t("guard_module.date_of_birth")}
                                        <span className="text-red-600">*</span>
                                    </label>
                                    <AdvanceDatePicker
                                        date={dobDateValue}
                                        onDateChange={handleDateOfBirthChange}
                                        placeholder={t("date_time_picker.placeholder")}
                                        maxDate={adultMaxBirthDate}
                                        today={todayInCompanyTz}
                                    />
                                    <ErrorMessage name="dateOfBirth" component="div" className="text-red-500 text-sm mt-1" />
                                </div>

                                <div data-guard-field="height">
                                    <label htmlFor="height" className="block text-md mb-1.5">
                                        {t("guard_module.height")}
                                    </label>
                                    <Input
                                        id="height"
                                        type="number"
                                        placeholder={t("guard_module.enter_height")}
                                        {...getTextFieldProps("height")}
                                        onChange={(e) => setFieldValue("height", e.target.value)}
                                        onKeyDown={preventPlusMinus}
                                    />
                                    <ErrorMessage name="height" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                <div data-guard-field="weight">
                                    <label htmlFor="weight" className="block text-md mb-1.5">
                                        {t("guard_module.weight")}
                                    </label>
                                    <Input
                                        id="weight"
                                        type="number"
                                        placeholder={t("guard_module.enter_weight")}
                                        {...getTextFieldProps("weight")}
                                        onChange={(e) => setFieldValue("weight", e.target.value)}
                                        onKeyDown={preventPlusMinus}
                                    />
                                    <ErrorMessage name="weight" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                <GuardJoinWeekoffRow
                                    t={t}
                                    layoutClassName=""
                                    weekOffDays={values.weekOffDays}
                                    onWeekOffDaysChange={(next) => setFieldValue("weekOffDays", next)}
                                />

                                <div className={GUARD_PAIRED_ROW_CLASS}>
                                    <GuardJoinDateField
                                        t={t}
                                        date={joinDateValue}
                                        onDateChange={handleJoinDateChange}
                                        placeholder={t("date_time_picker.placeholder")}
                                        minDate={JOIN_DATE_MIN}
                                        maxDate={joinDateMax}
                                        today={todayInCompanyTz}
                                    />
                                    <div className="w-full space-y-0" data-guard-field="siteManagementIds">
                                        <label htmlFor="siteManagementIds" className={GUARD_PAIRED_FIELD_LABEL_CLASS}>
                                            {t("site.select_sites")}
                                            <span className="text-red-600">*</span>
                                        </label>
                                        <MultiSelect
                                            options={siteOptions}
                                            value={values.siteManagementIds}
                                            onChange={(next) => {
                                                handleGuardFieldValueChange({
                                                    field: "siteManagementIds",
                                                    value: next,
                                                    setFieldValue,
                                                    setFieldError,
                                                    setErrors,
                                                    errors,
                                                    backendErrors: {},
                                                    setFieldTouched,
                                                    validateField,
                                                });
                                            }}
                                            placeholder={t("site.select_sites")}
                                            className={cn(
                                                "input-class",
                                                getFieldErrorClass("siteManagementIds")
                                            )}
                                        />
                                        {(submitAttempted || touched.siteManagementIds) &&
                                            errors.siteManagementIds && (
                                            <span className="text-red-600 text-sm">
                                                {errors.siteManagementIds as string}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className={GUARD_PAIRED_ROW_CLASS}>
                                    <GuardNationalityField
                                        t={t}
                                        value={values.nationality}
                                        onChange={(value) => handleFieldValueChange("nationality", value)}
                                    />
                                    <GuardLeavePolicyField
                                        t={t}
                                        value={values.leavePolicyId ?? ""}
                                        options={leavePolicyOptions}
                                        errorClassName={getFieldErrorClass("leavePolicyId")}
                                        currentPolicy={
                                            supervisorData?.leavePolicy
                                                ? {
                                                      _id: String(supervisorData.leavePolicy._id),
                                                      policyName: supervisorData.leavePolicy.policyName,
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
                                    getFieldProps={getTextFieldProps}
                                    today={todayInCompanyTz}
                                    getFieldErrorClass={getFieldErrorClass}
                                />

                                <GuardAddressLocationFields
                                    t={t}
                                    getFieldProps={getTextFieldProps as unknown as (name: string) => Record<string, unknown>}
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

                                <div data-guard-field="notes">
                                    <label htmlFor="notes" className="block text-sm mb-1.5">
                                        {t("guard_module.notes")}
                                    </label>
                                    <Textarea
                                        id="notes"
                                        placeholder={t("guard_module.enter_notes")}
                                        className="h-[120px] resize-none"
                                        {...getTextFieldProps("notes")}
                                    />
                                    <ErrorMessage name="notes" component="span" className="pt-1 text-red-500 text-sm" />
                                </div>

                                <div className="mt-0">
                                    <label className="block text-md mb-1.5">{t("site.site_supervisor_document")}</label>
                                    <div className={cn("", hasDocuments && "border rounded-md")}>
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
                                            className={cn("my-custom", hasDocuments && "border-none")}
                                            selectedFiles={values.guardDocument.map((doc) => doc.file)}
                                            selectFileText={t("common.select_image")}
                                            selectedFilesText={t("common.image_selected")}
                                            fileTypeText={t("common.supported_guard_file_types")}
                                        />
                                        <ErrorMessage name="guardDocument" component="span" className="pt-1 text-red-500 text-sm" />

                                        <div className="flex flex-wrap p-2 gap-2">
                                            {existingDocuments.map((doc) => (
                                                <div key={doc._id} className="relative w-24 h-24 border border-input rounded overflow-hidden">
                                                    {doc.fileType === "application/pdf" ? (
                                                        <IconPdf />
                                                    ) : (
                                                        <Image
                                                            src={
                                                                (doc.thumbnail
                                                                    ? `${IMAGE_BASE_URL}/${doc.thumbnail}`
                                                                    : null) ||
                                                                s3PublicUrl(buildS3ThumbnailKey(doc.fileUrl)) ||
                                                                `${IMAGE_BASE_URL}/${doc.fileUrl}`
                                                            }
                                                            alt={doc.name || "document"}
                                                            className="object-cover"
                                                            fill
                                                        />
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveExistingDocument(doc)}
                                                        className="absolute top-1 right-1 bg-white rounded-full p-1 shadow"
                                                    >
                                                        <X className="w-4 h-4 text-red-600" />
                                                    </button>
                                                </div>
                                            ))}
                                            {values.guardDocument.map((file, idx) => (
                                                <div key={file.path} className="relative w-24 h-24 border border-input rounded overflow-hidden">
                                                    {file.type === "application/pdf" ? (
                                                        <IconPdf />
                                                    ) : (
                                                        <Image src={file.path} alt={`preview-${idx}`} className="object-cover" fill />
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveNewDocument(idx)}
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

                            <div className="p-0 xl:p-0 flex items-center justify-end">
                                <Button type="submit" disabled={formik.isSubmitting} className="min-w-28">
                                    {formik.isSubmitting ? <Loader /> : t("common.submit")}
                                </Button>
                            </div>
                        </form>
                    </FormikProvider>
                </div>
            </CardContent>
        </Card>
        {isEdit && siteSupervisorId ? (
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
                guardId={siteSupervisorId}
                preview={policyChangePreview}
                t={t}
                onConfirmed={(newPolicyId) => {
                    appliedLeavePolicyIdRef.current = newPolicyId;
                    setFieldValue("leavePolicyId", newPolicyId);
                    queryClient.invalidateQueries(["siteSupervisorDetails", siteSupervisorId]);
                }}
            />
        ) : null}
        </>
    );
};

export default AddSiteSupervisor;
