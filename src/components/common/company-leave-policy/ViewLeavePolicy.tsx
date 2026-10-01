"use client";

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Input } from "@/components/ui/input";
import { useMemo, useState, useEffect, useRef, type ComponentType, type ReactNode } from "react";
import { useQuery, useQueryClient, useMutation } from "react-query";
import { ArrowLeft, Calendar, FileText, List, Edit, Plus, X, Loader, Users } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { buildLeaveTypePayload } from "@/utils/leavePolicyUtils";
import {
    extractApiErrorMessage,
    createLeaveTypeApi,
    getLeavePolicyByIdApi,
    normalizePolicyDetailsResponse,
    updateLeaveTypeStatusApi,
    updateLeaveTypeApi,
} from "@/actions/companyLeavePolicyAction";
import Loading from "../loader";
import { handleApiError } from "@/lib/validation";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
    CompanyLeavePaidType,
    CompanyLeaveTypeStatus,
    CompanyLeaveYearType,
    getLeavePolicyApplicableForLabel,
    isCompanyLeaveTypeActive,
    isCompanyLeavePaid,
    LeavePolicyApplicableFor,
    parseCompanyLeavePaidTypeFilter,
    parseCompanyLeaveTypeStatusFilter,
} from "@/components/common/company-leave-policy/companyLeavePolicyEnums";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import {
    createLeavePolicyZodValidator,
    leaveTypeValidationSchema,
} from "@/validation/companyLeavePolicyValidation";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";

type AdvanceNoticeDay = {
    leaveDays: number;
    applyBeforeDays: number;
};

type AdvanceNoticeDayInput = {
    leaveDays: number | string;
    applyBeforeDays: number | string;
};

type LeaveTypeFormValues = {
    leaveName: string;
    leaveCode: string;
    leaveType: "" | CompanyLeavePaidType;
    eligibleAfterDays: number | string;
    numberOfDaysPerYear: number | string;
    carryForwardDays: number | string;
    medicalDocumentRequired: boolean | undefined;
    advanceNoticeRequired: boolean | undefined;
    advanceNoticeDays: AdvanceNoticeDayInput[];
};

type LeaveTypeRecord = {
    _id: string;
    leaveName: string;
    leaveCode: string;
    status: CompanyLeaveTypeStatus;
    leaveType: CompanyLeavePaidType;
    eligibleAfterDays: number;
    numberOfDaysPerYear: number;
    carryForwardDays: number;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays?: AdvanceNoticeDay[];
};

type PolicyDetails = {
    _id: string;
    policyName: string;
    leaveYearType: CompanyLeaveYearType;
    applicableFor?: LeavePolicyApplicableFor;
    financialYearStart?: string;
    financialYearEnd?: string;
    createdAt?: string;
    leaveTypes?: LeaveTypeRecord[];
};

const RequiredLabel = ({ children }: { children: ReactNode }) => (
    <label className="block text-md mb-1.5">
        {children}
        <span className="text-red-600">*</span>
    </label>
);

const FieldLabel = ({ children }: { children: ReactNode }) => (
    <label className="block text-md mb-1.5">{children}</label>
);

const restrictLeaveDaysToSingleDecimal = (value: string): string => {
    if (value === "") return "";
    let sanitized = "";
    let hasDecimal = false;
    for (const char of value) {
        if (char >= "0" && char <= "9") {
            sanitized += char;
        } else if (char === "." && !hasDecimal) {
            sanitized += ".";
            hasDecimal = true;
        }
    }
    const dotIndex = sanitized.indexOf(".");
    if (dotIndex !== -1 && sanitized.length - dotIndex > 2) {
        sanitized = sanitized.slice(0, dotIndex + 2);
    }
    return sanitized;
};

const emptyLeaveTypeForm = (): LeaveTypeFormValues => ({
    leaveName: "",
    leaveCode: "",
    leaveType: "",
    eligibleAfterDays: "",
    numberOfDaysPerYear: "",
    carryForwardDays: 0,
    medicalDocumentRequired: undefined,
    advanceNoticeRequired: undefined,
    advanceNoticeDays: [],
});

const mapLeaveTypeRecordToFormValues = (item: LeaveTypeRecord): LeaveTypeFormValues => ({
    leaveName: item.leaveName,
    leaveCode: item.leaveCode,
    leaveType: item.leaveType,
    eligibleAfterDays: item.eligibleAfterDays,
    numberOfDaysPerYear: item.numberOfDaysPerYear,
    carryForwardDays: item.carryForwardDays,
    medicalDocumentRequired: item.medicalDocumentRequired,
    advanceNoticeRequired: item.advanceNoticeRequired,
    advanceNoticeDays: (item.advanceNoticeDays ?? []).map((rule) => ({ ...rule })),
});

const cloneAdvanceNoticeDays = (rules: AdvanceNoticeDayInput[]): AdvanceNoticeDayInput[] =>
    rules.map((rule) => ({ ...rule }));

const isDuplicateLeaveDays = (
    rules: AdvanceNoticeDayInput[],
    leaveDays: number | string,
    excludeIndex?: number
) =>
    rules.some((rule, index) => {
        if (excludeIndex !== undefined && index === excludeIndex) {
            return false;
        }
        return Number(rule.leaveDays) === Number(leaveDays);
    });

const getLeaveYearTypeLabel = (
    type: CompanyLeaveYearType | undefined | null,
    t: (key: string) => string
) => {
    switch (Number(type)) {
        case CompanyLeaveYearType.CALENDAR:
            return t("leavePolicy1.calendar_year");
        case CompanyLeaveYearType.FINANCIAL:
            return t("leavePolicy1.financial_year");
        case CompanyLeaveYearType.ANNIVERSARY:
            return t("leavePolicy1.anniversary");
        default:
            return String(type ?? "");
    }
};

const isValidObjectId = (id: string | null): boolean =>
    !!id && /^[a-f\d]{24}$/i.test(id);

const ViewLeavePolicy = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const useStore = useAuthStore();
    const { adminData } = useStore();

    const userType = Number(adminData?.userType);
    const { permissions } = permissionProvider();
    const canEditLeaveType =
        userType === UserType.COMPANY ||
        (userType === UserType.COMPANY_ROLE && permissions.includes("leave_policy_upsert"));

    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editingLeaveType, setEditingLeaveType] = useState<LeaveTypeRecord | null>(null);
    const [modalSubmitAttempted, setModalSubmitAttempted] = useState(false);
    const [savedNoticeRowErrors, setSavedNoticeRowErrors] = useState<
        Record<number, { leaveDays?: string; applyBeforeDays?: string }>
    >({});
    const [btnLoading, setBtnLoading] = useState(false);
    const advanceNoticeDaysRef = useRef<AdvanceNoticeDayInput[]>([]);

    const leaveTypeSchema = useMemo(() => leaveTypeValidationSchema(t), [t]);
    const defaultLeaveTypeFormValues = useMemo(() => emptyLeaveTypeForm(), []);

    const leaveTypeFormik = useFormik<LeaveTypeFormValues>({
        initialValues: defaultLeaveTypeFormValues,
        validateOnMount: false,
        validateOnBlur: false,
        validateOnChange: false,
        validate: createLeavePolicyZodValidator(leaveTypeSchema),
        onSubmit: () => {},
    });

    const getLocalLeaveTypeDuplicateErrors = (
        values: LeaveTypeFormValues,
        editingId: string | null
    ): { leaveName?: string; leaveCode?: string } => {
        const errors: { leaveName?: string; leaveCode?: string } = {};
        const normalizedName = values.leaveName.trim().toLowerCase();
        const normalizedCode = values.leaveCode.trim().toUpperCase();

        const currentLeaveTypes = policyData?.leaveTypes ?? [];
        currentLeaveTypes.forEach((item: LeaveTypeRecord) => {
            if (editingId !== null && item._id === editingId) return;
            if (normalizedName && item.leaveName.trim().toLowerCase() === normalizedName) {
                errors.leaveName = t("leavePolicy1.leave_name_duplicate");
            }
            if (normalizedCode && item.leaveCode.trim().toUpperCase() === normalizedCode) {
                errors.leaveCode = t("leavePolicy1.leave_code_duplicate");
            }
        });

        return errors;
    };

    const mergeLeaveTypeDuplicateFieldErrors = (
        values: LeaveTypeFormValues,
        schemaErrors: Record<string, string | undefined> = leaveTypeFormik.errors as Record<
            string,
            string | undefined
        >
    ) => {
        const duplicateErrors = getLocalLeaveTypeDuplicateErrors(values, editingLeaveType?._id ?? null);
        const leaveNameDuplicateMessage = t("leavePolicy1.leave_name_duplicate");
        const leaveCodeDuplicateMessage = t("leavePolicy1.leave_code_duplicate");
        const nextErrors = { ...schemaErrors };

        if (duplicateErrors.leaveName) {
            nextErrors.leaveName = duplicateErrors.leaveName;
        } else if (nextErrors.leaveName === leaveNameDuplicateMessage) {
            delete nextErrors.leaveName;
        }

        if (duplicateErrors.leaveCode) {
            nextErrors.leaveCode = duplicateErrors.leaveCode;
        } else if (nextErrors.leaveCode === leaveCodeDuplicateMessage) {
            delete nextErrors.leaveCode;
        }

        leaveTypeFormik.setErrors(nextErrors);
    };

    const applySchemaFieldError = (
        nextErrors: Record<string, string | undefined>,
        fieldName: string,
        schemaErrors: Record<string, string>
    ) => {
        if (schemaErrors[fieldName]) {
            nextErrors[fieldName] = schemaErrors[fieldName];
        } else {
            delete nextErrors[fieldName];
        }
    };

    const validateFieldKeepingDuplicateErrors = async (
        fieldName: string,
        values: LeaveTypeFormValues
    ) => {
        const schemaErrors = await createLeavePolicyZodValidator(leaveTypeSchema)(
            values as Record<string, unknown>
        );
        const nextErrors = {
            ...(leaveTypeFormik.errors as Record<string, string | undefined>),
        };
        applySchemaFieldError(nextErrors, fieldName, schemaErrors);
        mergeLeaveTypeDuplicateFieldErrors(values, nextErrors);
    };

    const applyLeaveTypeDuplicateFieldErrors = async (
        values: LeaveTypeFormValues,
        fields: Array<"leaveName" | "leaveCode"> = ["leaveName", "leaveCode"]
    ) => {
        const duplicateErrors = getLocalLeaveTypeDuplicateErrors(values, editingLeaveType?._id ?? null);
        const schemaErrors = await createLeavePolicyZodValidator(leaveTypeSchema)(
            values as Record<string, unknown>
        );
        const nextErrors = {
            ...(leaveTypeFormik.errors as Record<string, string | undefined>),
        };

        for (const field of fields) {
            if (duplicateErrors[field]) {
                nextErrors[field] = duplicateErrors[field];
                continue;
            }
            applySchemaFieldError(nextErrors, field, schemaErrors);
        }

        mergeLeaveTypeDuplicateFieldErrors(values, nextErrors);
    };

    const preserveLeaveTypeDuplicateErrors = (values: LeaveTypeFormValues) => {
        mergeLeaveTypeDuplicateFieldErrors(values);
    };

    const handleFieldBlur = async (fieldName: string, value?: unknown) => {
        leaveTypeFormik.setFieldTouched(fieldName, true, false);
        const values = {
            ...leaveTypeFormik.values,
            ...(value !== undefined ? { [fieldName]: value } : {}),
        } as LeaveTypeFormValues;
        if (fieldName === "leaveName" || fieldName === "leaveCode") {
            await applyLeaveTypeDuplicateFieldErrors(values, [
                fieldName as "leaveName" | "leaveCode",
            ]);
        } else {
            await validateFieldKeepingDuplicateErrors(fieldName, values);
            if (fieldName === "numberOfDaysPerYear" || fieldName === "carryForwardDays") {
                const relatedField =
                    fieldName === "numberOfDaysPerYear" ? "carryForwardDays" : "numberOfDaysPerYear";
                await validateFieldKeepingDuplicateErrors(relatedField, values);
            }
        }
    };

    const valuesWithAdvanceNoticeDays = (advanceNoticeDays: AdvanceNoticeDayInput[]) =>
        ({ ...leaveTypeFormik.values, advanceNoticeDays }) as LeaveTypeFormValues;

    const shouldValidateTypedFieldOnChange = (fieldName: keyof LeaveTypeFormValues) =>
        modalSubmitAttempted || Boolean(leaveTypeFormik.touched[fieldName]);

    const handleFieldChange = (fieldName: string, value: unknown) => {
        const updatedValues = { ...leaveTypeFormik.values, [fieldName]: value } as LeaveTypeFormValues;
        leaveTypeFormik.setFieldValue(fieldName, value, false);
        const typedFieldName = fieldName as keyof LeaveTypeFormValues;

        if (modalSubmitAttempted) {
            leaveTypeFormik.setFieldTouched(fieldName, true, false);
        }

        if (fieldName === "leaveName" || fieldName === "leaveCode") {
            if (shouldValidateTypedFieldOnChange(typedFieldName)) {
                void applyLeaveTypeDuplicateFieldErrors(updatedValues, [
                    fieldName as "leaveName" | "leaveCode",
                ]);
            } else {
                preserveLeaveTypeDuplicateErrors(updatedValues);
            }
        } else if (fieldName === "eligibleAfterDays") {
            if (shouldValidateTypedFieldOnChange(typedFieldName)) {
                void validateFieldKeepingDuplicateErrors(fieldName, updatedValues);
            } else {
                preserveLeaveTypeDuplicateErrors(updatedValues);
            }
        } else if (fieldName === "numberOfDaysPerYear") {
            if (shouldValidateTypedFieldOnChange(typedFieldName)) {
                void (async () => {
                    const schemaErrors = await createLeavePolicyZodValidator(leaveTypeSchema)(
                        updatedValues as Record<string, unknown>
                    );
                    const nextErrors = {
                        ...(leaveTypeFormik.errors as Record<string, string | undefined>),
                    };
                    applySchemaFieldError(nextErrors, "numberOfDaysPerYear", schemaErrors);
                    mergeLeaveTypeDuplicateFieldErrors(updatedValues, nextErrors);
                })();
            } else {
                preserveLeaveTypeDuplicateErrors(updatedValues);
            }
        } else if (fieldName === "carryForwardDays") {
            const shouldValidateCarryForward =
                modalSubmitAttempted || Boolean(leaveTypeFormik.touched.carryForwardDays);
            if (shouldValidateCarryForward) {
                void validateFieldKeepingDuplicateErrors("carryForwardDays", updatedValues).then(() => {
                    if (shouldValidateTypedFieldOnChange("numberOfDaysPerYear")) {
                        void validateFieldKeepingDuplicateErrors("numberOfDaysPerYear", updatedValues);
                    }
                });
            } else {
                preserveLeaveTypeDuplicateErrors(updatedValues);
            }
        } else {
            preserveLeaveTypeDuplicateErrors(updatedValues);
        }
    };

    const handleSelectFieldChange = (fieldName: string, value: unknown) => {
        const updatedValues = {
            ...leaveTypeFormik.values,
            [fieldName]: value,
        } as LeaveTypeFormValues;
        leaveTypeFormik.setFieldValue(fieldName, value, false);
        leaveTypeFormik.setFieldTouched(fieldName, true, false);
        void validateFieldKeepingDuplicateErrors(fieldName, updatedValues);
    };

    const handleAdvanceNoticeSelectChange = (value: string) => {
        const isRequired = value === "yes";
        if (!isRequired) {
            setSavedNoticeRowErrors({});
        }

        const newDays: AdvanceNoticeDayInput[] = isRequired
            ? (leaveTypeFormik.values.advanceNoticeDays.length === 0
                ? [{ leaveDays: "", applyBeforeDays: "" }]
                : leaveTypeFormik.values.advanceNoticeDays)
            : [];

        void leaveTypeFormik
            .setValues(
                {
                    ...leaveTypeFormik.values,
                    advanceNoticeRequired: isRequired,
                    advanceNoticeDays: newDays,
                },
                false
            )
            .then(async () => {
                advanceNoticeDaysRef.current = cloneAdvanceNoticeDays(newDays as AdvanceNoticeDayInput[]);
                leaveTypeFormik.setFieldTouched("advanceNoticeRequired", true, false);
                leaveTypeFormik.setFieldError("advanceNoticeRequired", undefined);
                if (!isRequired) {
                    leaveTypeFormik.setFieldError("advanceNoticeDays", undefined);
                }
                void validateFieldKeepingDuplicateErrors("advanceNoticeRequired", {
                    ...leaveTypeFormik.values,
                    advanceNoticeRequired: isRequired,
                    advanceNoticeDays: newDays,
                });
            });
    };

    const validateNoticeRow = (
        leaveDays: number,
        applyBeforeDays: number
    ): { leaveDays?: string; applyBeforeDays?: string } => {
        const errors: { leaveDays?: string; applyBeforeDays?: string } = {};
        if (isNaN(leaveDays) || leaveDays < 0.5) {
            errors.leaveDays = t("leavePolicy1.leave_days_field_min");
        } else if (leaveDays > 366) {
            errors.leaveDays = t("leavePolicy1.leave_days_field_max");
        }
        if (
            isNaN(applyBeforeDays) ||
            applyBeforeDays < 1 ||
            !Number.isInteger(applyBeforeDays)
        ) {
            errors.applyBeforeDays = t("leavePolicy1.apply_before_field_min");
        } else if (applyBeforeDays > 366) {
            errors.applyBeforeDays = t("leavePolicy1.apply_before_field_max");
        }
        return errors;
    };

    const validateAllSavedNoticeRows = (): boolean => {
        if (!leaveTypeFormik.values.advanceNoticeRequired) {
            setSavedNoticeRowErrors({});
            return true;
        }
        const rowErrors: Record<number, { leaveDays?: string; applyBeforeDays?: string }> = {};
        let hasError = false;
        const seenLeaveDays = new Set<number>();
        advanceNoticeDaysRef.current.forEach((rule, index) => {
            const errors = validateNoticeRow(Number(rule.leaveDays), Number(rule.applyBeforeDays));
            const leaveDaysKey = Number(rule.leaveDays);
            if (seenLeaveDays.has(leaveDaysKey)) {
                errors.leaveDays = t("leavePolicy1.leave_days_duplicate");
            }
            seenLeaveDays.add(leaveDaysKey);
            if (errors.leaveDays || errors.applyBeforeDays) {
                rowErrors[index] = errors;
                hasError = true;
            }
        });
        setSavedNoticeRowErrors(rowErrors);
        return !hasError;
    };

    const handleAddNoticeRule = () => {
        if (!validateAllSavedNoticeRows()) {
            return;
        }

        const updated: AdvanceNoticeDayInput[] = [
            ...advanceNoticeDaysRef.current,
            { leaveDays: "", applyBeforeDays: "" },
        ];
        advanceNoticeDaysRef.current = cloneAdvanceNoticeDays(updated);
        const values = valuesWithAdvanceNoticeDays(updated);
        void leaveTypeFormik.setFieldValue("advanceNoticeDays", updated, false).then(() =>
            preserveLeaveTypeDuplicateErrors(values)
        );
        if (modalSubmitAttempted) {
            leaveTypeFormik.setFieldTouched("advanceNoticeDays", true, false);
            void validateFieldKeepingDuplicateErrors("advanceNoticeDays", values);
        }
    };

    const handleRemoveNoticeRule = (index: number) => {
        const updated: AdvanceNoticeDayInput[] = advanceNoticeDaysRef.current.filter((_, i) => i !== index);
        advanceNoticeDaysRef.current = updated;
        const values = valuesWithAdvanceNoticeDays(updated);
        void leaveTypeFormik.setFieldValue("advanceNoticeDays", updated, false).then(() =>
            preserveLeaveTypeDuplicateErrors(values)
        );
        leaveTypeFormik.setFieldError("advanceNoticeDays", undefined);
        if (modalSubmitAttempted) {
            leaveTypeFormik.setFieldTouched("advanceNoticeDays", true, false);
            void validateFieldKeepingDuplicateErrors("advanceNoticeDays", values);
        }

        const newRowErrors: Record<number, { leaveDays?: string; applyBeforeDays?: string }> = {};
        const seenLeaveDays = new Set<number>();
        updated.forEach((rule, idx) => {
            const errors = validateNoticeRow(Number(rule.leaveDays), Number(rule.applyBeforeDays));
            const leaveDaysKey = Number(rule.leaveDays);
            if (seenLeaveDays.has(leaveDaysKey)) {
                errors.leaveDays = t("leavePolicy1.leave_days_duplicate");
            }
            seenLeaveDays.add(leaveDaysKey);
            
            if (!modalSubmitAttempted) {
                if (rule.leaveDays === ("" as any)) delete errors.leaveDays;
                if (rule.applyBeforeDays === ("" as any)) delete errors.applyBeforeDays;
            }
            
            if (errors.leaveDays || errors.applyBeforeDays) {
                newRowErrors[idx] = errors;
            }
        });
        setSavedNoticeRowErrors(newRowErrors);
    };

    const handleUpdateNoticeRule = (
        index: number,
        field: "leaveDays" | "applyBeforeDays",
        value: string
    ) => {
        const inputValue =
            field === "leaveDays" ? restrictLeaveDaysToSingleDecimal(value) : value;
        const updated: AdvanceNoticeDayInput[] = [...advanceNoticeDaysRef.current];
        if (field === "leaveDays") {
            updated[index] = {
                ...updated[index],
                leaveDays: inputValue === "" ? "" : inputValue,
            };
        } else {
            const numericValue = parseInt(inputValue, 10);
            updated[index] = {
                ...updated[index],
                applyBeforeDays:
                    inputValue === "" ? "" : isNaN(numericValue) ? 0 : numericValue,
            };
        }
        advanceNoticeDaysRef.current = updated;
        const values = valuesWithAdvanceNoticeDays(updated);
        void leaveTypeFormik.setFieldValue("advanceNoticeDays", updated, false).then(() =>
            preserveLeaveTypeDuplicateErrors(values)
        );
        if (modalSubmitAttempted) {
            leaveTypeFormik.setFieldTouched("advanceNoticeDays", true, false);
            void validateFieldKeepingDuplicateErrors("advanceNoticeDays", values);
        }
        const currentRow = updated[index];
        const rowErrors: { leaveDays?: string; applyBeforeDays?: string } = {};

        const leaveDaysEmpty = currentRow.leaveDays === "";
        const applyBeforeEmpty = currentRow.applyBeforeDays === "";

        if (!leaveDaysEmpty || modalSubmitAttempted) {
            const tempErrors = validateNoticeRow(Number(currentRow.leaveDays), Number(currentRow.applyBeforeDays));
            if (tempErrors.leaveDays) rowErrors.leaveDays = tempErrors.leaveDays;
        }

        if (!applyBeforeEmpty || modalSubmitAttempted) {
            const tempErrors = validateNoticeRow(Number(currentRow.leaveDays), Number(currentRow.applyBeforeDays));
            if (tempErrors.applyBeforeDays) rowErrors.applyBeforeDays = tempErrors.applyBeforeDays;
        }

        if (isDuplicateLeaveDays(updated, currentRow.leaveDays, index)) {
            rowErrors.leaveDays = t("leavePolicy1.leave_days_duplicate");
        }
        setSavedNoticeRowErrors((prev) => ({
            ...prev,
            [index]: rowErrors,
        }));
    };

    const handleOpenAddModal = () => {
        setEditingLeaveType(null);
        setModalSubmitAttempted(false);
        setSavedNoticeRowErrors({});
        advanceNoticeDaysRef.current = [];
        leaveTypeFormik.resetForm({
            values: defaultLeaveTypeFormValues,
            touched: {},
            errors: {},
        });
        setEditModalOpen(true);
    };

    const handleOpenEditModal = (leaveType: LeaveTypeRecord) => {
        const values = mapLeaveTypeRecordToFormValues(leaveType);
        setEditingLeaveType(leaveType);
        setModalSubmitAttempted(false);
        setSavedNoticeRowErrors({});
        advanceNoticeDaysRef.current = cloneAdvanceNoticeDays(values.advanceNoticeDays);
        leaveTypeFormik.resetForm({
            values,
            touched: {},
            errors: {},
        });
        setEditModalOpen(true);
    };

    const handleCloseEditModal = () => {
        setEditModalOpen(false);
        setEditingLeaveType(null);
        setModalSubmitAttempted(false);
        setSavedNoticeRowErrors({});
        leaveTypeFormik.resetForm({
            values: defaultLeaveTypeFormValues,
            touched: {},
            errors: {},
        });
        advanceNoticeDaysRef.current = [];
    };

    useHeadlessDialogEscapeClose(editModalOpen, handleCloseEditModal);

    const handleSaveLeaveType = async () => {
        setModalSubmitAttempted(true);
        const errors = await leaveTypeFormik.validateForm();
        const duplicateErrors = getLocalLeaveTypeDuplicateErrors(
            leaveTypeFormik.values,
            editingLeaveType?._id ?? null
        );
        const mergedErrors = { ...errors, ...duplicateErrors };
        const noticeRowsValid = validateAllSavedNoticeRows();
        if (Object.keys(mergedErrors).length > 0 || !noticeRowsValid) {
            const touchedFields = Object.keys(mergedErrors).reduce<Record<string, boolean>>(
                (acc, key) => {
                    acc[key] = true;
                    return acc;
                },
                {}
            );
            leaveTypeFormik.setTouched(
                { ...leaveTypeFormik.touched, ...touchedFields },
                false
            );
            leaveTypeFormik.setErrors(mergedErrors);
            return;
        }

        const payload = buildLeaveTypePayload(leaveTypeFormik.values);

        try {
            setBtnLoading(true);

            if (editingLeaveType) {
                const response = await updateLeaveTypeApi(editingLeaveType._id, payload);
                if (response.status === 2) {
                    const errorMessage = await extractApiErrorMessage(response);
                    toast.error(errorMessage || t("common.failedToUpdate"));
                    return;
                }

                toast.success(t("leavePolicy1.leave_type_updated") || "Leave type updated successfully");
            } else {
                if (!policyId || !isValidObjectId(policyId)) {
                    toast.error(t("leavePolicy1.invalid_policy_id"));
                    return;
                }

                const response = await createLeaveTypeApi(policyId, payload);
                if (response.status === 2) {
                    const errorMessage = await extractApiErrorMessage(response);
                    toast.error(errorMessage || t("common.failedToUpdate"));
                    return;
                }

                toast.success(t("leavePolicy1.leave_type_created"));
            }

            handleCloseEditModal();
            refetch();
            queryClient.invalidateQueries(["companyLeavePoliciesList"]);
        } catch (error: any) {
            toast.error(error.message || t("common.failedToUpdate"));
        } finally {
            setBtnLoading(false);
        }
    };

    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const policyId = searchParams.get("id");
    const isPolicyIdValid = isValidObjectId(policyId);

    useEffect(() => {
        if (!policyId || !isPolicyIdValid) {
            toast.error(t("leavePolicy1.invalid_policy_id"));
            navigateTo("leave-policy/list");
        }
    }, [policyId, isPolicyIdValid, navigateTo, t]);

    const [searchText, setSearchText] = useState("");
    const [searchInputValue, setSearchInputValue] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [leaveTypeFilter, setLeaveTypeFilter] = useState("");
    const [noticeRulesModalOpen, setNoticeRulesModalOpen] = useState(false);
    const [selectedNoticeLeaveType, setSelectedNoticeLeaveType] = useState<LeaveTypeRecord | null>(null);

    const handleCloseNoticeRulesModal = () => {
        setNoticeRulesModalOpen(false);
        setSelectedNoticeLeaveType(null);
    };

    useHeadlessDialogEscapeClose(noticeRulesModalOpen, handleCloseNoticeRulesModal);

    const handleOpenNoticeRulesModal = (leaveType: LeaveTypeRecord) => {
        setSelectedNoticeLeaveType(leaveType);
        setNoticeRulesModalOpen(true);
    };

    const { data: policyData, isLoading, refetch } = useQuery(
        useMemo(() => ["companyLeavePolicyDetails", policyId], [policyId]),
        async () => {
            const response = await getLeavePolicyByIdApi(policyId as string);
            if (response?.status === 2) {
                handleApiError(response);
                return null;
            }
            return await normalizePolicyDetailsResponse(response?.data);
        },
        {
            enabled: isPolicyIdValid,
            refetchOnWindowFocus: false,
        }
    );

    const filteredLeaveTypes = useMemo(() => {
        const types = policyData?.leaveTypes ?? [];
        return types.filter((item :any) => {
            const matchesSearch =
                !searchText.trim() ||
                item.leaveName.toLowerCase().includes(searchText.toLowerCase()) ||
                item.leaveCode.toLowerCase().includes(searchText.toLowerCase());
            const matchesStatus =
                !statusFilter.trim() ||
                parseCompanyLeaveTypeStatusFilter(statusFilter.trim()) === Number(item.status);
            const matchesLeaveType =
                !leaveTypeFilter.trim() ||
                parseCompanyLeavePaidTypeFilter(leaveTypeFilter.trim()) === Number(item.leaveType);
            return matchesSearch && matchesStatus && matchesLeaveType;
        });
    }, [policyData?.leaveTypes, searchText, statusFilter, leaveTypeFilter]);

    const showActionsColumn = useMemo(
        () => canEditLeaveType || filteredLeaveTypes.some((item : any) => item.advanceNoticeRequired),
        [canEditLeaveType, filteredLeaveTypes]
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
    };

    const submitSearch = () => {
        handleSearch(searchInputValue);
    };

    const handleClearSearch = () => {
        setSearchInputValue("");
        handleSearch("");
    };

    const handleChangeStatus = async (data: LeaveTypeRecord) => {
        const leaveTypeId = data._id;
        if (!isValidObjectId(leaveTypeId)) {
            toast.error(t("leavePolicy1.something_went_wrong"));
            return;
        }

        const confirmed = await Swal.fire({
            title: t("leavePolicy1.activate_confirm_title"),
            text: t("leavePolicy1.activate_confirm_message"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateLeaveTypeStatusApi(leaveTypeId);
                    if (response.status === 2) {
                        const errorMessage = await extractApiErrorMessage(response);
                        Swal.showValidationMessage(errorMessage || t("common.failedToUpdate"));
                        return false;
                    }
                    return true;
                } catch (error: any) {
                    Swal.showValidationMessage(error.message || t("common.failedToUpdate"));
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            toast.success(t("leavePolicy1.status_updated"));
            refetch();
            queryClient.invalidateQueries(["companyLeavePoliciesList"]);
        }
    };

    const FormField = ({
        icon: Icon,
        label,
        value,
        truncate = false,
    }: {
        icon?: ComponentType<{ className?: string }>;
        label: string;
        value: string | undefined;
        truncate?: boolean;
    }) => (
        <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200 min-w-0">
            <div className="flex items-center gap-3 mb-3">
                {Icon && <Icon className="w-5 h-5 text-blue-600 shrink-0" />}
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                    {label}
                </label>
            </div>
            {truncate && value ? (
                <TableTruncatedCell value={value} className="font-medium text-lg capitalize" />
            ) : (
                <p className="font-medium text-lg leading-relaxed capitalize">
                    {value || <span className="text-gray-400 italic normal-case">-</span>}
                </p>
            )}
        </div>
    );

    const columns: ColumnDef<LeaveTypeRecord>[] = (() => {
        const baseColumns: ColumnDef<LeaveTypeRecord>[] = [
        {
            accessorKey: "id",
            header: "#",
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1), lng)}</div>
            ),
        },
        {
            accessorKey: "leaveName",
            header: t("leavePolicy1.leave_name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.leaveName} />,
        },
        {
            accessorKey: "leaveCode",
            header: t("leavePolicy1.leave_code"),
            cell: ({ row }) => <div>{row.original.leaveCode}</div>,
        },
        {
            accessorKey: "status",
            header: t("leavePolicy1.status"),
            cell: ({ row }) => {
                const data = row.original;
                const badgeElement = (
                    <Badge variant={isCompanyLeaveTypeActive(data.status) ? "lightSuccess" : "lightDanger"}>
                        {isCompanyLeaveTypeActive(data.status)
                            ? t("leavePolicy1.active")
                            : t("leavePolicy1.inactive")}
                    </Badge>
                );

                const canUpdateStatus =
                    userType === UserType.COMPANY ||
                    (userType === UserType.COMPANY_ROLE && permissions.includes("leave_policy_upsert"));

                return canUpdateStatus ? (
                    <button
                        type="button"
                        onClick={() => handleChangeStatus(data)}
                        className="btn btn-link"
                    >
                        {badgeElement}
                    </button>
                ) : (
                    badgeElement
                );
            },
        },
        {
            accessorKey: "leaveType",
            header: t("leavePolicy1.paid_type_label"),
            cell: ({ row }) => (
                <div>
                    {isCompanyLeavePaid(row.original.leaveType)
                        ? t("leavePolicy1.paid")
                        : t("leavePolicy1.unpaid")}
                </div>
            ),
        },
        {
            accessorKey: "eligibleAfterDays",
            header: t("leavePolicy1.eligible_after_days"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.original.eligibleAfterDays), lng)}</div>
            ),
        },
        {
            accessorKey: "numberOfDaysPerYear",
            header: t("leavePolicy1.number_of_days_per_year"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.original.numberOfDaysPerYear), lng)}</div>
            ),
        },
        {
            accessorKey: "carryForwardDays",
            header: t("leavePolicy1.carry_forward_days"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.original.carryForwardDays), lng)}</div>
            ),
        },
        {
            accessorKey: "medicalDocumentRequired",
            header: t("leavePolicy1.medical_doc"),
            cell: ({ row }) => (
                <div>
                    {row.original.medicalDocumentRequired ? t("common.yes") : t("common.no")}
                </div>
            ),
        },
        {
            accessorKey: "advanceNoticeRequired",
            header: t("leavePolicy1.advance_notice"),
            cell: ({ row }) => (
                <div>
                    {row.original.advanceNoticeRequired ? t("common.yes") : t("common.no")}
                </div>
            ),
        },
        ];

        if (!showActionsColumn) {
            return baseColumns;
        }

        return [
            ...baseColumns,
            {
                id: "actions",
                header: () => <div className="text-center w-full">{t("leavePolicy1.actions")}</div>,
                cell: ({ row }) => {
                    const data = row.original;

                    return (
                        <div className="flex items-center justify-center gap-2">
                            {data.advanceNoticeRequired && (
                                <TooltipProvider>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                type="button"
                                                size="icon-sm"
                                                variant="lightSecondary"
                                                onClick={() => handleOpenNoticeRulesModal(data)}
                                            >
                                                <List size={18} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("leavePolicy1.view_notice_rules")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            )}

                            {canEditLeaveType && (
                                <TooltipProvider>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                type="button"
                                                size="icon-sm"
                                                variant="lightPrimary"
                                                onClick={() => handleOpenEditModal(data)}
                                            >
                                                <Edit size={18} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("leavePolicy1.edit_leave_type") || t("common.edit")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            )}
                        </div>
                    );
                },
            },
        ];
    })();

    if (!isPolicyIdValid) {
        return null;
    }

    if (isLoading) {
        return <Loading />;
    }

    return (
        <Card className="mb-6">
            <CardHeader className="flex flex-col gap-3 border-b px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <h2 className="text-lg font-semibold">{t("leavePolicy1.leave_policy_details")}</h2>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigateTo("leave-policy/list")}
                    className="w-full sm:w-auto"
                >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    {t("general_module.back")}
                </Button>
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="dialog-body">
                    <div className="space-y-4 px-6 py-4">
                        <div className="bg-background p-6 rounded-xl">
                            <div className="w-full">
                                <div className="bg-card rounded-2xl shadow-lg border border-border">
                        <div className="bg-muted/30 border-b border-border px-6 py-4">
                            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2 min-w-0">
                                <FileText className="w-5 h-5 shrink-0" />
                                <TableTruncatedCell
                                    value={policyData?.policyName}
                                    fallback={t("leavePolicy1.leave_policy_details")}
                                    className="text-xl font-semibold"
                                />
                            </h2>
                        </div>
                        <div className="p-4 sm:p-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-4 sm:gap-6">
                                <FormField
                                    icon={FileText}
                                    label={t("leavePolicy1.policy_name")}
                                    value={policyData?.policyName}
                                    truncate
                                />
                                <FormField
                                    icon={Calendar}
                                    label={t("leavePolicy1.leave_year_type")}
                                    value={
                                        policyData?.leaveYearType
                                            ? getLeaveYearTypeLabel(policyData.leaveYearType, t)
                                            : undefined
                                    }
                                />
                                <FormField
                                    icon={Users}
                                    label={t("leavePolicy1.applicable_for")}
                                    value={
                                        policyData
                                            ? getLeavePolicyApplicableForLabel(policyData.applicableFor, t)
                                            : undefined
                                    }
                                />
                                {Number(policyData?.leaveYearType) === CompanyLeaveYearType.FINANCIAL && (
                                    <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
                                        <div className="flex items-center gap-3 mb-3">
                                            <Calendar className="w-5 h-5 text-blue-600" />
                                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                                {t("leavePolicy1.financial_year_dates")}
                                            </label>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-6 text-lg font-medium">
                                            <p>
                                                <span className="text-muted-foreground text-sm font-semibold uppercase tracking-wide mr-2">
                                                    {t("leavePolicy1.start_date")}:
                                                </span>
                                                {formatDateInTimezone(
                                                    policyData?.financialYearStart,
                                                    adminData?.attendanceTimezone,
                                                    "DD/MM/YYYY"
                                                ) || "-"}
                                            </p>
                                            <p>
                                                <span className="text-muted-foreground text-sm font-semibold uppercase tracking-wide mr-2">
                                                    {t("leavePolicy1.end_date")}:
                                                </span>
                                                {formatDateInTimezone(
                                                    policyData?.financialYearEnd,
                                                    adminData?.attendanceTimezone,
                                                    "DD/MM/YYYY"
                                                ) || "-"}
                                            </p>
                                        </div>
                                    </div>
                                )}
                                <FormField
                                    icon={Calendar}
                                    label={t("leavePolicy1.created_at")}
                                    value={formatDateInTimezone(
                                        policyData?.createdAt,
                                        adminData?.attendanceTimezone,
                                        "DD/MM/YYYY"
                                    )}
                                />
                            </div>
                        </div>
                                </div>

                                <div>
                                    <h3 className="text-lg font-semibold mt-6 mb-4">
                                        {t("leavePolicy1.leave_types_in_policy")}
                                    </h3>
                        <div className="w-full overflow-hidden rounded-lg">
                            <div className="w-full">
                                <DataTable
                                    tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                                    columns={columns}
                                    data={filteredLeaveTypes}
                                    totalCount={filteredLeaveTypes.length}
                                    currentPage={1}
                                    limit={filteredLeaveTypes.length || 10}
                                    totalPages={1}
                                    onPageChange={() => {}}
                                    handleLimitChange={() => {}}
                                    showCheckbox={false}
                                    showPagination={false}
                                    isLoading={false}
                                    loadingComponent={<Loading />}
                                    headerDatePicker={
                                        <SearchInput
                                            placeholder={t("common.search")}
                                            value={searchInputValue}
                                            onChange={setSearchInputValue}
                                            onSearch={submitSearch}
                                            onClear={handleClearSearch}
                                            className="flex-1 min-w-0 sm:w-[260px]"
                                        />
                                    }
                                    headerFilters={
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Select
                                                value={statusFilter}
                                                onValueChange={(value) => setStatusFilter(value.trim())}
                                            >
                                                <SelectTrigger className="input-class text-muted h-10 w-full sm:w-[180px]">
                                                    <SelectValue placeholder={t("common.select_status")} />
                                                </SelectTrigger>
                                                <SelectContent className="z-50">
                                                    <SelectGroup>
                                                        <SelectItem value=" ">{t("common.all")}</SelectItem>
                                                        <SelectItem value="1">{t("leavePolicy1.active")}</SelectItem>
                                                        <SelectItem value="0">{t("leavePolicy1.inactive")}</SelectItem>
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                            <Select
                                                value={leaveTypeFilter}
                                                onValueChange={(value) => setLeaveTypeFilter(value.trim())}
                                            >
                                                <SelectTrigger className="input-class text-muted h-10 w-full sm:w-[180px]">
                                                    <SelectValue placeholder={t("leavePolicy1.paid_type_label")} />
                                                </SelectTrigger>
                                                <SelectContent className="z-50">
                                                    <SelectGroup>
                                                        <SelectItem value=" ">{t("common.all")}</SelectItem>
                                                        <SelectItem value="1">{t("leavePolicy1.paid")}</SelectItem>
                                                        <SelectItem value="0">{t("leavePolicy1.unpaid")}</SelectItem>
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    }
                                    headerActions={
                                        canEditLeaveType ? (
                                            <Button
                                                type="button"
                                                onClick={handleOpenAddModal}
                                                className="shrink-0 px-2.5 sm:px-4"
                                                aria-label={t("leavePolicy1.add_leave_type")}
                                            >
                                                <Plus className="h-4 w-4" />
                                                <span className="hidden sm:inline sm:ml-2">
                                                    {t("leavePolicy1.add_leave_type")}
                                                </span>
                                            </Button>
                                        ) : null
                                    }
                                />
                            </div>
                        </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </CardContent>

            {selectedNoticeLeaveType && (
                <Dialog
                    open={noticeRulesModalOpen}
                    onOpenChange={(open) => !open && handleCloseNoticeRulesModal()}
                >
                    <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>
                                {t("leavePolicy1.view_notice_rules")} — {selectedNoticeLeaveType.leaveName}
                            </DialogTitle>
                        </DialogHeader>
                        <div className="px-6 pb-6 pt-4">
                            {(selectedNoticeLeaveType.advanceNoticeDays ?? []).length > 0 ? (
                                <div className="border border-border rounded-lg overflow-hidden">
                                    <div className="grid grid-cols-2 gap-4 bg-muted/40 px-4 py-3 text-sm font-semibold text-muted-foreground text-center">
                                        <div>{t("leavePolicy1.leave_days_label")}</div>
                                        <div>{t("leavePolicy1.apply_before_days_label")}</div>
                                    </div>
                                    <div className="divide-y divide-border">
                                        {(selectedNoticeLeaveType.advanceNoticeDays ?? []).map((rule, index) => (
                                            <div key={index} className="grid grid-cols-2 gap-4 px-4 py-3 text-sm text-center">
                                                <div>
                                                    {convertToArabicNumerals(String(rule.leaveDays), lng)}
                                                </div>
                                                <div>
                                                    {convertToArabicNumerals(String(rule.applyBeforeDays), lng)}
                                                </div>
                                             </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {t("leavePolicy1.notice_rules_required")}
                                </p>
                            )}
                        </div>
                    </DialogContent>
                </Dialog>
            )}

            <Dialog open={editModalOpen} onOpenChange={(open) => !open && handleCloseEditModal()}>
                <DialogContent
                    className="max-w-3xl max-h-[90vh] overflow-y-auto"
                    onPointerDownOutside={(e) => e.preventDefault()}
                >
                    <DialogHeader>
                        <DialogTitle>
                            {editingLeaveType !== null
                                ? t("leavePolicy1.edit_leave_type")
                                : t("leavePolicy1.add_leave_type")}
                        </DialogTitle>
                    </DialogHeader>
                    <div className="dialog-body">
                        <FormikProvider value={leaveTypeFormik}>
                            <div className="px-6 pt-5 pb-4 space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <RequiredLabel>{t("leavePolicy1.leave_name")}</RequiredLabel>
                                        <Input
                                            name="leaveName"
                                            placeholder={t("leavePolicy1.enter_leave_name")}
                                            value={leaveTypeFormik.values.leaveName}
                                            onChange={(e) => handleFieldChange("leaveName", e.target.value)}
                                            onBlur={(e) => handleFieldBlur("leaveName", e.target.value)}
                                        />
                                        <ErrorMessage name="leaveName" component="div" className="text-red-500 text-sm mt-1" />
                                    </div>
                                    <div>
                                        <RequiredLabel>{t("leavePolicy1.leave_code")}</RequiredLabel>
                                        <Input
                                            name="leaveCode"
                                            maxLength={10}
                                            placeholder={t("leavePolicy1.enter_leave_code")}
                                            value={leaveTypeFormik.values.leaveCode}
                                            onChange={(e) => {
                                                const cleaned = e.target.value
                                                    .toUpperCase()
                                                    .replace(/[^A-Z]/g, "");
                                                handleFieldChange("leaveCode", cleaned);
                                            }}
                                            onBlur={(e) => handleFieldBlur("leaveCode", e.target.value)}
                                        />
                                        <ErrorMessage name="leaveCode" component="div" className="text-red-500 text-sm mt-1" />
                                    </div>
                                    <div>
                                        <RequiredLabel>{t("leavePolicy1.paid_type_label")}</RequiredLabel>
                                        <Select
                                            value={
                                                leaveTypeFormik.values.leaveType === ""
                                                    ? ""
                                                    : String(leaveTypeFormik.values.leaveType)
                                            }
                                            onValueChange={(value) => {
                                                handleSelectFieldChange(
                                                    "leaveType",
                                                    Number(value) as CompanyLeavePaidType
                                                );
                                            }}
                                        >
                                            <SelectTrigger className="input-class">
                                                <SelectValue placeholder={t("leavePolicy1.select_paid_type")} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value={String(CompanyLeavePaidType.PAID)}>
                                                        {t("leavePolicy1.paid")}
                                                    </SelectItem>
                                                    <SelectItem value={String(CompanyLeavePaidType.UNPAID)}>
                                                        {t("leavePolicy1.unpaid")}
                                                    </SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <ErrorMessage name="leaveType" component="div" className="text-red-500 text-sm mt-1" />
                                    </div>
                                    <div>
                                        <RequiredLabel>{t("leavePolicy1.eligible_after_days")}</RequiredLabel>
                                        <Input
                                            name="eligibleAfterDays"
                                            type="number"
                                            min={0}
                                            max={732}
                                            step={1}
                                            placeholder={t("leavePolicy1.enter_eligible_after_days")}
                                            value={leaveTypeFormik.values.eligibleAfterDays}
                                            onChange={(e) => handleFieldChange("eligibleAfterDays", e.target.value)}
                                            onBlur={(e) => handleFieldBlur("eligibleAfterDays", e.target.value)}
                                        />
                                        <ErrorMessage
                                            name="eligibleAfterDays"
                                            component="div"
                                            className="text-red-500 text-sm mt-1"
                                        />
                                    </div>
                                    <div>
                                        <RequiredLabel>{t("leavePolicy1.number_of_days_per_year")}</RequiredLabel>
                                        <Input
                                            name="numberOfDaysPerYear"
                                            type="number"
                                            min={1}
                                            max={365}
                                            step={1}
                                            placeholder={t("leavePolicy1.enter_number_of_days_per_year")}
                                            value={leaveTypeFormik.values.numberOfDaysPerYear}
                                            onChange={(e) => handleFieldChange("numberOfDaysPerYear", e.target.value)}
                                            onBlur={(e) => handleFieldBlur("numberOfDaysPerYear", e.target.value)}
                                        />
                                        <ErrorMessage
                                            name="numberOfDaysPerYear"
                                            component="div"
                                            className="text-red-500 text-sm mt-1"
                                        />
                                    </div>
                                    <div>
                                        <FieldLabel>{t("leavePolicy1.carry_forward_days")}</FieldLabel>
                                        <Input
                                            name="carryForwardDays"
                                            type="number"
                                            min={0}
                                            step={1}
                                            placeholder={t("leavePolicy1.enter_carry_forward_days")}
                                            value={leaveTypeFormik.values.carryForwardDays}
                                            onChange={(e) => handleFieldChange("carryForwardDays", e.target.value)}
                                            onBlur={(e) => handleFieldBlur("carryForwardDays", e.target.value)}
                                        />
                                        <ErrorMessage
                                            name="carryForwardDays"
                                            component="div"
                                            className="text-red-500 text-sm mt-1"
                                        />
                                    </div>
                                    <div>
                                        <RequiredLabel>{t("leavePolicy1.medical_doc")}</RequiredLabel>
                                        <Select
                                            value={
                                                typeof leaveTypeFormik.values.medicalDocumentRequired === "boolean"
                                                    ? leaveTypeFormik.values.medicalDocumentRequired
                                                        ? "yes"
                                                        : "no"
                                                    : ""
                                            }
                                            onValueChange={(value) => {
                                                handleSelectFieldChange("medicalDocumentRequired", value === "yes");
                                            }}
                                        >
                                            <SelectTrigger className="input-class">
                                                <SelectValue placeholder={t("leavePolicy1.select_yes_or_no")} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value="yes">{t("common.yes")}</SelectItem>
                                                    <SelectItem value="no">{t("common.no")}</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <ErrorMessage
                                            name="medicalDocumentRequired"
                                            component="div"
                                            className="text-red-500 text-sm mt-1"
                                        />
                                    </div>
                                    <div>
                                        <RequiredLabel>{t("leavePolicy1.advance_notice")}</RequiredLabel>
                                        <Select
                                            value={
                                                typeof leaveTypeFormik.values.advanceNoticeRequired === "boolean"
                                                    ? leaveTypeFormik.values.advanceNoticeRequired
                                                        ? "yes"
                                                        : "no"
                                                    : ""
                                            }
                                            onValueChange={handleAdvanceNoticeSelectChange}
                                        >
                                            <SelectTrigger className="input-class">
                                                <SelectValue placeholder={t("leavePolicy1.select_yes_or_no")} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value="yes">{t("common.yes")}</SelectItem>
                                                    <SelectItem value="no">{t("common.no")}</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <ErrorMessage
                                            name="advanceNoticeRequired"
                                            component="div"
                                            className="text-red-500 text-sm mt-1"
                                        />
                                    </div>
                                </div>

                                {leaveTypeFormik.values.advanceNoticeRequired && (
                                    <div className="space-y-3 pb-2">
                                        <FieldLabel>{t("leavePolicy1.notice_days_heading")}</FieldLabel>
                                        {leaveTypeFormik.values.advanceNoticeDays.map((rule, index) => (
                                            <div key={index} className="flex items-start gap-2">
                                                <div className="flex-1 min-w-0">
                                                    <Input
                                                        type="text"
                                                        inputMode="decimal"
                                                        className="w-full text-md"
                                                        placeholder={t("leavePolicy1.enter_leave_days")}
                                                        value={rule.leaveDays}
                                                        onChange={(e) =>
                                                            handleUpdateNoticeRule(index, "leaveDays", e.target.value)
                                                        }
                                                    />
                                                    {savedNoticeRowErrors[index]?.leaveDays && (
                                                        <p className="text-red-500 text-sm mt-1">
                                                            {savedNoticeRowErrors[index].leaveDays}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <Input
                                                        type="number"
                                                        min={1}
                                                        max={366}
                                                        step={1}
                                                        className="w-full"
                                                        placeholder={t("leavePolicy1.enter_apply_before_days")}
                                                        value={rule.applyBeforeDays}
                                                        onChange={(e) =>
                                                            handleUpdateNoticeRule(
                                                                index,
                                                                "applyBeforeDays",
                                                                e.target.value
                                                            )
                                                        }
                                                    />
                                                    {savedNoticeRowErrors[index]?.applyBeforeDays && (
                                                        <p className="text-red-500 text-sm mt-1">
                                                            {savedNoticeRowErrors[index].applyBeforeDays}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0 mt-0.5">
                                                    {leaveTypeFormik.values.advanceNoticeDays.length === 1 ? (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            className="shrink-0"
                                                            onClick={handleAddNoticeRule}
                                                        >
                                                            <Plus className="h-4 w-4" />
                                                        </Button>
                                                    ) : (
                                                        <>
                                                            <Button
                                                                type="button"
                                                                variant="lightDanger"
                                                                size="sm"
                                                                className="shrink-0"
                                                                onClick={() => handleRemoveNoticeRule(index)}
                                                            >
                                                                <X className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                className={`shrink-0 ${index === leaveTypeFormik.values.advanceNoticeDays.length - 1 ? "" : "invisible"}`}
                                                                onClick={handleAddNoticeRule}
                                                            >
                                                                <Plus className="h-4 w-4" />
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        ))}

                                        {leaveTypeFormik.values.advanceNoticeDays.length === 0 && (
                                            <ErrorMessage
                                                name="advanceNoticeDays"
                                                component="div"
                                                className="text-red-500 text-sm mt-1"
                                            />
                                        )}
                                    </div>
                                )}
                            </div>
                            <DialogFooter className="px-6 pb-4">
                                <Button type="button" variant="outline" onClick={handleCloseEditModal} disabled={btnLoading}>
                                    {t("common.cancel")}
                                </Button>
                                <Button type="button" onClick={handleSaveLeaveType} disabled={btnLoading}>
                                    {btnLoading ? (
                                        <>
                                            <Loader className="h-4 w-4 mr-2 animate-spin" />
                                            {editingLeaveType !== null
                                                ? t("common.update")
                                                : t("leavePolicy1.add_leave_type")}
                                        </>
                                    ) : editingLeaveType !== null ? (
                                        t("common.update")
                                    ) : (
                                        t("leavePolicy1.add_leave_type")
                                    )}
                                </Button>
                            </DialogFooter>
                        </FormikProvider>
                    </div>
                </DialogContent>
            </Dialog>
        </Card>
    );
};

export default ViewLeavePolicy;
