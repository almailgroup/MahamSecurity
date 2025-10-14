import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { textSizeVariant, TextSizeVariantKeys } from "@/lib/variant/textSizeVariant";

type h6Props = {
   className?: string | null | undefined;
   children?: ReactNode;
   variant?: TextSizeVariantKeys;
   title?: string;
};

export default function H6({ className, title, variant = "h6", children }: h6Props) {
   return (
      <h6
         className={cn("scroll-m-20 text-secondary dark:text-white/80", textSizeVariant[variant], className)}
         title={title}
      >
         {children}
      </h6>
   );
}
