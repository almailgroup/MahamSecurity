"use client";

import { ErrorMessage } from "formik";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
    GUARD_PAIRED_FIELD_LABEL_CLASS,
} from "@/components/common/guard/guardFormFieldLayout";
import type { GuardFormPrerequisiteLeavePolicy } from "@/components/common/guard/useGuardFormPrerequisites";

type GuardLeavePolicyFieldProps = {
    t: (key: string) => string;
    value: string;
    options: GuardFormPrerequisiteLeavePolicy[];
    disabled?: boolean;
    errorClassName?: string;
    currentPolicy?: { _id: string; policyName: string } | null;
    onValueChange: (value: string) => void;
};

export const GuardLeavePolicyField = ({
    t,
    value,
    options,
    disabled = false,
    errorClassName = "",
    currentPolicy = null,
    onValueChange,
}: GuardLeavePolicyFieldProps) => {
    const optionMap = new Map(options.map((policy) => [policy._id, policy]));
    if (currentPolicy && !optionMap.has(currentPolicy._id)) {
        optionMap.set(currentPolicy._id, currentPolicy);
    }

    return (
        <div className="w-full space-y-0" data-guard-field="leavePolicyId">
            <label htmlFor="leavePolicyId" className={GUARD_PAIRED_FIELD_LABEL_CLASS}>
                {t("guard_module.select_leave_policy")}
                <span className="text-red-600">*</span>
            </label>
            <Select value={value || ""} onValueChange={onValueChange} disabled={disabled}>
                <SelectTrigger
                    className={cn("input-class h-10 text-md w-full", errorClassName)}
                >
                    <SelectValue
                        placeholder={
                            disabled ? t("common.loading") : t("guard_module.select_leave_policy")
                        }
                    />
                </SelectTrigger>
                <SelectContent
                    showSearch={true}
                    searchPlaceholder={t("guard_module.search_leave_policy")}
                >
                    {Array.from(optionMap.values()).map((policy) => (
                        <SelectItem key={policy._id} value={policy._id} className="text-md">
                            {policy.policyName}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <ErrorMessage name="leavePolicyId" component="span" className="pt-1 text-red-500 text-sm" />
        </div>
    );
};
