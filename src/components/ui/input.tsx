import * as React from "react";

import { cn } from "@/lib/utils";
import { cva } from "class-variance-authority";
import ErrorMessage from "../common/ErrorMessage";

const inputVariants = cva(
   "flex w-full rounded-md text-secondary dark:text-white/80 border border-input outline-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-input bg-transparent disabled:cursor-not-allowed disabled:opacity-50",
   {
      variants: {
         variant: {
            default: "",
            outline: "focus-visible:text-white focus-visible:outline-primary dark:text-white bg-transparent",
         },
         size: {
            default: "h-10 px-4 text-[15px]",
            sm: "h-9 rounded-md px-4 text-sm",
            lg: "h-11 rounded-md px-4 text-base",
         },
      },
      defaultVariants: {
         variant: "default",
         size: "default",
      },
   }
);

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
   id?: string | any;
   size?: any;
   variant?: any;
   groupClassName?: string;
   labelClassName?: string;
   labelText?: string | React.ReactNode | any;
   error?: string | any;
   required?: any;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
   (
      { className, groupClassName, size, variant, type, labelClassName, labelText, error, id, required, ...props },
      ref
   ) => {
      return (
         <div className={cn("form-input-item", groupClassName)}>
            {labelText && (
               <label htmlFor={id} className={cn("text-sm text-foreground inline-block mb-1.5", labelClassName)}>
                  {labelText} {required && <span className="text-red-600">*</span>}
               </label>
            )}
            <input type={type} className={cn(inputVariants({ size, className, variant }))} ref={ref} {...props} />
            {error && <ErrorMessage errorData={error} />}
         </div>
      );
   }
);
Input.displayName = "Input";

export { Input, inputVariants };
