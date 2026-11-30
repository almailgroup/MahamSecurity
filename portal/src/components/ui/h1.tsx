import { cn } from "@/lib/utils";
import { textSizeVariant, TextSizeVariantKeys } from "@/lib/variant/textSizeVariant";
import { ReactNode } from "react";

type h1Props = {
   className?: string | null | undefined;
   children?: ReactNode;
   variant?: TextSizeVariantKeys;
};

export default function H1({ className, children, variant = "h1" }: h1Props) {
   return (
      <h1 className={cn("scroll-m-20 text-secondary dark:text-white/80", textSizeVariant[variant], className)}>
         {children}
      </h1>
   );
}
