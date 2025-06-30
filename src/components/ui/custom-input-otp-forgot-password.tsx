import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { cn } from "@/lib/utils";
import { useState } from "react";

type CustomInputOtpProps = {
    className?: string;
    formik: any;
    errorClassName?: string;
    handleSubmit: any;
};

export default function CustomInputOtp({ className, formik, errorClassName, handleSubmit }: CustomInputOtpProps) {
    const [isSubmitting, setIsSubmitting] = useState(false);

    return (
        <>
            <InputOTP
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                containerClassName={cn("justify-center", className)}
                maxLength={4}
                value={formik.values.otp} // Add this to make it controlled
                onChange={(value) => {
                    const numericValue = value.replace(/\D/g, "");
                    formik.setFieldValue("otp", numericValue);

                    // Auto-submit only once when exactly 4 digits are entered
                    if (numericValue.length === 4 && !isSubmitting) {
                        setIsSubmitting(true);
                        handleSubmit();
                        setTimeout(() => setIsSubmitting(false), 1000);
                    }
                }}
                onKeyDown={(e) => {
                    // Allow only numbers, Backspace, Delete
                    if (!/^\d$/.test(e.key) && e.key !== "Backspace" && e.key !== "Delete") {
                        e.preventDefault();
                    }
                }}
            >
                <InputOTPGroup className="gap-2">
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                </InputOTPGroup>
                <InputOTPGroup className="gap-2">
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                </InputOTPGroup>
            </InputOTP>
            {formik.touched.otp && formik.errors.otp && (
                <div className="w-full flex item-center justify-center">
                    <span className="pt-3 inline-block text-red-600 text-sm text-center">
                        {formik.errors.otp}
                    </span>
                </div>
            )}
        </>
    );
}