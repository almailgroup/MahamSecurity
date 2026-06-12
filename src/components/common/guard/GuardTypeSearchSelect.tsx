"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type GuardTypeOption = {
    _id: string;
    title: string;
    isActive?: number;
};

type GuardTypeSearchSelectProps = {
    guardTypes: GuardTypeOption[];
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    searchPlaceholder: string;
    noResultsText: string;
    isLoading?: boolean;
    disabled?: boolean;
    triggerClassName?: string;
    extraOption?: GuardTypeOption | null;
    /** When selected._id equals this value the clear (×) button is hidden */
    clearSentinelId?: string;
};

export const GuardTypeSearchSelect = ({
    guardTypes,
    value,
    onChange,
    placeholder,
    searchPlaceholder,
    noResultsText,
    isLoading = false,
    disabled = false,
    triggerClassName = "",
    extraOption = null,
    clearSentinelId,
}: GuardTypeSearchSelectProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const allOptions = useMemo(() => {
        const map = new Map<string, GuardTypeOption>();
        guardTypes.forEach((gt) => {
            if (gt?._id) {
                map.set(gt._id, gt);
            }
        });
        if (extraOption?._id && !map.has(extraOption._id)) {
            map.set(extraOption._id, extraOption);
        }
        return Array.from(map.values());
    }, [guardTypes, extraOption]);

    const getOptionTitle = (option: GuardTypeOption) => option.title?.trim() ?? "";

    const selected = allOptions.find((gt) => gt._id === value);

    const filteredOptions = allOptions.filter((gt) =>
        getOptionTitle(gt).toLowerCase().includes(searchTerm.trim().toLowerCase())
    );

    const updatePosition = () => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        setDropdownStyle({
            position: "fixed",
            top: rect.bottom + 4,
            left: rect.left,
            width: rect.width,
            zIndex: 9999,
        });
    };

    useEffect(() => {
        if (isOpen) {
            updatePosition();
            window.addEventListener("scroll", updatePosition, true);
            window.addEventListener("resize", updatePosition);
        }
        return () => {
            window.removeEventListener("scroll", updatePosition, true);
            window.removeEventListener("resize", updatePosition);
        };
    }, [isOpen]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node;
            const dropdownEl = document.getElementById("guard-type-search-dropdown-portal");
            if (
                containerRef.current &&
                !containerRef.current.contains(target) &&
                (!dropdownEl || !dropdownEl.contains(target))
            ) {
                setIsOpen(false);
                setSearchTerm("");
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleSelect = (guardTypeId: string) => {
        onChange(guardTypeId);
        setIsOpen(false);
        setSearchTerm("");
    };

    const dropdown = isOpen && !disabled && !isLoading ? (
        <div
            id="guard-type-search-dropdown-portal"
            style={dropdownStyle}
            className="bg-card border border-border rounded-md shadow-lg max-h-60 overflow-auto"
        >
            {filteredOptions.length > 0 ? (
                <div className="p-1">
                    {filteredOptions.map((gt) => (
                        <button
                            key={gt._id}
                            type="button"
                            className={cn(
                                "w-full text-left px-3 py-2 text-sm rounded-sm hover:bg-primary/20",
                                value === gt._id && "bg-primary/10 font-medium"
                            )}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelect(gt._id)}
                        >
                            {getOptionTitle(gt) || "—"}
                        </button>
                    ))}
                </div>
            ) : (
                <div className="px-3 py-2 text-sm text-muted-foreground text-center">{noResultsText}</div>
            )}
        </div>
    ) : null;

    return (
        <div className="relative" ref={containerRef}>
            <div
                className={cn(
                    "flex h-10 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm cursor-text",
                    "focus-within:outline-none focus-within:ring-1 focus-within:ring-input",
                    disabled && "cursor-not-allowed opacity-50",
                    triggerClassName
                )}
                onClick={() => {
                    if (!disabled && !isLoading) {
                        if (isOpen) {
                            setIsOpen(false);
                            setSearchTerm("");
                        } else {
                            setIsOpen(true);
                            setTimeout(() => inputRef.current?.focus(), 0);
                        }
                    }
                }}
            >
                {selected && !isOpen ? (
                    <span className="flex-1 truncate text-md">{getOptionTitle(selected) || "—"}</span>
                ) : (
                    <input
                        ref={inputRef}
                        type="text"
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setIsOpen(true);
                        }}
                        onFocus={() => {
                            setIsOpen(true);
                            updatePosition();
                        }}
                        placeholder={selected ? getOptionTitle(selected) || searchPlaceholder : isLoading ? "..." : searchPlaceholder}
                        className="flex-1 min-w-0 bg-transparent border-none outline-none text-sm placeholder:text-muted-foreground"
                        disabled={disabled || isLoading}
                    />
                )}
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
            </div>

            {typeof window !== "undefined" && createPortal(dropdown, document.body)}
        </div>
    );
};
