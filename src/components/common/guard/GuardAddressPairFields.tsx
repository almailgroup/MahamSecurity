"use client";

import { useEffect, useState } from "react";
import { ErrorMessage } from "formik";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

const addressTextareaClass = "h-[80px] min-h-[80px] max-h-[80px] resize-none";

type GuardAddressPairFieldsProps = {
    t: (key: string) => string;
    getFieldProps: (name: string) => Record<string, unknown>;
    setFieldValue: (field: string, value: unknown) => void;
    address: string;
    presentAddressFull: string;
    initialSameAsPermanent?: boolean;
};

export const GuardAddressPairFields = ({
    t,
    getFieldProps,
    setFieldValue,
    address,
    presentAddressFull,
    initialSameAsPermanent = false,
}: GuardAddressPairFieldsProps) => {
    const [sameAsPermanent, setSameAsPermanent] = useState(initialSameAsPermanent);

    useEffect(() => {
        if (sameAsPermanent) {
            setFieldValue("presentAddressFull", address || "");
        }
    }, [sameAsPermanent, address, setFieldValue]);

    const handleSameAsPermanentChange = (checked: boolean) => {
        setSameAsPermanent(checked);
        if (checked) {
            setFieldValue("presentAddressFull", address || "");
        }
    };

    const presentFieldProps = getFieldProps("presentAddressFull");
    const permanentFieldProps = getFieldProps("address");

    return (
        <>
            <div>
                <label htmlFor="presentAddressFull" className="block text-md mb-1.5">
                    {t("guard_module.present_address")}
                </label>
                <Textarea
                    id="presentAddressFull"
                    name={presentFieldProps.name as string}
                    placeholder={t("guard_module.enter_present_address")}
                    className={addressTextareaClass}
                    maxLength={255}
                    disabled={sameAsPermanent}
                    value={sameAsPermanent ? address || "" : presentAddressFull || ""}
                    onChange={(e) => setFieldValue("presentAddressFull", e.target.value)}
                    onBlur={presentFieldProps.onBlur as React.FocusEventHandler<HTMLTextAreaElement>}
                />
                <div className="flex items-center gap-2 mt-2">
                    <Checkbox
                        id="presentSameAsPermanent"
                        checked={sameAsPermanent}
                        onCheckedChange={(value) => handleSameAsPermanentChange(value === true)}
                    />
                    <label htmlFor="presentSameAsPermanent" className="text-sm cursor-pointer select-none">
                        {t("guard_module.same_as_permanent_address")}
                    </label>
                </div>
                <ErrorMessage name="presentAddressFull" component="span" className="pt-1 text-red-500 text-sm" />
            </div>

            <div>
                <label htmlFor="address" className="block text-md mb-1.5">
                    {t("guard_module.permanent_address")}
                    <span className="text-red-600">*</span>
                </label>
                <Textarea
                    id="address"
                    placeholder={t("guard_module.enterAddress")}
                    className={addressTextareaClass}
                    maxLength={255}
                    {...permanentFieldProps}
                />
                <ErrorMessage name="address" component="p" className="text-red-600 text-sm mt-1" />
            </div>
        </>
    );
};
