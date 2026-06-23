import { useEffect } from "react";

/**
 * Headless UI `<Dialog>` calls `onClose` for both backdrop clicks and Escape.
 * Use `onClose={() => {}}` to ignore outside clicks, then call this hook so Escape still closes.
 */
export function useHeadlessDialogEscapeClose(open: boolean, onEscapeClose: () => void) {
   useEffect(() => {
      if (!open) return;
      const handleKeyDown = (e: KeyboardEvent) => {
         if (e.key !== "Escape") return;
         if (document.querySelector(".swal2-container")) return;
         e.stopImmediatePropagation();
         onEscapeClose();
      };
      document.addEventListener("keydown", handleKeyDown, true);
      return () => document.removeEventListener("keydown", handleKeyDown, true);
   }, [open, onEscapeClose]);
}
