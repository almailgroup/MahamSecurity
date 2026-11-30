"use client";

import type React from "react";

import { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface Option {
  _id: string;
  title: string;
}

interface ModalMultiSelectProps {
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  instructionText?: string;
  showInstruction?: boolean;
  showSelectAll?: boolean;
  selectAllLabel?: string;
  deselectAllLabel?: string;
}

const MENU_MAX_HEIGHT = 240;

/**
 * Multi-select tuned for dialogs/modals:
 * - portals the menu to document.body (avoids dialog overflow clipping)
 * - keeps menu scroll position stable
 * - optional Select All / Deselect All
 */
export function ModalMultiSelect({
  options = [],
  value = [],
  onChange,
  placeholder = "Select options...",
  disabled = false,
  className,
  instructionText,
  showInstruction = false,
  showSelectAll = false,
  selectAllLabel = "Select All",
  deselectAllLabel = "Deselect All",
}: ModalMultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOptions = options.filter((option) => {
    if (Array.isArray(value)) {
      return value.some((val: any) => {
        if (typeof val === "string") {
          return val === option._id;
        }
        return val._id === option._id;
      });
    }
    return false;
  });

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < 160 && spaceAbove > spaceBelow;
    const available = Math.max(120, (openUp ? spaceAbove : spaceBelow) - 8);
    const maxHeight = Math.min(MENU_MAX_HEIGHT, available);

    setMenuStyle({
      position: "fixed",
      left: rect.left,
      width: rect.width,
      zIndex: 100,
      maxHeight,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 4, top: "auto" }
        : { top: rect.bottom + 4, bottom: "auto" }),
    });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();

    const handleReposition = (event?: Event) => {
      // Ignore scrolls inside the menu itself — repositioning re-renders and resets scrollTop
      if (event?.type === "scroll") {
        const target = event.target as Node | null;
        if (target && menuRef.current?.contains(target)) return;
      }
      updateMenuPosition();
    };

    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [isOpen, updateMenuPosition, options.length, value.length, searchTerm]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
      setSearchTerm("");
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const searchMatchedOptions = options.filter((option) => {
    const title = (option?.title || "").toLowerCase();
    return title.includes((searchTerm || "").toLowerCase());
  });

  const showPlaceholder = selectedOptions.length === 0 && searchTerm === "";

  const filteredOptions = searchMatchedOptions.filter((option) => {
    const notSelected = Array.isArray(value) ? !value.includes(option._id) : true;
    return notSelected;
  });

  const allVisibleSelected =
    searchMatchedOptions.length > 0 &&
    searchMatchedOptions.every((option) => value.includes(option._id));

  const handleSelect = (optionId: string) => {
    if (!value.includes(optionId)) {
      onChange([...value, optionId]);
    }
    setSearchTerm("");
  };

  const handleSelectAll = () => {
    const visibleIds = searchMatchedOptions.map((option) => option._id);
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      onChange(value.filter((id) => !visibleSet.has(id)));
    } else {
      onChange(Array.from(new Set([...value, ...visibleIds])));
    }
    setSearchTerm("");
  };

  const handleRemove = (optionId: string) => {
    onChange(value.filter((id) => id !== optionId));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && searchTerm === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const menu =
    isOpen &&
    !disabled &&
    typeof document !== "undefined" &&
    createPortal(
      <div
        ref={menuRef}
        data-modal-multi-select-content=""
        role="listbox"
        style={menuStyle}
        className="bg-card border border-border rounded-md shadow-lg overflow-y-auto overscroll-contain pointer-events-auto"
        onWheel={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
      >
        {showInstruction && instructionText ? (
          <div className="px-3 py-2 text-sm text-muted-foreground">{instructionText}</div>
        ) : (
          <div className="p-1">
            {showSelectAll && searchMatchedOptions.length > 0 ? (
              <div
                role="option"
                className="flex items-center justify-between px-2 py-2 text-sm cursor-pointer hover:bg-primary/20 rounded-sm font-medium border-b border-border mb-1"
                onClick={handleSelectAll}
              >
                <span>{allVisibleSelected ? deselectAllLabel : selectAllLabel}</span>
              </div>
            ) : null}
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option) => (
                <div
                  key={option._id}
                  role="option"
                  className="flex items-center justify-between px-2 py-2 text-sm cursor-pointer hover:bg-primary/20 hover:text-white-foreground rounded-sm"
                  onClick={() => handleSelect(option._id)}
                >
                  <span>{option.title}</span>
                </div>
              ))
            ) : (
              <div className="p-2 text-sm text-center text-muted-foreground">
                {searchTerm
                  ? "No options found"
                  : allVisibleSelected
                    ? "All options selected"
                    : "No more options available"}
              </div>
            )}
          </div>
        )}
      </div>,
      document.body
    );

  return (
    <div className={cn("relative", className)} ref={containerRef}>
      <div
        ref={triggerRef}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md border border-border bg-background px-3 text-sm",
          selectedOptions.length > 0 ? "min-h-10 py-2" : "h-10",
          "cursor-text",
          disabled && "cursor-not-allowed opacity-50",
          className
        )}
        onClick={() => {
          if (!disabled) {
            setIsOpen(true);
            inputRef.current?.focus();
          }
        }}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
          {selectedOptions.map((option) => (
            <div
              key={option._id}
              className="inline-flex items-center gap-1 bg-primary/20 text-primary px-2 py-1 rounded-md text-xs font-medium"
            >
              <span>{option.title}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-4 w-4 p-0 hover:bg-primary hover:text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove(option._id);
                }}
                disabled={disabled}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ))}

          <div className="relative min-w-[120px] flex-1">
            {showPlaceholder ? (
              <span className="pointer-events-none absolute inset-y-0 start-0 flex items-center truncate text-sm text-muted-foreground">
                {placeholder}
              </span>
            ) : null}
            <input
              ref={inputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full bg-transparent border-none outline-none text-sm"
              disabled={disabled}
              onFocus={() => setIsOpen(true)}
            />
          </div>
        </div>

        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground opacity-50 transition-transform",
            isOpen && "rotate-180"
          )}
        />
      </div>

      {menu}
    </div>
  );
}
