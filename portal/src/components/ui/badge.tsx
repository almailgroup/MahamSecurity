import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
   "inline-flex w-fit items-center rounded-full text-white border font-semibold transition-colors focus:outline-0",
   {
      variants: {
         variant: {
            default: "border-primary bg-primary text-white",
            lightPrimary: "border-primary/20 bg-primary/20 text-primary dark:text-white/90 dark:bg-white/10 dark:border-white/20",
            secondary: "border-secondary bg-secondary text-white",
            lightSecondary: "border-secondary/20 bg-secondary/20 text-secondary dark:text-slate-200 dark:bg-slate-500/30 dark:border-slate-400/40",
            success: "border-green-700 bg-green-700 text-white",
            lightSuccess: "border-green-700/20 bg-green-700/20 text-green-700",
            danger: "border-red-700 bg-red-700 text-white",
            lightDanger: "border-red-700/20 bg-red-700/20 text-red-700",
            warning: "border-yellow-500 bg-yellow-500 text-white",
            lightWarning: "border-yellow-500/20 bg-yellow-500/20 text-yellow-500",
            outlinePrimary: "border-primary text-primary",
            outlineSecondary: "border-secondary text-secondary dark:text-white",
            outlineSuccess: "border-green-700 text-green-700 ",
            outlineDanger: "border-red-700 text-red-700",
            outlineWarning: "border-yellow-500 text-yellow-500",
            ghost: "hover:bg-primary/50 hover:text-white/80 text-primary/50",
            lightOrange: "border-orange-700/20 bg-orange-700/20 text-orange-600",
            lightGray: "border-gray-400/40 bg-gray-400/20 text-gray-600 dark:text-gray-300 dark:bg-gray-500/20 dark:border-gray-500/40",
         },
         size: {
            default: "py-0.5 px-2.5 text-sm",
            sm: "py-0 px-2 text-xs",
            lg: "py-0.5 px-3.5 text-sm",
         },
      },
      defaultVariants: {
         variant: "default",
         size: "default",
      },
   }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, size, variant, ...props }: BadgeProps) {
   return <div className={cn(badgeVariants({ variant, size }), className)} {...props} />;
}

export { Badge, badgeVariants };
