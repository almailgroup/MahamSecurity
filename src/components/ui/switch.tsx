"use client";

import * as React from "react";
import * as SwitchPrimitives from "@radix-ui/react-switch";

import { cn } from "@/lib/utils";

interface SwitchProps extends React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root> {
   size?: "sm";
}

const Switch = React.forwardRef<React.ElementRef<typeof SwitchPrimitives.Root>, SwitchProps>(
   ({ className, size = undefined, ...props }, ref) => {
      const sizeClasses =
         size === "sm"
            ? {
                 root: "h-4 w-8",
                 thumb: "h-3 w-3 data-[state=checked]:translate-x-4 rtl:data-[state=checked]:translate-x-0 data-[state=unchecked]:translate-x-0 rtl:data-[state=unchecked]:-translate-x-4 data-[state=checked]:bg-white",
              }
            : {
                 root: "h-6 w-11",
                 thumb: "h-5 w-5 data-[state=checked]:translate-x-5 rtl:data-[state=checked]:translate-x-0 data-[state=unchecked]:translate-x-0 rtl:data-[state=unchecked]:-translate-x-5 data-[state=checked]:bg-white",
              };

      return (
         <SwitchPrimitives.Root
            className={cn(
               `peer inline-flex items-center cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary/80 data-[state=unchecked]:bg-primary/20`,
               sizeClasses.root,
               className
            )}
            {...props}
            ref={ref}
         >
            <SwitchPrimitives.Thumb
               className={cn(
                  "pointer-events-none block rounded-full bg-primary shadow-lg ring-0 transition-transform ",
                  sizeClasses.thumb
               )}
            />
         </SwitchPrimitives.Root>
      );
   }
);

Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
