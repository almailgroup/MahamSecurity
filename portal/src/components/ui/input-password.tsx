"use client";
import { cn } from "@/lib/utils";
import { cva } from "class-variance-authority";
import ErrorMessage from "../common/ErrorMessage";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { forwardRef, InputHTMLAttributes, ReactNode, useState } from "react";

const inputPasswordVariants = cva(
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

export interface InputPasswordProps extends InputHTMLAttributes<HTMLInputElement> {
   id?: string | any;
   size?: any;
   variant?: any;
   groupClassName?: string;
   className?: string;
   inputClassName?: string;
   icon?: ReactNode;
   iconClassName?: ReactNode;
   labelClassName?: string;
   labelText?: string | ReactNode | any;
   error?: string | any;
}

const InputPassWord = forwardRef<HTMLInputElement, InputPasswordProps>(
   (
      {
         className,
         groupClassName,
         size,
         variant,
         type,
         icon,
         iconClassName,
         inputClassName,
         labelClassName,
         labelText,
         id,
         error,
         ...props
      },
      ref
   ) => {
      const [showPassword, setShowPassword] = useState<boolean>(false);
      return (
         <div className={cn("form-input-item", groupClassName)}>
            {labelText && (
               <label htmlFor={id} className={cn("text-sm text-foreground inline-block mb-1.5", labelClassName)}>
                  {labelText}
               </label>
            )}
            <div className={cn(inputPasswordVariants({ size, className, variant }))}>
               <input
                  type={showPassword ? "text" : "password"}
                  id={id}
                  ref={ref}
                  className={cn("outline-0 focus:outline-none focus:ring-0 bg-transparent border-0 w-full h-full", inputClassName)}
                  {...props}
               />
               <button type="button" className={cn(iconClassName)} onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? (
                     <EyeIcon className="w-5 h-5 dark:text-white/80" />
                  ) : (
                     <EyeOffIcon className="w-5 h-5 dark:text-white/80" />
                  )}
               </button>
            </div>
            {error && <ErrorMessage errorData={error} />}
         </div>
      );
   }
);
InputPassWord.displayName = "InputPassWord";

export { InputPassWord };
