"use client";

import { ErrorMessage } from "formik";
import { Textarea } from "@/components/ui/textarea";

const addressTextareaClass = "h-[80px] min-h-[80px] max-h-[80px] resize-none";

type GuardAddressPairFieldsProps = {
    t: (key: string) => string;
    getFieldProps: (name: string) => Record<string, unknown>;
};

export const GuardAddressPairFields = ({ t, getFieldProps }: GuardAddressPairFieldsProps) => (
    <>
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
                {...getFieldProps("address")}
            />
            <ErrorMessage name="address" component="p" className="text-red-600 text-sm mt-1" />
        </div>

        <div>
            <label htmlFor="presentAddressFull" className="block text-md mb-1.5">
                {t("guard_module.present_address")}
            </label>
            <Textarea
                id="presentAddressFull"
                placeholder={t("guard_module.enter_present_address")}
                className={addressTextareaClass}
                maxLength={255}
                {...getFieldProps("presentAddressFull")}
            />
            <ErrorMessage name="presentAddressFull" component="span" className="pt-1 text-red-500 text-sm" />
        </div>
    </>
);
