import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
   "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors outline-0 disabled:pointer-events-none disabled:opacity-50",
   {
      variants: {
         variant: {
            default: "bg-primary text-white hover:bg-primary/90",
            lightPrimary: "bg-primary/20 text-primary hover:bg-primary hover:text-white dark:text-white dark:bg-white/10 dark:hover:bg-white/20",
            secondary: "bg-secondary text-white hover:bg-secondary/80",
            lightSecondary: "bg-secondary/20 text-secondary hover:bg-secondary hover:text-white dark:text-white dark:bg-white/10 dark:hover:bg-white/20",
            success: "bg-green-700 text-white",
            lightSuccess: "bg-green-700/20 text-green-700 hover:bg-green-700/90 hover:text-white",
            danger: "bg-red-700 text-white",
            lightDanger: "bg-red-700/20 text-red-700",
            warning: "bg-yellow-500 text-white",
            lightWarning: "bg-yellow-500/20 text-yellow-500",
            white: "bg-white text-primary hover:bg-primary/80",
            ghost: "hover:bg-accent hover:text-accent-foreground",
            link: "text-primary underline-offset-4 hover:underline",
            outline: "border border-border bg-transparent hover:bg-primary hover:text-white",
         },
         size: {
            default: "h-10 px-4 py-2",
            sm: "h-9 rounded-md px-3",
            lg: "h-11 rounded-md px-8",
            "icon-sm": "h-8 w-8",
            "icon-md": "h-9 w-9",
            "icon-lg": "h-10 w-10",
            "icon-xl": "h-11 w-11",
         },
      },
      defaultVariants: {
         variant: "default",
         size: "default",
      },
   }
);

export interface ButtonProps
   extends React.ButtonHTMLAttributes<HTMLButtonElement>,
      VariantProps<typeof buttonVariants> {
   asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
   ({ className, variant, size, asChild = false, ...props }, ref) => {
      const Comp = asChild ? Slot : "button";
      return <Comp className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />;
   }
);
Button.displayName = "Button";

export { Button, buttonVariants };
