import { cn } from "@/lib/utils";
import { textSizeVariant, TextSizeVariantKeys } from "@/lib/variant/textSizeVariant";
import { ReactNode } from "react";

type h3Props = {
   className?: string | null | undefined;
   children?: ReactNode;
   variant?: TextSizeVariantKeys;
};

export default function H3({ className, children, variant = "h3" }: h3Props) {
   return (
      <h3 className={cn("scroll-m-20 text-secondary dark:text-white/80", textSizeVariant[variant], className)}>
         {children}
      </h3>
   );
}
