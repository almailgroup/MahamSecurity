"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
   React.ElementRef<typeof DialogPrimitive.Overlay>,
   React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
   <DialogPrimitive.Overlay
      ref={ref}
      className={cn(
         "fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
         className
      )}
      {...props}
   />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
   React.ElementRef<typeof DialogPrimitive.Content>,
   React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { closeIconClassName?: any; closeButton?: any }
>(({ className, children, closeIconClassName, closeButton, onPointerDownOutside, onInteractOutside, ...props }, ref) => {
   const isPortaledSelectInteraction = (event: { target: EventTarget | null }) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest) return false;
      return Boolean(
         target.closest("[data-radix-select-content]") ||
            target.closest("[data-radix-popper-content-wrapper]") ||
            target.closest("[data-multi-select-content]") ||
            target.closest("[role='listbox']")
      );
   };

   return (
   <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
         ref={ref}
         className={cn(
            "fixed left-[50%] top-[50%] z-50 w-full max-w-lg translate-x-[-50%] translate-y-[-50%] border border-border bg-white dark:bg-[#050505] p-0 shadow-lg dark:shadow-secondary/30 duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] rounded-2xl",
            className
         )}
          onPointerDownOutside={(event) => {
            // Allow Radix Select (portaled) item clicks inside dialogs.
            if (!isPortaledSelectInteraction(event)) {
               event.preventDefault();
            }
            onPointerDownOutside?.(event);
         }}
         onInteractOutside={(event) => {
            if (!isPortaledSelectInteraction(event)) {
               event.preventDefault();
            }
            onInteractOutside?.(event);
         }}
         {...props}
      >
         {children}
         {closeButton && (
            <DialogPrimitive.Close
               className={cn(
                  "absolute end-4 top-4 z-50 w-8 h-8 flex-shrink-0 rounded-full border-0 p-0 flex items-center justify-center bg-secondary/20 text-secondary shadow-none outline-none ring-0 ring-offset-0 hover:bg-secondary hover:text-white focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 transition-colors disabled:pointer-events-none",
                  closeIconClassName
               )}
            >
               <X className="h-4 w-4" />
               <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
         )}
      </DialogPrimitive.Content>
   </DialogPortal>
   );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
   <div className={cn("flex items-center justify-between px-6 py-3 border-b border-border", className)} {...props}>
      <div className="flex flex-col space-y-1.5 text-center sm:text-left">
         {children}
      </div>
      <DialogPrimitive.Close className="w-8 h-8 flex-shrink-0 rounded-full border-0 p-0 flex items-center justify-center bg-secondary/20 text-secondary shadow-none outline-none ring-0 ring-offset-0 hover:bg-secondary hover:text-white focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 dark:text-white dark:bg-white/10 dark:hover:bg-white/20 transition-colors">
         <X className="h-4 w-4" />
         <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
   </div>
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
   <div className={cn("px-6 pb-6 pt-0 mt-auto", className)} {...props}>
      <div className="border-t border-border pt-4 flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 w-full">
         {children}
      </div>
   </div>
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
   React.ElementRef<typeof DialogPrimitive.Title>,
   React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
   <DialogPrimitive.Title
      ref={ref}
      className={cn("text-xl font-semibold text-gray-900 dark:text-white leading-none tracking-tight", className)}
      {...props}
   />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
   React.ElementRef<typeof DialogPrimitive.Description>,
   React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
   <DialogPrimitive.Description ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
   Dialog,
   DialogPortal,
   DialogOverlay,
   DialogClose,
   DialogTrigger,
   DialogContent,
   DialogHeader,
   DialogFooter,
   DialogTitle,
   DialogDescription,
};
