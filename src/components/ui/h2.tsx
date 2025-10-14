import { cn } from "@/lib/utils";
import { textSizeVariant, TextSizeVariantKeys } from "@/lib/variant/textSizeVariant";
import { ReactNode } from "react";

type h2Props = {
   className?: string | null | undefined;
   children?: ReactNode;
   variant?: TextSizeVariantKeys;
};

export default function H2({ className, children, variant = "h2" }: h2Props) {
   return (
      <h2
         className={cn("scroll-m-20 first:mt-0 text-secondary dark:text-white/80", textSizeVariant[variant], className)}
      >
         {children}
      </h2>
   );
}
