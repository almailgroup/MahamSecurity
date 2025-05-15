import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "@/components/ui/input-otp";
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
                maxLength={6}
                onChange={(value) => {
                    const numericValue = value.replace(/\D/g, ""); // Remove non-numeric characters
                    formik.setFieldValue("otp", numericValue);

                    // Auto-submit only once when exactly 6 digits are entered
                    if (numericValue.length === 6 && !isSubmitting) {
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
                    <InputOTPSlot index={2} />
                </InputOTPGroup>
                <InputOTPGroup className="gap-2">
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                </InputOTPGroup>
            </InputOTP>
              {formik.touched.otp && formik.errors.otp && (
                <div className="w-full ml-9">
                    <span className={cn("pt-3 inline-block text-red-600 text-sm", errorClassName)}>
                        {formik.errors.otp}
                    </span>
                </div>
            )}
        </>
    );
}
