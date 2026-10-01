"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Edit, Loader, Plus, Trash2, X } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { AdvanceDatePicker } from "@/components/ui/AdvanceDatePicker";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import {
    createLeavePolicyZodValidator,
    leavePolicyValidationSchema,
    leaveTypeValidationSchema,
} from "@/validation/companyLeavePolicyValidation";
import { handleApiError } from "@/lib/validation";
import {
    buildLeaveTypePayload,
    LEAVE_ALPHABETIC_NAME_MAX_LENGTH,
    LEAVE_CARRY_FORWARD_MAX,
    sanitizeLeaveAlphabeticNameInput,
    sanitizeNumericIntegerInput,
} from "@/utils/leavePolicyUtils";
import {
    checkLeaveYearTypeApi,
    createLeavePolicyApi,
    extractApiErrorMessage,
} from "@/actions/companyLeavePolicyAction";
import { Badge } from "@/components/ui/badge";
import Swal from "sweetalert2";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import {
    CompanyLeavePaidType,
    CompanyLeaveTypeStatus,
    CompanyLeaveYearType,
    isCompanyLeavePaid,
    LeavePolicyApplicableFor,
} from "@/components/common/company-leave-policy/companyLeavePolicyEnums";

type AdvanceNoticeDay = {
    leaveDays: number;
    applyBeforeDays: number;
};

// Form-level type that allows empty strings for in-progress entry
type AdvanceNoticeDayInput = {
    leaveDays: number | string;
    applyBeforeDays: number | string;
};

type LeaveTypeItem = {
    leaveName: string;
    leaveCode: string;
    leaveType: CompanyLeavePaidType;
    eligibleAfterDays: number;
    numberOfDaysPerYear: number;
    carryForwardDays: number;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays: AdvanceNoticeDay[];
    status: CompanyLeaveTypeStatus;
};

type PolicyFormValues = {
    policyName: string;
    applicableFor: "" | LeavePolicyApplicableFor;
    leaveYearType: "" | CompanyLeaveYearType;
    financialYearStart: Date | undefined;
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

const formatDateDDMMYYYY = (date: Date): string => {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
};

const calculateFinancialYearEnd = (start: Date): Date => {
    const end = new Date(start);
    end.setFullYear(end.getFullYear() + 1);
    end.setDate(end.getDate() - 1);
    return end;
};

const formatDateAsYmd = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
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

const mapLeaveTypeItemToFormValues = (item: LeaveTypeItem): LeaveTypeFormValues => ({
    leaveName: item.leaveName,
    leaveCode: item.leaveCode,
    leaveType: item.leaveType,
    eligibleAfterDays: item.eligibleAfterDays,
    numberOfDaysPerYear: item.numberOfDaysPerYear,
    carryForwardDays: item.carryForwardDays,
    medicalDocumentRequired: item.medicalDocumentRequired,
    advanceNoticeRequired: item.advanceNoticeRequired,
    advanceNoticeDays: item.advanceNoticeDays.map((rule) => ({ ...rule })),
});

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

const formatNoticeRulePillLabel = (
    labelTemplate: string,
    leaveDays: number,
    applyBeforeDays: number
) =>
    labelTemplate
        .replace("{{leaveDays}}", String(leaveDays))
        .replace("{{applyBeforeDays}}", String(applyBeforeDays));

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

const AddLeavePolicy = ({ t }: { t: (key: string) => string }) => {
    const { navigateTo } = useAppNavigation();
    const [btnLoading, setBtnLoading] = useState(false);
    const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
    const [leaveTypeModalOpen, setLeaveTypeModalOpen] = useState(false);
    const [editingLeaveTypeIndex, setEditingLeaveTypeIndex] = useState<number | null>(null);
    const [modalSubmitAttempted, setModalSubmitAttempted] = useState(false);
    const [noticeLeaveDaysInput, setNoticeLeaveDaysInput] = useState<string>("");
    const [noticeApplyBeforeInput, setNoticeApplyBeforeInput] = useState<string>("");
    const [noticeInputErrors, setNoticeInputErrors] = useState<{
        leaveDays?: string;
        applyBeforeDays?: string;
    }>({});
    const [savedNoticeRowErrors, setSavedNoticeRowErrors] = useState<
        Record<number, { leaveDays?: string; applyBeforeDays?: string }>
    >({});
    const advanceNoticeDaysRef = useRef<AdvanceNoticeDayInput[]>([]);
    const [yearTypeCheckLoading, setYearTypeCheckLoading] = useState(false);
    const [yearTypeChecked, setYearTypeChecked] = useState(false);
    const [yearTypeExists, setYearTypeExists] = useState(false);
    const [yearTypeConflictMessage, setYearTypeConflictMessage] = useState("");

    const policySchema = useMemo(() => leavePolicyValidationSchema(t), [t]);
    const leaveTypeSchema = useMemo(() => leaveTypeValidationSchema(t), [t]);
    const defaultLeaveTypeFormValues = useMemo(() => emptyLeaveTypeForm(), []);

    const policyFormik = useFormik<PolicyFormValues>({
        initialValues: {
            policyName: "",
            applicableFor: "",
            leaveYearType: "",
            financialYearStart: undefined,
        },
        validate: createLeavePolicyZodValidator(policySchema),
        onSubmit: () => {},
    });

    const leaveTypeFormik = useFormik<LeaveTypeFormValues>({
        initialValues: defaultLeaveTypeFormValues,
        validateOnMount: false,
        validateOnBlur: false,
        validateOnChange: false,
        validate: createLeavePolicyZodValidator(leaveTypeSchema),
        onSubmit: () => {},
    });

    const financialYearEnd = useMemo(() => {
        if (policyFormik.values.leaveYearType !== CompanyLeaveYearType.FINANCIAL || !policyFormik.values.financialYearStart) {
            return "";
        }
        return formatDateDDMMYYYY(calculateFinancialYearEnd(policyFormik.values.financialYearStart));
    }, [policyFormik.values.leaveYearType, policyFormik.values.financialYearStart]);

    const showFinancialDatePickers =
        yearTypeChecked &&
        !yearTypeCheckLoading &&
        !yearTypeExists &&
        policyFormik.values.leaveYearType === CompanyLeaveYearType.FINANCIAL;

    const canAddLeaveType = useMemo(() => {
        const leaveYearType = policyFormik.values.leaveYearType;
        if (!leaveYearType || ![CompanyLeaveYearType.CALENDAR, CompanyLeaveYearType.FINANCIAL, CompanyLeaveYearType.ANNIVERSARY].includes(leaveYearType as CompanyLeaveYearType)) {
            return false;
        }
        if (!policyFormik.values.applicableFor) return false;
        if (yearTypeCheckLoading) return false;
        if (!yearTypeChecked) return false;
        if (yearTypeExists) return false;
        return true;
    }, [
        policyFormik.values.leaveYearType,
        policyFormik.values.applicableFor,
        yearTypeCheckLoading,
        yearTypeChecked,
        yearTypeExists,
    ]);

    const resetYearTypeCheck = useCallback(() => {
        setYearTypeChecked(false);
        setYearTypeExists(false);
        setYearTypeConflictMessage("");
    }, []);

    const checkLeaveYearType = useCallback(async (
        leaveYearType: CompanyLeaveYearType,
        applicableFor: LeavePolicyApplicableFor
    ) => {
        setYearTypeCheckLoading(true);
        resetYearTypeCheck();
        try {
            const response = await checkLeaveYearTypeApi(leaveYearType, applicableFor);
            if (response?.status === 2) {
                handleApiError(response);
                return;
            }
            const exists = response?.data?.exists === true;
            setYearTypeExists(exists);
            setYearTypeConflictMessage(exists ? response?.data?.message || "" : "");
            if (exists) {
                policyFormik.setFieldValue("financialYearStart", undefined);
            }
        } finally {
            setYearTypeCheckLoading(false);
            setYearTypeChecked(true);
        }
    }, [policyFormik, resetYearTypeCheck]);

    const yearTypeExistsMessage = yearTypeConflictMessage || t("leavePolicy1.year_type_already_exists");

    const resetLeaveTypeForm = useCallback(() => {
        const empty = emptyLeaveTypeForm();
        advanceNoticeDaysRef.current = [];
        leaveTypeFormik.resetForm({
            values: empty,
            touched: {},
            errors: {},
        });
        setNoticeLeaveDaysInput("");
        setNoticeApplyBeforeInput("");
        setNoticeInputErrors({});
        setSavedNoticeRowErrors({});
        setModalSubmitAttempted(false);
        setEditingLeaveTypeIndex(null);
    }, [leaveTypeFormik]);

    const handleCloseModal = () => {
        setLeaveTypeModalOpen(false);
        resetLeaveTypeForm();
    };

    useHeadlessDialogEscapeClose(leaveTypeModalOpen, handleCloseModal);

    const getLocalLeaveTypeDuplicateErrors = (
        values: LeaveTypeFormValues,
        editingIndex: number | null
    ): { leaveName?: string; leaveCode?: string } => {
        const errors: { leaveName?: string; leaveCode?: string } = {};
        const normalizedName = values.leaveName.trim().toLowerCase();
        const normalizedCode = values.leaveCode.trim().toUpperCase();

        leaveTypes.forEach((item, index) => {
            if (editingIndex !== null && index === editingIndex) return;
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
        const duplicateErrors = getLocalLeaveTypeDuplicateErrors(values, editingLeaveTypeIndex);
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
        const duplicateErrors = getLocalLeaveTypeDuplicateErrors(values, editingLeaveTypeIndex);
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
            setNoticeInputErrors({});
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

    const handleOpenAddModal = () => {
        if (!canAddLeaveType) return;
        resetLeaveTypeForm();
        setLeaveTypeModalOpen(true);
    };

    const handleOpenEditModal = (index: number) => {
        const item = leaveTypes[index];
        if (!item) return;

        const values = mapLeaveTypeItemToFormValues(item);
        setEditingLeaveTypeIndex(index);
        setModalSubmitAttempted(false);
        setNoticeLeaveDaysInput("");
        setNoticeApplyBeforeInput("");
        setNoticeInputErrors({});
        setSavedNoticeRowErrors({});
        advanceNoticeDaysRef.current = cloneAdvanceNoticeDays(values.advanceNoticeDays);
        leaveTypeFormik.resetForm({
            values,
            touched: {},
            errors: {},
        });
        setLeaveTypeModalOpen(true);
    };

    const handleDeleteLeaveType = async (index: number) => {
        const confirmed = await Swal.fire({
            title: t("leavePolicy1.delete_leave_type_confirm"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
        });
        if (confirmed.isConfirmed) {
            setLeaveTypes((prev) => prev.filter((_, i) => i !== index));
        }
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

    const buildLeaveTypeItem = (values: LeaveTypeFormValues): LeaveTypeItem => ({
        ...buildLeaveTypePayload(values),
        status: CompanyLeaveTypeStatus.ACTIVE,
    });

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

        // Validate leaveDays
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

    const handleSaveLeaveType = async () => {
        setModalSubmitAttempted(true);
        const errors = await leaveTypeFormik.validateForm();
        const duplicateErrors = getLocalLeaveTypeDuplicateErrors(
            leaveTypeFormik.values,
            editingLeaveTypeIndex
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

        const newItem = buildLeaveTypeItem(leaveTypeFormik.values);
        if (editingLeaveTypeIndex !== null) {
            setLeaveTypes((prev) =>
                prev.map((item, index) =>
                    index === editingLeaveTypeIndex
                        ? { ...newItem, status: item.status }
                        : item
                )
            );
        } else {
            setLeaveTypes((prev) => [...prev, newItem]);
        }
        handleCloseModal();
    };

    const createPolicyMutation = useMutation(createLeavePolicyApi);

    const handleSavePolicy = async () => {
        if (yearTypeExists) {
            toast.error(yearTypeExistsMessage);
            return;
        }

        const errors = await policyFormik.validateForm();
        if (Object.keys(errors).length > 0) {
            policyFormik.setTouched(
                Object.keys(errors).reduce((acc, key) => ({ ...acc, [key]: true }), {})
            );
            return;
        }

        if (leaveTypes.length === 0) {
            toast.error(t("leavePolicy1.at_least_one_leave_type"));
            return;
        }

        const confirmed = await Swal.fire({
            title: t("leavePolicy1.confirm_create_title"),
            text: t("leavePolicy1.confirm_create_message"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("leavePolicy1.confirm_yes"),
            cancelButtonText: t("leavePolicy1.confirm_no"),
        });

        if (!confirmed.isConfirmed) return;

        try {
            setBtnLoading(true);
            const policyPayload = {
                policyName: policyFormik.values.policyName.trim(),
                applicableFor: policyFormik.values.applicableFor as LeavePolicyApplicableFor,
                leaveYearType: policyFormik.values.leaveYearType as CompanyLeaveYearType,
                ...(policyFormik.values.leaveYearType === CompanyLeaveYearType.FINANCIAL && policyFormik.values.financialYearStart
                    ? { financialYearStart: formatDateAsYmd(policyFormik.values.financialYearStart) }
                    : {}),
                leaveTypes: leaveTypes.map(({ status: _status, ...leaveTypePayload }) => leaveTypePayload),
            };

            const policyResponse = await createPolicyMutation.mutateAsync(policyPayload);
            if (policyResponse.status === 2) {
                const message =
                    await extractApiErrorMessage(policyResponse) || t("leavePolicy1.something_went_wrong");
                toast.error(message);
                return;
            }

            toast.success(t("leavePolicy1.policy_created"));
            navigateTo("leave-policy/list");
        } catch (error: any) {
            const message =
                await extractApiErrorMessage(error) ||
                error?.message ||
                t("leavePolicy1.something_went_wrong");
            toast.error(message);
        } finally {
            setBtnLoading(false);
        }
    };

    return (
        <FormikProvider value={policyFormik}>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                    <h2 className="text-lg font-semibold">{t("leavePolicy1.add_leave_policy")}</h2>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => navigateTo("leave-policy/list")}
                    >
                        <ArrowLeft className="h-4 w-4 mr-1" />
                        {t("general_module.back")}
                    </Button>
                </CardHeader>
                <CardContent className="pt-6">
                    <div className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-amber-800">
                        {t("leavePolicy1.cannot_edit_delete_warning")}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <RequiredLabel>{t("leavePolicy1.policy_name")}</RequiredLabel>
                            <Input
                                name="policyName"
                                className="text-md"
                                autoComplete="off"
                                maxLength={LEAVE_ALPHABETIC_NAME_MAX_LENGTH}
                                placeholder={t("leavePolicy1.enter_policy_name")}
                                value={policyFormik.values.policyName}
                                onChange={(e) => {
                                    const cleaned = sanitizeLeaveAlphabeticNameInput(e.target.value);
                                    void policyFormik.setFieldValue("policyName", cleaned, false);
                                    if (policyFormik.errors.policyName) {
                                        policyFormik.setFieldError("policyName", undefined);
                                    }
                                }}
                                onBlur={async () => {
                                    policyFormik.setFieldTouched("policyName", true, false);
                                    const schemaErrors = await createLeavePolicyZodValidator(policySchema)(
                                        policyFormik.values as Record<string, unknown>
                                    );
                                    if (schemaErrors.policyName) {
                                        policyFormik.setFieldError("policyName", schemaErrors.policyName);
                                    } else {
                                        policyFormik.setFieldError("policyName", undefined);
                                    }
                                }}
                            />
                            <ErrorMessage name="policyName" component="div" className="text-red-500 text-sm mt-1" />
                        </div>

                        <div>
                            <RequiredLabel>{t("leavePolicy1.applicable_for")}</RequiredLabel>
                            <Select
                                value={policyFormik.values.applicableFor === "" ? "" : String(policyFormik.values.applicableFor)}
                                disabled={yearTypeCheckLoading}
                                onValueChange={async (value) => {
                                    const applicableFor = Number(value) as LeavePolicyApplicableFor;
                                    await policyFormik.setFieldValue("applicableFor", applicableFor, true);
                                    policyFormik.setFieldTouched("applicableFor", true, false);
                                    resetYearTypeCheck();
                                    const leaveYearType = policyFormik.values.leaveYearType;
                                    if (leaveYearType) {
                                        await checkLeaveYearType(leaveYearType, applicableFor);
                                    }
                                }}
                            >
                                <SelectTrigger className="input-class text-md">
                                    <SelectValue placeholder={t("leavePolicy1.select_applicable_for")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value={String(LeavePolicyApplicableFor.GUARD)}>{t("leavePolicy1.applicable_for_guard")}</SelectItem>
                                        <SelectItem value={String(LeavePolicyApplicableFor.SITE)}>{t("leavePolicy1.applicable_for_site")}</SelectItem>
                                        <SelectItem value={String(LeavePolicyApplicableFor.BOTH)}>{t("leavePolicy1.applicable_for_both")}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                            <ErrorMessage name="applicableFor" component="div" className="text-red-500 text-sm mt-1" />
                        </div>

                        <div>
                            <RequiredLabel>{t("leavePolicy1.leave_year_type")}</RequiredLabel>
                            <Select
                                value={policyFormik.values.leaveYearType === "" ? "" : String(policyFormik.values.leaveYearType)}
                                disabled={yearTypeCheckLoading}
                                onValueChange={async (value) => {
                                    const leaveYearType = Number(value) as CompanyLeaveYearType;
                                    await policyFormik.setFieldValue("leaveYearType", leaveYearType, true);
                                    policyFormik.setFieldValue("financialYearStart", undefined);
                                    policyFormik.setFieldTouched("leaveYearType", true, false);
                                    resetYearTypeCheck();
                                    const applicableFor = policyFormik.values.applicableFor;
                                    if (applicableFor) {
                                        await checkLeaveYearType(leaveYearType, applicableFor);
                                    }
                                }}
                            >
                                <SelectTrigger className="input-class text-md">
                                    {yearTypeCheckLoading ? (
                                        <span className="flex items-center gap-2 text-muted-foreground">
                                            {t("common.loading") || "Loading..."}
                                        </span>
                                    ) : (
                                        <SelectValue placeholder={t("leavePolicy1.select_year_type")} />
                                    )}
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value={String(CompanyLeaveYearType.CALENDAR)}>{t("leavePolicy1.calendar_year")}</SelectItem>
                                        <SelectItem value={String(CompanyLeaveYearType.FINANCIAL)}>{t("leavePolicy1.financial_year")}</SelectItem>
                                        <SelectItem value={String(CompanyLeaveYearType.ANNIVERSARY)}>{t("leavePolicy1.anniversary")}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                            <ErrorMessage name="leaveYearType" component="div" className="text-red-500 text-sm mt-1" />
                            {yearTypeChecked && yearTypeExists && (
                                <p className="text-red-500 text-sm mt-1">
                                    {yearTypeExistsMessage}
                                </p>
                            )}
                        </div>

                        {showFinancialDatePickers && (
                            <>
                                <div>
                                    <FieldLabel>{t("leavePolicy1.financial_year_start")}</FieldLabel>
                                    <div className="[&_input]:text-md">
                                        <AdvanceDatePicker
                                            date={policyFormik.values.financialYearStart}
                                            minDate={new Date(new Date().getFullYear(), 0, 1)}
                                            onDateChange={(date) =>
                                                policyFormik.setFieldValue("financialYearStart", date)
                                            }
                                        />
                                    </div>
                                    <ErrorMessage
                                        name="financialYearStart"
                                        component="div"
                                        className="text-red-500 text-sm mt-1"
                                    />
                                </div>
                                {policyFormik.values.financialYearStart && (
                                    <div>
                                        <FieldLabel>{t("leavePolicy1.financial_year_end")}</FieldLabel>
                                        <Input className="text-md" value={financialYearEnd} disabled readOnly />
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    <div className="my-6 border-t border-border" />

                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold">{t("leavePolicy1.leave_types")}</h3>
                        <Button type="button" onClick={handleOpenAddModal} disabled={!canAddLeaveType}>
                            <Plus className="h-4 w-4 mr-1" />
                            {t("leavePolicy1.add_leave_type")}
                        </Button>
                    </div>

                    {leaveTypes.length > 0 && (
                        <div className="space-y-4 mb-4">
                            {leaveTypes.map((item, index) => (
                                <div
                                    key={`${item.leaveCode}-${index}`}
                                    className="border rounded-lg p-4 flex flex-col gap-3"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-semibold">{item.leaveName}</span>
                                            <Badge
                                                variant="lightSecondary"
                                                className="font-mono text-xs"
                                            >
                                                {item.leaveCode}
                                            </Badge>
                                            <Badge
                                                variant={
                                                    isCompanyLeavePaid(item.leaveType)
                                                        ? "lightSuccess"
                                                        : "lightDanger"
                                                }
                                            >
                                                {isCompanyLeavePaid(item.leaveType)
                                                    ? t("leavePolicy1.paid")
                                                    : t("leavePolicy1.unpaid")}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <TooltipProvider>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            size="icon-sm"
                                                            variant="lightSecondary"
                                                            onClick={() => handleOpenEditModal(index)}
                                                        >
                                                            <Edit size={18} />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                        <p>{t("leavePolicy1.edit_leave_type")}</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            </TooltipProvider>
                                            <TooltipProvider>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            size="icon-sm"
                                                            variant="lightDanger"
                                                            onClick={() => handleDeleteLeaveType(index)}
                                                        >
                                                            <Trash2 size={18} />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                        <p>{t("common.delete")}</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            </TooltipProvider>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-sm">
                                        <div>
                                            <span className="text-muted-foreground block">
                                                {t("leavePolicy1.number_of_days_per_year")}
                                            </span>
                                            <span className="font-medium">{item.numberOfDaysPerYear}</span>
                                        </div>
                                        <div>
                                            <span className="text-muted-foreground block">
                                                {t("leavePolicy1.eligible_after_days")}
                                            </span>
                                            <span className="font-medium">{item.eligibleAfterDays}</span>
                                        </div>
                                        <div>
                                            <span className="text-muted-foreground block">
                                                {t("leavePolicy1.carry_forward_days")}
                                            </span>
                                            <span className="font-medium">{item.carryForwardDays}</span>
                                        </div>
                                        <div>
                                            <span className="text-muted-foreground block">
                                                {t("leavePolicy1.medical_doc")}
                                            </span>
                                            <span className="font-medium">
                                                {item.medicalDocumentRequired
                                                    ? t("common.yes")
                                                    : t("common.no")}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-muted-foreground block">
                                                {t("leavePolicy1.advance_notice")}
                                            </span>
                                            <span className="font-medium">
                                                {item.advanceNoticeRequired
                                                    ? t("common.yes")
                                                    : t("common.no")}
                                            </span>
                                        </div>
                                    </div>
                                    {item.advanceNoticeRequired && item.advanceNoticeDays.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                            <span
                                                className="text-sm"
                                                style={{ color: "var(--color-text-secondary)" }}
                                            >
                                                {t("leavePolicy1.notice_rules_label")}
                                            </span>
                                            <div className="inline-flex flex-wrap gap-1.5">
                                                {item.advanceNoticeDays.map((rule, ruleIndex) => (
                                                    <Badge
                                                        key={ruleIndex}
                                                        variant="lightWarning"
                                                        className="text-xs border-yellow-500/30 bg-yellow-500/20 text-yellow-700"
                                                    >
                                                        {formatNoticeRulePillLabel(
                                                            t("leavePolicy1.notice_rule_pill"),
                                                            rule.leaveDays,
                                                            rule.applyBeforeDays
                                                        )}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="mt-6">
                        <Button type="button" onClick={handleSavePolicy} disabled={btnLoading || yearTypeExists || yearTypeCheckLoading || leaveTypes.length === 0}>
                            {btnLoading ? (
                                <>
                                    <Loader className="h-4 w-4 mr-2 animate-spin" />
                                    {t("leavePolicy1.save_policy")}
                                </>
                            ) : (
                                t("leavePolicy1.save_policy")
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={leaveTypeModalOpen} onOpenChange={(open) => !open && handleCloseModal()}>
                <DialogContent
                    className="max-w-3xl max-h-[90vh] overflow-y-auto"
                    onPointerDownOutside={(e) => e.preventDefault()}
                >
                    <DialogHeader>
                        <DialogTitle>
                            {editingLeaveTypeIndex !== null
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
                                            className="text-md"
                                            maxLength={LEAVE_ALPHABETIC_NAME_MAX_LENGTH}
                                            placeholder={t("leavePolicy1.enter_leave_name")}
                                            value={leaveTypeFormik.values.leaveName}
                                            onChange={(e) =>
                                                handleFieldChange(
                                                    "leaveName",
                                                    sanitizeLeaveAlphabeticNameInput(e.target.value)
                                                )
                                            }
                                            onBlur={(e) =>
                                                handleFieldBlur(
                                                    "leaveName",
                                                    sanitizeLeaveAlphabeticNameInput(e.target.value)
                                                )
                                            }
                                        />
                                        <ErrorMessage name="leaveName" component="div" className="text-red-500 text-sm mt-1" />
                                    </div>
                                    <div>
                                        <RequiredLabel>{t("leavePolicy1.leave_code")}</RequiredLabel>
                                        <Input
                                            name="leaveCode"
                                            className="text-md"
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
                                            <SelectTrigger className="input-class text-md">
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
                                            className="text-md"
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
                                            className="text-md"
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
                                            className="text-md"
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={String(LEAVE_CARRY_FORWARD_MAX).length}
                                            placeholder={t("leavePolicy1.enter_carry_forward_days")}
                                            value={leaveTypeFormik.values.carryForwardDays}
                                            onChange={(e) =>
                                                handleFieldChange(
                                                    "carryForwardDays",
                                                    sanitizeNumericIntegerInput(e.target.value)
                                                )
                                            }
                                            onBlur={(e) =>
                                                handleFieldBlur(
                                                    "carryForwardDays",
                                                    sanitizeNumericIntegerInput(e.target.value)
                                                )
                                            }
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
                                            <SelectTrigger className="input-class text-md">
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
                                            <SelectTrigger className="input-class text-md">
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
                                                        className="w-full text-md"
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
                                                {/* Buttons container with reserved space for all possible buttons */}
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
                                <Button type="button" variant="outline" onClick={handleCloseModal}>
                                    {t("common.cancel")}
                                </Button>
                                <Button type="button" onClick={handleSaveLeaveType}>
                                    {editingLeaveTypeIndex !== null ? t("common.update") : t("leavePolicy1.add_leave_type")}
                                </Button>
                            </DialogFooter>
                        </FormikProvider>
                    </div>
                </DialogContent>
            </Dialog>
        </FormikProvider>
    );
};

export default AddLeavePolicy;
