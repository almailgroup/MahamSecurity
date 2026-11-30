import * as React from "react";

import { cn } from "@/lib/utils";

const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
   ({ className, ...props }, ref) => (
      <div className="relative w-full overflow-auto">
         <table ref={ref} className={cn("w-full caption-bottom text-sm", className)} {...props} />
      </div>
   )
);
Table.displayName = "Table";

const THead = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
   ({ className, ...props }, ref) => (
      <thead ref={ref} className={cn("[&_tr]:border-b [&_tr]:border-primary/60", className)} {...props} />
   )
);
THead.displayName = "THead";

const TBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
   ({ className, ...props }, ref) => <tbody ref={ref} className={cn("", className)} {...props} />
);
TBody.displayName = "TBody";

const TFoot = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
   ({ className, ...props }, ref) => (
      <tfoot
         ref={ref}
         className={cn("border-t bg-muted/50 font-medium [&>tr]:last:border-b-0", className)}
         {...props}
      />
   )
);
TFoot.displayName = "TFoot";

const TR = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
   ({ className, ...props }, ref) => (
      <tr
         ref={ref}
         className={cn(
            "border-b border-dashed border-border dark:border-gray-600 transition-colors data-[state=selected]:bg-primary/20 hover:bg-primary/10",
            className
         )}
         {...props}
      />
   )
);
TR.displayName = "TR";

const TH = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
   ({ className, ...props }, ref) => (
      <th
         ref={ref}
         className={cn(
            "h-12 px-2.5 text-start align-middle font-semibold text-muted whitespace-nowrap [&:has([role=checkbox])]:pr-0",
            className
         )}
         {...props}
      />
   )
);
TH.displayName = "TH";

const TD = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
   ({ className, ...props }, ref) => (
      <td ref={ref} className={cn("px-4 py-2.5 align-middle [&:has([role=checkbox])]:pr-0", className)} {...props} />
   )
);
TD.displayName = "TD";

const TableCaption = React.forwardRef<HTMLTableCaptionElement, React.HTMLAttributes<HTMLTableCaptionElement>>(
   ({ className, ...props }, ref) => <caption ref={ref} className={cn("mt-4 text-sm ", className)} {...props} />
);
TableCaption.displayName = "TableCaption";

export { Table, THead, TBody, TFoot, TH, TR, TD, TableCaption };
