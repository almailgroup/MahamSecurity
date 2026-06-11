"use client";

import { ErrorMessage } from "formik";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { clearGuardFieldErrorState, markGuardFieldTouched } from "@/components/common/guard/guardFormValidation";
import { cn } from "@/lib/utils";

const addressTextareaClass = "h-[80px] min-h-[80px] max-h-[80px] resize-none";

type GuardPresentAddressTextFieldProps = {
    t: (key: string) => string;
    getFieldProps: (name: string) => Record<string, unknown>;
    setFieldValue: (field: string, value: unknown) => void;
    setFieldTouched?: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    presentAddressFull: string;
    sameAsPermanent?: boolean;
    onSameAsPermanentChange?: (checked: boolean) => void;
    disabled?: boolean;
    fieldErrorClassName?: string;
};

export const GuardPresentAddressTextField = ({
    t,
    getFieldProps,
    setFieldValue,
    setFieldTouched,
    presentAddressFull,
    sameAsPermanent = false,
    onSameAsPermanentChange,
    disabled = false,
    fieldErrorClassName = "",
}: GuardPresentAddressTextFieldProps) => {
    const presentFieldProps = getFieldProps("presentAddressFull");
    const isDisabled = disabled || sameAsPermanent;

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
                disabled={isDisabled}
                value={presentAddressFull || ""}
                onChange={(e) => {
                    setFieldValue("presentAddressFull", e.target.value);
                    if (setFieldTouched) {
                        markGuardFieldTouched(setFieldTouched, "presentAddressFull");
                    }
                }}
                onBlur={presentFieldProps.onBlur as React.FocusEventHandler<HTMLTextAreaElement>}
            />
            <div className="flex items-center gap-2 mt-2">
                <Checkbox
                    id="presentSameAsPermanent"
                    checked={sameAsPermanent}
                    onCheckedChange={(value) => onSameAsPermanentChange?.(value === true)}
                />
                <label htmlFor="presentSameAsPermanent" className="text-sm cursor-pointer select-none">
                    {t("guard_module.same_as_permanent_address")}
                </label>
            </div>
            <ErrorMessage name="presentAddressFull" component="span" className="pt-1 text-red-500 text-sm" />
        </div>
    );
};

type GuardPermanentAddressTextFieldProps = {
    t: (key: string) => string;
    getFieldProps: (name: string) => Record<string, unknown>;
    setFieldValue: (field: string, value: unknown, shouldValidate?: boolean) => void;
    setFieldTouched?: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    setFieldError?: (field: string, message?: string) => void;
    setErrors?: (errors: Record<string, string>) => void;
    errors?: Record<string, unknown>;
    address: string;
    fieldErrorClassName?: string;
};

export const GuardPermanentAddressTextField = ({
    t,
    getFieldProps,
    setFieldValue,
    setFieldTouched,
    setFieldError,
    setErrors,
    errors,
    address,
    fieldErrorClassName = "",
}: GuardPermanentAddressTextFieldProps) => {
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
                value={address || ""}
                onChange={(e) => {
                    setFieldValue("address", e.target.value, false);
                    if (setFieldTouched) {
                        markGuardFieldTouched(setFieldTouched, "address");
                    }
                    if (setFieldError) {
                        clearGuardFieldErrorState({
                            field: "address",
                            setFieldError,
                            setErrors,
                            errors,
                        });
                    }
                }}
                onBlur={permanentFieldProps.onBlur as React.FocusEventHandler<HTMLTextAreaElement>}
            />
            <ErrorMessage name="address" component="p" className="text-red-600 text-sm mt-1" />
        </div>
    );
};
