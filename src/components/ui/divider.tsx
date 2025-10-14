import { cn } from "@/lib/utils";

type dividerProps = {
   className?: string | null | undefined;
   dividerText?: string | null | undefined;
};

export default function Divider({ className, dividerText }: dividerProps) {
   return (
      <div
         className={cn("my-4 xl:my-6", dividerText ? "flex items-center gap-4" : "border-b border-border", className)}
      >
         {dividerText ? (
            <>
               <span className="border-b border-border block flex-grow align-middle"></span>
               {dividerText}
               <span className="border-b border-border block flex-grow align-middle"></span>
            </>
         ) : (
            <></>
         )}
      </div>
   );
}
