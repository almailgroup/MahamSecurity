"use client";

import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";

import { cn } from "@/lib/utils";

const SelectSearchContext = React.createContext<{
   searchValue: string;
   setSearchValue: (val: string) => void;
   selectedValue?: string;
} | null>(null);

const Select = ({ children, onOpenChange, value, defaultValue, ...props }: React.ComponentPropsWithoutRef<typeof SelectPrimitive.Root>) => {
   const [searchValue, setSearchValue] = React.useState("");
   const [localValue, setLocalValue] = React.useState(defaultValue || "");
   const activeValue = value !== undefined ? value : localValue;

   const handleOpenChange = (open: boolean) => {
      if (!open) {
         setSearchValue("");
      }
      onOpenChange?.(open);
   };

   const handleValueChange = (val: string) => {
      if (value === undefined) {
         setLocalValue(val);
      }
      props.onValueChange?.(val);
   };

   return (
      <SelectSearchContext.Provider value={{ searchValue, setSearchValue, selectedValue: activeValue }}>
         <SelectPrimitive.Root onOpenChange={handleOpenChange} value={value} defaultValue={defaultValue} {...props} onValueChange={handleValueChange}>
            {children}
         </SelectPrimitive.Root>
      </SelectSearchContext.Provider>
   );
};

const SelectGroup = SelectPrimitive.Group;

const SelectValue = SelectPrimitive.Value;

const SelectTrigger = React.forwardRef<
   React.ElementRef<typeof SelectPrimitive.Trigger>,
   React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
   <SelectPrimitive.Trigger
      ref={ref}
      className={cn(
         "flex h-10 w-full items-center justify-between gap-2 rounded-md bg-transparent border border-input outline-none px-3 py-2 text-sm text-start placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-input disabled:cursor-not-allowed disabled:opacity-50 [&>span]:min-w-0 [&>span]:flex-1 [&>span]:overflow-hidden [&>span]:text-ellipsis [&>span]:whitespace-nowrap [&>span]:text-start",
         className,
         "rtl:flex-row-reverse"
      )}
      {...props}
   >
      {children}
      <SelectPrimitive.Icon asChild>
         <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
      </SelectPrimitive.Icon>
   </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

const SelectScrollUpButton = React.forwardRef<
   React.ElementRef<typeof SelectPrimitive.ScrollUpButton>,
   React.ComponentPropsWithoutRef<typeof SelectPrimitive.ScrollUpButton>
>(({ className, ...props }, ref) => (
   <SelectPrimitive.ScrollUpButton
      ref={ref}
      className={cn("flex cursor-default items-center justify-center py-1", className)}
      {...props}
   >
      <ChevronUp className="h-4 w-4" />
   </SelectPrimitive.ScrollUpButton>
));
SelectScrollUpButton.displayName = SelectPrimitive.ScrollUpButton.displayName;

const SelectScrollDownButton = React.forwardRef<
   React.ElementRef<typeof SelectPrimitive.ScrollDownButton>,
   React.ComponentPropsWithoutRef<typeof SelectPrimitive.ScrollDownButton>
>(({ className, ...props }, ref) => (
   <SelectPrimitive.ScrollDownButton
      ref={ref}
      className={cn("flex cursor-default items-center justify-center py-1", className)}
      {...props}
   >
      <ChevronDown className="h-4 w-4" />
   </SelectPrimitive.ScrollDownButton>
));
SelectScrollDownButton.displayName = SelectPrimitive.ScrollDownButton.displayName;

const SearchContext = React.createContext<{
   searchValue: string;
   showSearch?: boolean;
} | null>(null);

type SelectSearchItem = {
   value: string;
   text: string;
   isHidden?: boolean;
};

const ItemsCollectorContext = React.createContext<((item: SelectSearchItem) => void) | null>(null);

interface SelectContentProps extends React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content> {
   showSearch?: boolean;
   searchPlaceholder?: string;
   searchValue?: string;
   onSearchChange?: (val: string) => void;
   noResultsText?: string;
}

const SelectNoResults = ({
   collectedItemsRef,
   noResultsText,
}: {
   collectedItemsRef: React.MutableRefObject<SelectSearchItem[]>;
   noResultsText?: string;
}) => {
   const context = React.useContext(SearchContext);

   if (!context || !context.showSearch || !context.searchValue.trim()) {
      return null;
   }

   const hasMatches = collectedItemsRef.current.some((item) => !item.isHidden);

   if (hasMatches) {
      return null;
   }

   return (
      <div className="px-3 py-2 text-sm text-muted-foreground text-center">
         {noResultsText || "No results found"}
      </div>
   );
};

const SelectContent = React.forwardRef<
   React.ElementRef<typeof SelectPrimitive.Content>,
   SelectContentProps
>(({ className, children, position = "popper", showSearch, searchPlaceholder, searchValue: controlledSearchValue, onSearchChange: controlledSearchChange, noResultsText, ...props }, forwardedRef) => {
   const rootSearchContext = React.useContext(SelectSearchContext);
   const [localSearch, setLocalSearch] = React.useState("");
   const collectedItemsRef = React.useRef<SelectSearchItem[]>([]);
   collectedItemsRef.current = [];
   const collectItem = React.useCallback((item: SelectSearchItem) => {
      collectedItemsRef.current.push(item);
   }, []);

   const isControlled = controlledSearchValue !== undefined;
   const searchValue = isControlled
      ? controlledSearchValue
      : (rootSearchContext ? rootSearchContext.searchValue : localSearch);

   const onSearchChange = (val: string) => {
      if (isControlled) {
         controlledSearchChange?.(val);
      } else if (rootSearchContext) {
         rootSearchContext.setSearchValue(val);
      } else {
         setLocalSearch(val);
      }
   };

   const localRef = React.useRef<HTMLDivElement | null>(null);

   const handleRef = React.useCallback((node: any) => {
      localRef.current = node;
      if (typeof forwardedRef === "function") {
         forwardedRef(node);
      } else if (forwardedRef) {
         (forwardedRef as any).current = node;
      }
   }, [forwardedRef]);

   return (
      <SelectPrimitive.Portal>
         <SelectPrimitive.Content
            ref={handleRef}
            className={cn(
               "relative z-[100] max-h-96 min-w-[var(--radix-select-trigger-width)] w-max max-w-[min(90vw,24rem)] overflow-hidden rounded-md bg-card border border-border outline-none shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:-translate-y-1",
               position === "popper" &&
                  "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
               className
            )}
            position={position}
            {...props}
         >
            <SelectScrollUpButton />
            {showSearch && (
               <div className="p-2 border-b border-border sticky top-0 bg-card z-10">
                  <input
                     type="text"
                     placeholder={searchPlaceholder || "Search..."}
                     value={searchValue}
                     onChange={(e) => onSearchChange(e.target.value)}
                     className="w-full px-2 py-1 text-sm bg-transparent border border-input rounded outline-none focus:ring-1 focus:ring-primary"
                     onKeyDown={(e) => {
                        e.stopPropagation();
                     }}
                     onKeyDownCapture={(e) => {
                        e.stopPropagation();
                     }}
                     onPointerDown={(e) => {
                        e.stopPropagation();
                     }}
                  />
               </div>
            )}
            <ItemsCollectorContext.Provider value={collectItem}>
               <SearchContext.Provider value={{ searchValue, showSearch }}>
                  <SelectPrimitive.Viewport
                     className={cn(
                        "p-1 w-full",
                        position === "popper" &&
                           "min-w-[var(--radix-select-trigger-width)]"
                     )}
                  >
                     {children}
                     <SelectNoResults collectedItemsRef={collectedItemsRef} noResultsText={noResultsText} />
                  </SelectPrimitive.Viewport>
               </SearchContext.Provider>
            </ItemsCollectorContext.Provider>
            <SelectScrollDownButton />
         </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
   );
});
SelectContent.displayName = SelectPrimitive.Content.displayName;

const SelectLabel = React.forwardRef<
   React.ElementRef<typeof SelectPrimitive.Label>,
   React.ComponentPropsWithoutRef<typeof SelectPrimitive.Label>
>(({ className, ...props }, ref) => (
   <SelectPrimitive.Label
      ref={ref}
      className={cn("py-1.5 pl-3 pr-2 text-sm font-semibold flex", className, "rtl:flex-row-reverse")}
      {...props}
   />
));
SelectLabel.displayName = SelectPrimitive.Label.displayName;

const getReactNodeText = (node: React.ReactNode): string => {
   if (!node) {
      return "";
   }
   if (typeof node === "string" || typeof node === "number") {
      return String(node);
   }
   if (Array.isArray(node)) {
      return node.map(getReactNodeText).join(" ");
   }
   if (React.isValidElement(node)) {
      const props = node.props as any;
      // Components like EmployeeSelectOption pass label via props, not children
      const fromProps = [props?.name, props?.email, props?.label, props?.title]
         .filter((v) => typeof v === "string" && v.trim())
         .join(" ");
      const fromChildren = props?.children ? getReactNodeText(props.children) : "";
      return [fromProps, fromChildren].filter(Boolean).join(" ").trim();
   }
   return "";
};

const SelectItem = React.forwardRef<
   React.ElementRef<typeof SelectPrimitive.Item>,
   React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, value, textValue, ...props }, ref) => {
   const context = React.useContext(SearchContext);
   const rootSearchContext = React.useContext(SelectSearchContext);
   const collectItem = React.useContext(ItemsCollectorContext);

   const itemText = textValue || getReactNodeText(children);

    let isHidden = false;
    if (context?.showSearch && context.searchValue) {
       const isSelected = rootSearchContext && value !== undefined && rootSearchContext.selectedValue === value;
       const search = context.searchValue.toLowerCase();
       if (!itemText.toLowerCase().includes(search)) {
          if (isSelected) {
             isHidden = true;
          } else {
             return null;
          }
       }
    }

    collectItem?.({
       value: String(value),
       text: itemText,
       isHidden,
    });

   return (
      <SelectPrimitive.Item
         ref={ref}
         value={value}
         textValue={itemText}
         title={itemText.trim() || undefined}
         className={cn(
            "relative flex w-full min-w-0 cursor-default select-none items-center overflow-hidden rounded-sm py-1.5 pl-3 pr-2 mb-1 last:mb-0 text-sm outline-none focus:outline-none focus-visible:outline-none focus:bg-primary/20 data-[highlighted]:bg-primary/20 data-[state=checked]:bg-primary/20 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
            className,
            "rtl:flex-row-reverse"
         )}
         style={isHidden ? { display: "none" } : undefined}
         {...props}
      >
         <SelectPrimitive.ItemText className="block w-full min-w-0">
            {children}
         </SelectPrimitive.ItemText>
      </SelectPrimitive.Item>
   );
});
SelectItem.displayName = "SelectItem";

const SelectSeparator = React.forwardRef<
   React.ElementRef<typeof SelectPrimitive.Separator>,
   React.ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(({ className, ...props }, ref) => (
   <SelectPrimitive.Separator ref={ref} className={cn("-mx-1 my-1 h-px bg-muted", className)} {...props} />
));
SelectSeparator.displayName = SelectPrimitive.Separator.displayName;

export {
   Select,
   SelectGroup,
   SelectValue,
   SelectTrigger,
   SelectContent,
   SelectLabel,
   SelectItem,
   SelectSeparator,
   SelectScrollUpButton,
   SelectScrollDownButton,
};
