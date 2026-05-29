import * as React from "react";

import { cn } from "@/lib/utils";
import { cva } from "class-variance-authority";
import ErrorMessage from "../common/ErrorMessage";

const inputIconVariants = cva(
   "flex items-center w-full rounded-md text-secondary dark:text-white/80 border border-input outline-0 focus-within:outline-none focus-within:ring-1 focus-within:ring-input bg-transparent disabled:cursor-not-allowed disabled:opacity-50 gap-2",
   {
      variants: {
         variant: {
            default: "",
            outline: "focus-visible:text-white focus-visible:outline-primary dark:text-white bg-transparent",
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

export interface InputIconProps extends React.InputHTMLAttributes<HTMLInputElement> {
   id?: string | any;
   size?: any;
   variant?: any;
   groupClassName?: string;
   className?: string;
   inputClassName?: string;
   prefixIcon?: React.ReactNode;
   iconClassName?: React.ReactNode;
   suffixIcon?: React.ReactNode;
   labelClassName?: string;
   labelText?: string | React.ReactNode | any;
   error?: string | any;
}

const InputIcon = React.forwardRef<HTMLInputElement, InputIconProps>(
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
         autoComplete,
         ...props
      },
      ref
   ) => {
      return (
         <div className={cn("form-input-item", groupClassName)}>
            {labelText && (
               <label htmlFor={id} className={cn("text-sm text-foreground inline-block mb-1.5", labelClassName)}>
                  {labelText}
               </label>
            )}
            <div className={cn(inputIconVariants({ size, className, variant }))}>
               {prefixIcon && <span className="block flex-shrink-0">{prefixIcon}</span>}
               <input
                  type={type}
                  id={id}
                  ref={ref}
                  className={cn("outline-0 focus:outline-none focus:ring-0 bg-transparent border-0 w-full h-full", inputClassName)}
                  autoComplete={autoComplete}
                  {...props}
               />
               {suffixIcon && <span className="block flex-shrink-0">{suffixIcon}</span>}
            </div>
            {error && <ErrorMessage errorData={error} />}
         </div>
      );
   }
);
InputIcon.displayName = "InputIcon";

export { InputIcon };
