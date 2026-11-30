import { cn } from "@/lib/utils";
import { textSizeVariant, TextSizeVariantKeys } from "@/lib/variant/textSizeVariant";
import { ReactNode } from "react";

type h5Props = {
   className?: string | null | undefined;
   children?: ReactNode;
   variant?: TextSizeVariantKeys;
};

export default function H5({ className, children, variant = "h5" }: h5Props) {
   return (
      <h5 className={cn("scroll-m-20 text-secondary dark:text-white/80", textSizeVariant[variant], className)}>
         {children}
      </h5>
   );
}
