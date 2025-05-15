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
    const [isSubmitting, setIsSubmitting] = useState(false); // Prevent multiple submissions

    return (
        <>
            <InputOTP
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                containerClassName={cn("justify-center", className)}
                maxLength={4}
                onChange={(value) => {
                    const numericValue = value.replace(/\D/g, ""); // Remove non-numeric characters
                    formik.setFieldValue("otp", numericValue);

                    // Auto-submit only once when exactly 6 digits are entered
                    if (numericValue.length === 4 && !isSubmitting) {
                        setIsSubmitting(true);
                        handleSubmit();
                        setTimeout(() => setIsSubmitting(false), 1000); // Prevent spam clicks for 3s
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
