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

   const handleOtpChange = (value: string) => {
      const numericValue = value.replace(/\D/g, ""); // Remove non-numeric characters
      formik.setFieldValue("otp", numericValue);

      // Auto-submit only once when exactly 6 digits are entered
      if (numericValue.length === 6 && !isSubmitting) {
         setIsSubmitting(true);
         // Use setTimeout to ensure formik state is updated
         setTimeout(() => {
            handleSubmit();
            setTimeout(() => setIsSubmitting(false), 1000);
         }, 100);
      }
   };

   const handlePaste = (e: React.ClipboardEvent) => {
      e.preventDefault();
      const pastedData = e.clipboardData.getData("text");
      const numericValue = pastedData.replace(/\D/g, "").slice(0, 6); // Extract only numbers, max 6 digits
      
      if (numericValue) {
         formik.setFieldValue("otp", numericValue);
         
         // Auto-submit if pasted value is exactly 6 digits
         if (numericValue.length === 6 && !isSubmitting) {
            setIsSubmitting(true);
            // Use setTimeout to ensure formik state is updated before submit
            setTimeout(() => {
               handleSubmit();
               setTimeout(() => setIsSubmitting(false), 1000);
            }, 100);
         }
      }
   };

   return (
      <>
         <InputOTP
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            containerClassName={cn("justify-center", className)}
            maxLength={6}
            value={formik.values.otp || ""}
            onChange={handleOtpChange}
            onPaste={handlePaste}
            onKeyDown={(e) => {
               // Allow Ctrl+V, Cmd+V, Ctrl+C, Cmd+C, Ctrl+A, Cmd+A for copy/paste/select all
               if (e.ctrlKey || e.metaKey) {
                  if (e.key === 'v' || e.key === 'c' || e.key === 'a' || e.key === 'x') {
                     return; // Allow these shortcuts
                  }
               }
               
               // Allow only numbers, Backspace, Delete, Tab, Arrow keys
               if (
                  !/^\d$/.test(e.key) && 
                  e.key !== "Backspace" && 
                  e.key !== "Delete" &&
                  e.key !== "Tab" &&
                  !e.key.startsWith("Arrow")
               ) {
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
            <div className="w-full">
               <span className={cn("pt-3 inline-block text-red-600 text-sm", errorClassName)}>{formik.errors.otp}</span>
            </div>
         )}
      </>
   );
}
