"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCallback, useMemo, useState } from "react";
import { useFormik, FormikProvider, ErrorMessage } from "formik";
import { useMutation } from "react-query";
import { toast } from "react-toastify";
import { ArrowLeft, Loader, Plus, X } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
import { createZodValidator, handleApiError } from "@/lib/validation";
import {
    createLeavePolicyApi,
    createLeaveTypeApi,
    CreateLeaveTypePayload,
} from "@/actions/leavePolicyV2Action";
import {
    leavePolicyValidationSchema,
    leaveTypeValidationSchema,
} from "@/validation/leavePolicyV2Validation";
import Divider from "@/components/ui/divider";
import { Badge } from "@/components/ui/badge";
import Swal from "sweetalert2";
import { Label } from "@/components/ui/label";

type AdvanceNoticeDay = {
    leaveDays: number;
    applyBeforeDays: number;
};

type LeaveTypeItem = {
    leaveName: string;
    leaveCode: string;
    paidType: "paid" | "unpaid";
    eligibleAfterMonths: number;
    daysPerYear: number;
    carryForwardDays: number;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays: AdvanceNoticeDay[];
};

type PolicyFormValues = {
    policyName: string;
    leaveYearType: "" | "calendar" | "financial" | "anniversary";
    financialYearStart: Date | undefined;
};

type LeaveTypeFormValues = {
    leaveName: string;
    leaveCode: string;
    paidType: "" | "paid" | "unpaid";
    eligibleAfterMonths: number | string;
    daysPerYear: number | string;
    carryForwardDays: number | string;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays: AdvanceNoticeDay[];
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
    paidType: "",
    eligibleAfterMonths: 0,
    daysPerYear: 0.5,
    carryForwardDays: 0,
    medicalDocumentRequired: false,
    advanceNoticeRequired: false,
    advanceNoticeDays: [],
});

const AddLeavePolicy = ({ t }: { t: (key: string) => string }) => {
    const { navigateTo } = useAppNavigation();
    const [btnLoading, setBtnLoading] = useState(false);
    const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
    const [showLeaveTypeForm, setShowLeaveTypeForm] = useState(false);
    const [noticeLeaveDaysInput, setNoticeLeaveDaysInput] = useState<string>("");
    const [noticeApplyBeforeInput, setNoticeApplyBeforeInput] = useState<string>("");

    const policySchema = useMemo(() => leavePolicyValidationSchema(t), [t]);
    const leaveTypeSchema = useMemo(() => leaveTypeValidationSchema(t), [t]);

    const policyFormik = useFormik<PolicyFormValues>({
        initialValues: {
            policyName: "",
            leaveYearType: "",
            financialYearStart: undefined,
        },
        validate: createZodValidator(policySchema),
        onSubmit: () => {},
    });

    const leaveTypeFormik = useFormik<LeaveTypeFormValues>({
        initialValues: emptyLeaveTypeForm(),
        enableReinitialize: true,
        validate: createZodValidator(leaveTypeSchema),
        onSubmit: () => {},
    });

    const financialYearEnd = useMemo(() => {
        if (policyFormik.values.leaveYearType !== "financial" || !policyFormik.values.financialYearStart) {
            return "";
        }
        return formatDateDDMMYYYY(calculateFinancialYearEnd(policyFormik.values.financialYearStart));
    }, [policyFormik.values.leaveYearType, policyFormik.values.financialYearStart]);

    const resetLeaveTypeForm = useCallback(() => {
        leaveTypeFormik.resetForm({ values: emptyLeaveTypeForm() });
        setNoticeLeaveDaysInput("");
        setNoticeApplyBeforeInput("");
    }, [leaveTypeFormik]);

    const handleAddNoticeRule = () => {
        const leaveDays = parseFloat(noticeLeaveDaysInput);
        const applyBeforeDays = parseInt(noticeApplyBeforeInput, 10);

        if (isNaN(leaveDays) || leaveDays < 0.5) {
            toast.error(t("leavePolicy1.days_per_year_min"));
            return;
        }
        if (isNaN(applyBeforeDays) || applyBeforeDays < 1 || !Number.isInteger(applyBeforeDays)) {
            toast.error(t("leavePolicy1.apply_before_days_label"));
            return;
        }

        const updated = [
            ...leaveTypeFormik.values.advanceNoticeDays,
            { leaveDays, applyBeforeDays },
        ];
        leaveTypeFormik.setFieldValue("advanceNoticeDays", updated);
        setNoticeLeaveDaysInput("");
        setNoticeApplyBeforeInput("");
    };

    const handleRemoveNoticeRule = (index: number) => {
        const updated = leaveTypeFormik.values.advanceNoticeDays.filter((_, i) => i !== index);
        leaveTypeFormik.setFieldValue("advanceNoticeDays", updated);
    };

    const handleUpdateNoticeRule = (
        index: number,
        field: "leaveDays" | "applyBeforeDays",
        value: string
    ) => {
        const updated = [...leaveTypeFormik.values.advanceNoticeDays];
        const numericValue = field === "leaveDays" ? parseFloat(value) : parseInt(value, 10);
        updated[index] = { ...updated[index], [field]: isNaN(numericValue) ? 0 : numericValue };
        leaveTypeFormik.setFieldValue("advanceNoticeDays", updated);
    };

    const handleAddLeaveType = async () => {
        const errors = await leaveTypeFormik.validateForm();
        if (Object.keys(errors).length > 0) {
            leaveTypeFormik.setTouched(
                Object.keys(errors).reduce((acc, key) => ({ ...acc, [key]: true }), {})
            );
            return;
        }

        const values = leaveTypeFormik.values;
        const newItem: LeaveTypeItem = {
            leaveName: values.leaveName.trim(),
            leaveCode: values.leaveCode.trim().toUpperCase(),
            paidType: values.paidType as "paid" | "unpaid",
            eligibleAfterMonths: Number(values.eligibleAfterMonths),
            daysPerYear: Number(values.daysPerYear),
            carryForwardDays: Number(values.carryForwardDays),
            medicalDocumentRequired: values.medicalDocumentRequired,
            advanceNoticeRequired: values.advanceNoticeRequired,
            advanceNoticeDays: values.advanceNoticeRequired ? values.advanceNoticeDays : [],
        };

        setLeaveTypes((prev) => [...prev, newItem]);
        setShowLeaveTypeForm(false);
        resetLeaveTypeForm();
    };

    const handleRemoveLeaveType = (index: number) => {
        setLeaveTypes((prev) => prev.filter((_, i) => i !== index));
    };

    const createPolicyMutation = useMutation(createLeavePolicyApi);
    const createLeaveTypeMutation = useMutation(createLeaveTypeApi);

    const handleSavePolicy = async () => {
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
            const policyPayload: {
                policyName: string;
                leaveYearType: "calendar" | "financial" | "anniversary";
                financialYearStart?: string;
            } = {
                policyName: policyFormik.values.policyName.trim(),
                leaveYearType: policyFormik.values.leaveYearType as "calendar" | "financial" | "anniversary",
            };

            if (policyFormik.values.leaveYearType === "financial" && policyFormik.values.financialYearStart) {
                policyPayload.financialYearStart = formatDateAsYmd(policyFormik.values.financialYearStart);
            }

            const policyResponse = await createPolicyMutation.mutateAsync(policyPayload);
            if (policyResponse.status === 2) {
                handleApiError(policyResponse);
                return;
            }

            const policyId = policyResponse.data?._id || policyResponse.data?.id;
            if (!policyId) {
                toast.error(t("leavePolicy1.something_went_wrong"));
                return;
            }

            for (const leaveType of leaveTypes) {
                const typePayload: CreateLeaveTypePayload = {
                    policyId,
                    leaveName: leaveType.leaveName,
                    leaveCode: leaveType.leaveCode,
                    paidType: leaveType.paidType,
                    eligibleAfterMonths: leaveType.eligibleAfterMonths,
                    daysPerYear: leaveType.daysPerYear,
                    carryForwardDays: leaveType.carryForwardDays,
                    medicalDocumentRequired: leaveType.medicalDocumentRequired,
                    advanceNoticeRequired: leaveType.advanceNoticeRequired,
                    advanceNoticeDays: leaveType.advanceNoticeRequired ? leaveType.advanceNoticeDays : [],
                };

                const typeResponse = await createLeaveTypeMutation.mutateAsync(typePayload);
                if (typeResponse.status === 2) {
                    handleApiError(typeResponse);
                    return;
                }
            }

            toast.success(t("leavePolicy1.policy_created"));
            navigateTo("leave1/list");
        } catch (error: any) {
            toast.error(error?.message || t("leavePolicy1.something_went_wrong"));
        } finally {
            setBtnLoading(false);
        }
    };

    return (
        <FormikProvider value={policyFormik}>
            <Card>
                <CardHeader className="flex flex-row items-center gap-3 border-b pb-4">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => navigateTo("leave1/list")}
                    >
                        <ArrowLeft className="h-4 w-4 mr-1" />
                        {t("general_module.back")}
                    </Button>
                    <h2 className="text-lg font-semibold">{t("leavePolicy1.add_leave_policy")}</h2>
                </CardHeader>
                <CardContent className="pt-6">
                    <div className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-amber-800">
                        {t("leavePolicy1.cannot_edit_delete_warning")}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <Label>{t("leavePolicy1.policy_name")}</Label>
                            <Input
                                name="policyName"
                                placeholder={t("leavePolicy1.enter_policy_name")}
                                value={policyFormik.values.policyName}
                                onChange={policyFormik.handleChange}
                                onBlur={policyFormik.handleBlur}
                            />
                            <ErrorMessage name="policyName" component="div" className="text-red-500 text-sm mt-1" />
                        </div>

                        <div>
                            <Label>{t("leavePolicy1.leave_year_type")}</Label>
                            <Select
                                value={policyFormik.values.leaveYearType}
                                onValueChange={(value) => {
                                    policyFormik.setFieldValue("leaveYearType", value);
                                    if (value !== "financial") {
                                        policyFormik.setFieldValue("financialYearStart", undefined);
                                    }
                                }}
                            >
                                <SelectTrigger className="input-class">
                                    <SelectValue placeholder={t("leavePolicy1.leave_year_type")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="calendar">{t("leavePolicy1.calendar_year")}</SelectItem>
                                        <SelectItem value="financial">{t("leavePolicy1.financial_year")}</SelectItem>
                                        <SelectItem value="anniversary">{t("leavePolicy1.anniversary")}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                            <ErrorMessage name="leaveYearType" component="div" className="text-red-500 text-sm mt-1" />
                        </div>

                        {policyFormik.values.leaveYearType === "financial" && (
                            <>
                                <div>
                                    <Label>{t("leavePolicy1.financial_year_start")}</Label>
                                    <AdvanceDatePicker
                                        date={policyFormik.values.financialYearStart}
                                        onDateChange={(date) =>
                                            policyFormik.setFieldValue("financialYearStart", date)
                                        }
                                    />
                                    <ErrorMessage
                                        name="financialYearStart"
                                        component="div"
                                        className="text-red-500 text-sm mt-1"
                                    />
                                </div>
                                <div>
                                    <Label>{t("leavePolicy1.financial_year_end")}</Label>
                                    <Input value={financialYearEnd} disabled readOnly />
                                </div>
                            </>
                        )}
                    </div>

                    <Divider dividerText={t("leavePolicy1.leave_types")} />

                    {leaveTypes.length > 0 && (
                        <div className="space-y-3 mb-4">
                            {leaveTypes.map((item, index) => (
                                <div
                                    key={`${item.leaveCode}-${index}`}
                                    className="border rounded-lg p-4 flex flex-col gap-2"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge variant="outline">{item.leaveCode}</Badge>
                                            <span className="font-medium">{item.leaveName}</span>
                                            <Badge variant={item.paidType === "paid" ? "success" : "secondary"}>
                                                {item.paidType === "paid"
                                                    ? t("leavePolicy1.paid")
                                                    : t("leavePolicy1.unpaid")}
                                            </Badge>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="lightDanger"
                                            size="sm"
                                            onClick={() => handleRemoveLeaveType(index)}
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <div className="text-sm text-muted-foreground">
                                        {t("leavePolicy1.days_per_year")}: {item.daysPerYear} |{" "}
                                        {t("leavePolicy1.carry_forward_days")}: {item.carryForwardDays}
                                    </div>
                                    {item.advanceNoticeRequired && item.advanceNoticeDays.length > 0 && (
                                        <div className="flex flex-wrap gap-2">
                                            {item.advanceNoticeDays.map((rule, ruleIndex) => (
                                                <Badge key={ruleIndex} variant="outline">
                                                    {rule.leaveDays}d / {rule.applyBeforeDays}d
                                                </Badge>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {!showLeaveTypeForm ? (
                        <Button type="button" variant="outline" onClick={() => setShowLeaveTypeForm(true)}>
                            <Plus className="h-4 w-4 mr-1" />
                            {t("leavePolicy1.add_leave_type")}
                        </Button>
                    ) : (
                        <FormikProvider value={leaveTypeFormik}>
                            <div className="border rounded-lg p-4 space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <Label>{t("leavePolicy1.leave_name")}</Label>
                                        <Input
                                            name="leaveName"
                                            value={leaveTypeFormik.values.leaveName}
                                            onChange={leaveTypeFormik.handleChange}
                                            onBlur={leaveTypeFormik.handleBlur}
                                        />
                                        <ErrorMessage name="leaveName" component="div" className="text-red-500 text-sm mt-1" />
                                    </div>
                                    <div>
                                        <Label>{t("leavePolicy1.leave_code")}</Label>
                                        <Input
                                            name="leaveCode"
                                            maxLength={10}
                                            value={leaveTypeFormik.values.leaveCode}
                                            onChange={(e) => {
                                                const cleaned = e.target.value
                                                    .toUpperCase()
                                                    .replace(/[^A-Z]/g, "");
                                                leaveTypeFormik.setFieldValue("leaveCode", cleaned);
                                            }}
                                            onBlur={leaveTypeFormik.handleBlur}
                                        />
                                        <ErrorMessage name="leaveCode" component="div" className="text-red-500 text-sm mt-1" />
                                    </div>
                                    <div>
                                        <Label>{t("leavePolicy1.paid_type_label")}</Label>
                                        <Select
                                            value={leaveTypeFormik.values.paidType}
                                            onValueChange={(value) =>
                                                leaveTypeFormik.setFieldValue("paidType", value)
                                            }
                                        >
                                            <SelectTrigger className="input-class">
                                                <SelectValue placeholder={t("leavePolicy1.paid_type_required")} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value="paid">{t("leavePolicy1.paid")}</SelectItem>
                                                    <SelectItem value="unpaid">{t("leavePolicy1.unpaid")}</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <ErrorMessage name="paidType" component="div" className="text-red-500 text-sm mt-1" />
                                    </div>
                                    <div>
                                        <Label>{t("leavePolicy1.eligible_after_months")}</Label>
                                        <Input
                                            name="eligibleAfterMonths"
                                            type="number"
                                            min={0}
                                            step={1}
                                            value={leaveTypeFormik.values.eligibleAfterMonths}
                                            onChange={leaveTypeFormik.handleChange}
                                            onBlur={leaveTypeFormik.handleBlur}
                                        />
                                        <ErrorMessage
                                            name="eligibleAfterMonths"
                                            component="div"
                                            className="text-red-500 text-sm mt-1"
                                        />
                                    </div>
                                    <div>
                                        <Label>{t("leavePolicy1.days_per_year")}</Label>
                                        <Input
                                            name="daysPerYear"
                                            type="number"
                                            min={0.5}
                                            step={0.5}
                                            value={leaveTypeFormik.values.daysPerYear}
                                            onChange={leaveTypeFormik.handleChange}
                                            onBlur={leaveTypeFormik.handleBlur}
                                        />
                                        <ErrorMessage name="daysPerYear" component="div" className="text-red-500 text-sm mt-1" />
                                    </div>
                                    <div>
                                        <Label>{t("leavePolicy1.carry_forward_days")}</Label>
                                        <Input
                                            name="carryForwardDays"
                                            type="number"
                                            min={0}
                                            step={1}
                                            value={leaveTypeFormik.values.carryForwardDays}
                                            onChange={leaveTypeFormik.handleChange}
                                            onBlur={leaveTypeFormik.handleBlur}
                                        />
                                        <ErrorMessage
                                            name="carryForwardDays"
                                            component="div"
                                            className="text-red-500 text-sm mt-1"
                                        />
                                    </div>
                                    <div>
                                        <Label>{t("leavePolicy1.medical_doc_required")}</Label>
                                        <Select
                                            value={leaveTypeFormik.values.medicalDocumentRequired ? "yes" : "no"}
                                            onValueChange={(value) =>
                                                leaveTypeFormik.setFieldValue(
                                                    "medicalDocumentRequired",
                                                    value === "yes"
                                                )
                                            }
                                        >
                                            <SelectTrigger className="input-class">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value="yes">{t("common.yes")}</SelectItem>
                                                    <SelectItem value="no">{t("common.no")}</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div>
                                        <Label>{t("leavePolicy1.advance_notice_required")}</Label>
                                        <Select
                                            value={leaveTypeFormik.values.advanceNoticeRequired ? "yes" : "no"}
                                            onValueChange={(value) => {
                                                const isRequired = value === "yes";
                                                leaveTypeFormik.setFieldValue("advanceNoticeRequired", isRequired);
                                                if (!isRequired) {
                                                    leaveTypeFormik.setFieldValue("advanceNoticeDays", []);
                                                }
                                            }}
                                        >
                                            <SelectTrigger className="input-class">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value="yes">{t("common.yes")}</SelectItem>
                                                    <SelectItem value="no">{t("common.no")}</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {leaveTypeFormik.values.advanceNoticeRequired && (
                                    <div className="space-y-3">
                                        <Label>{t("leavePolicy1.notice_days_heading")}</Label>
                                        {leaveTypeFormik.values.advanceNoticeDays.map((rule, index) => (
                                            <div key={index} className="flex flex-wrap items-center gap-2">
                                                <Input
                                                    type="number"
                                                    min={0.5}
                                                    step={0.5}
                                                    className="w-28"
                                                    value={rule.leaveDays}
                                                    onChange={(e) =>
                                                        handleUpdateNoticeRule(index, "leaveDays", e.target.value)
                                                    }
                                                />
                                                <Input
                                                    type="number"
                                                    min={1}
                                                    step={1}
                                                    className="w-28"
                                                    value={rule.applyBeforeDays}
                                                    onChange={(e) =>
                                                        handleUpdateNoticeRule(index, "applyBeforeDays", e.target.value)
                                                    }
                                                />
                                                <Button
                                                    type="button"
                                                    variant="lightDanger"
                                                    size="sm"
                                                    onClick={() => handleRemoveNoticeRule(index)}
                                                >
                                                    <X className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        ))}
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Input
                                                type="number"
                                                min={0.5}
                                                step={0.5}
                                                className="w-28"
                                                placeholder={t("leavePolicy1.leave_days_label")}
                                                value={noticeLeaveDaysInput}
                                                onChange={(e) => setNoticeLeaveDaysInput(e.target.value)}
                                            />
                                            <Input
                                                type="number"
                                                min={1}
                                                step={1}
                                                className="w-28"
                                                placeholder={t("leavePolicy1.apply_before_days_label")}
                                                value={noticeApplyBeforeInput}
                                                onChange={(e) => setNoticeApplyBeforeInput(e.target.value)}
                                            />
                                            <Button type="button" variant="outline" size="sm" onClick={handleAddNoticeRule}>
                                                <Plus className="h-4 w-4" />
                                            </Button>
                                        </div>
                                        <ErrorMessage
                                            name="advanceNoticeDays"
                                            component="div"
                                            className="text-red-500 text-sm"
                                        />
                                    </div>
                                )}

                                <div className="flex gap-2">
                                    <Button type="button" onClick={handleAddLeaveType}>
                                        {t("leavePolicy1.add_leave_type")}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                            setShowLeaveTypeForm(false);
                                            resetLeaveTypeForm();
                                        }}
                                    >
                                        {t("common.cancel")}
                                    </Button>
                                </div>
                            </div>
                        </FormikProvider>
                    )}

                    <div className="mt-6">
                        <Button type="button" onClick={handleSavePolicy} disabled={btnLoading}>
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
        </FormikProvider>
    );
};

export default AddLeavePolicy;
