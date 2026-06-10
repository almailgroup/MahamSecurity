"use client";

import { useEffect, useState } from "react";
import { ErrorMessage } from "formik";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { markGuardFieldTouched } from "@/components/common/guard/guardFormValidation";
import { cn } from "@/lib/utils";

const addressTextareaClass = "h-[80px] min-h-[80px] max-h-[80px] resize-none";

type GuardPresentAddressTextFieldProps = {
    t: (key: string) => string;
    getFieldProps: (name: string) => Record<string, unknown>;
    setFieldValue: (field: string, value: unknown) => void;
    setFieldTouched?: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    presentAddressFull: string;
    fieldErrorClassName?: string;
};

export const GuardPresentAddressTextField = ({
    t,
    getFieldProps,
    setFieldValue,
    setFieldTouched,
    presentAddressFull,
    fieldErrorClassName = "",
}: GuardPresentAddressTextFieldProps) => {
    const presentFieldProps = getFieldProps("presentAddressFull");

    return (
        <div data-guard-field="presentAddressFull">
            <label htmlFor="presentAddressFull" className="block text-md mb-1.5">
                {t("guard_module.present_address")}
            </label>
            <Textarea
                id="presentAddressFull"
                name={presentFieldProps.name as string}
                placeholder={t("guard_module.enter_present_address")}
                className={cn(addressTextareaClass, fieldErrorClassName)}
                maxLength={255}
                value={presentAddressFull || ""}
                onChange={(e) => {
                    setFieldValue("presentAddressFull", e.target.value);
                    if (setFieldTouched) {
                        markGuardFieldTouched(setFieldTouched, "presentAddressFull");
                    }
                }}
                onBlur={presentFieldProps.onBlur as React.FocusEventHandler<HTMLTextAreaElement>}
            />
            <ErrorMessage name="presentAddressFull" component="span" className="pt-1 text-red-500 text-sm" />
        </div>
    );
};

type GuardPermanentAddressTextFieldProps = {
    t: (key: string) => string;
    getFieldProps: (name: string) => Record<string, unknown>;
    setFieldValue: (field: string, value: unknown) => void;
    setFieldTouched?: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    address: string;
    presentAddressFull: string;
    sameAsCurrent?: boolean;
    onSameAsCurrentChange?: (checked: boolean) => void;
    initialSameAsCurrent?: boolean;
    fieldErrorClassName?: string;
};

export const GuardPermanentAddressTextField = ({
    t,
    getFieldProps,
    setFieldValue,
    setFieldTouched,
    address,
    presentAddressFull,
    sameAsCurrent: sameAsCurrentProp,
    onSameAsCurrentChange,
    initialSameAsCurrent = false,
    fieldErrorClassName = "",
}: GuardPermanentAddressTextFieldProps) => {
    const [sameAsCurrentState, setSameAsCurrentState] = useState(initialSameAsCurrent);
    const sameAsCurrent = sameAsCurrentProp ?? sameAsCurrentState;

    useEffect(() => {
        if (sameAsCurrent) {
            setFieldValue("address", presentAddressFull || "");
        }
    }, [sameAsCurrent, presentAddressFull, setFieldValue]);

    const handleSameAsCurrentChange = (checked: boolean) => {
        if (onSameAsCurrentChange) {
            onSameAsCurrentChange(checked);
        } else {
            setSameAsCurrentState(checked);
        }

        if (checked) {
            setFieldValue("address", presentAddressFull || "");
            if (setFieldTouched) {
                markGuardFieldTouched(setFieldTouched, "address");
            }
        }
    };

    const permanentFieldProps = getFieldProps("address");

    return (
        <div data-guard-field="address">
            <label htmlFor="address" className="block text-md mb-1.5">
                {t("guard_module.permanent_address")}
                <span className="text-red-600">*</span>
            </label>
            <Textarea
                id="address"
                name={permanentFieldProps.name as string}
                placeholder={t("guard_module.enterAddress")}
                className={cn(addressTextareaClass, fieldErrorClassName)}
                maxLength={255}
                disabled={sameAsCurrent}
                value={sameAsCurrent ? presentAddressFull || "" : address || ""}
                onChange={(e) => {
                    setFieldValue("address", e.target.value);
                    if (setFieldTouched) {
                        markGuardFieldTouched(setFieldTouched, "address");
                    }
                }}
                onBlur={permanentFieldProps.onBlur as React.FocusEventHandler<HTMLTextAreaElement>}
            />
            <div className="flex items-center gap-2 mt-2">
                <Checkbox
                    id="permanentSameAsCurrent"
                    checked={sameAsCurrent}
                    onCheckedChange={(value) => handleSameAsCurrentChange(value === true)}
                />
                <label htmlFor="permanentSameAsCurrent" className="text-sm cursor-pointer select-none">
                    {t("guard_module.same_as_present_address")}
                </label>
            </div>
            <ErrorMessage name="address" component="p" className="text-red-600 text-sm mt-1" />
        </div>
    );
};
