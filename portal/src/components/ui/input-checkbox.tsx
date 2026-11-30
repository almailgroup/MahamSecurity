"use client";
import { useUniqueId } from "@/hooks/uniqueId";
import { cn } from "@/lib/utils";
import { cva } from "class-variance-authority";
import { forwardRef, InputHTMLAttributes, ReactNode } from "react";
import ErrorMessage from "../common/ErrorMessage";
import { Checkbox } from "./checkbox";

const inputCheckboxVariants = cva(
   "flex items-center w-full rounded-md text-secondary border border-border outline-0 bg-background disabled:cursor-not-allowed disabled:opacity-50 gap-2",
   {
      variants: {
         variant: {
            default: "",
            outline: "focus-visible:text-white focus-visible:outline-primary dark:text-white bg-background",
         },
         size: {
            default: "h-10 px-4 text-base",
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

export interface InputCheckboxProps extends InputHTMLAttributes<HTMLInputElement> {
   id?: string | any;
   size?: any;
   variant?: any;
   groupClassName?: string;
   className?: string;
   inputClassName?: string;
   prefixIcon?: ReactNode;
   iconClassName?: ReactNode;
   suffixIcon?: ReactNode;
   labelClassName?: string;
   labelText?: string | ReactNode | any;
   error?: string | any;
}

const InputCheckbox = forwardRef<HTMLInputElement, InputCheckboxProps>(
   (
      {
         className,
         groupClassName,
         size,
         variant,
         type,
         prefixIcon,
         iconClassName,
         suffixIcon,
         inputClassName,
         labelClassName,
         labelText,
         id,
         error,
         ...props
      },
      ref
   ) => {
      const uniqueId = useUniqueId("check-");

      return (
         <div className={cn("form-input-item", groupClassName)}>
            <div className={cn("flex gap-2", className)}>
               <Checkbox id={id || uniqueId} />
               {labelText && (
                  <label
                     htmlFor={id || uniqueId}
                     className={cn("text-sm text-foreground inline-block", labelClassName)}
                  >
                     {labelText}
                  </label>
               )}
            </div>
            {error && <ErrorMessage errorData={error} />}
         </div>
      );
   }
);
InputCheckbox.displayName = "InputCheckbox";

export { InputCheckbox };
