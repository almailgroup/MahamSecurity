import { cn } from "@/lib/utils";
import { textSizeVariant, TextSizeVariantKeys } from "@/lib/variant/textSizeVariant";
import { ReactNode } from "react";

type h4Props = {
   className?: string | null | undefined;
   children?: ReactNode;
   variant?: TextSizeVariantKeys;
};

export default function H4({ className, children, variant = "h4" }: h4Props) {
   return (
      <h4 className={cn("scroll-m-20 text-secondary dark:text-white/80", textSizeVariant[variant], className)}>
         {children}
      </h4>
   );
}
