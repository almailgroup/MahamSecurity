"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type GuardSiteOption = {
    _id: string;
    name: string;
};

type GuardSiteSearchSelectProps = {
    sites: GuardSiteOption[];
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    searchPlaceholder: string;
    noResultsText: string;
    isLoading?: boolean;
    disabled?: boolean;
    extraOption?: GuardSiteOption | null;
    triggerClassName?: string;
    /** When selected._id equals this value the clear (×) button is hidden */
    clearSentinelId?: string;
};

export const GuardSiteSearchSelect = ({
    sites,
    value,
    onChange,
    placeholder,
    searchPlaceholder,
    noResultsText,
    isLoading = false,
    disabled = false,
    extraOption = null,
    triggerClassName = "",
    clearSentinelId,
}: GuardSiteSearchSelectProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const allOptions = useMemo(() => {
        const map = new Map<string, GuardSiteOption>();
        sites.forEach((s) => map.set(s._id, s));
        if (extraOption && !map.has(extraOption._id)) {
            map.set(extraOption._id, extraOption);
        }
        return Array.from(map.values());
    }, [sites, extraOption]);

    const selected = allOptions.find((s) => s._id === value);

    const filteredOptions = allOptions.filter((site) =>
        site.name.toLowerCase().includes(searchTerm.trim().toLowerCase())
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
            const dropdownEl = document.getElementById("guard-site-search-dropdown-portal");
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

    const handleSelect = (siteId: string) => {
        onChange(siteId);
        setIsOpen(false);
        setSearchTerm("");
    };

    const dropdown = isOpen && !disabled && !isLoading ? (
        <div
            id="guard-site-search-dropdown-portal"
            style={dropdownStyle}
            className="bg-card border border-border rounded-md shadow-lg max-h-60 overflow-auto"
        >
            {filteredOptions.length > 0 ? (
                <div className="p-1">
                    {filteredOptions.map((site) => (
                        <button
                            key={site._id}
                            type="button"
                            className={cn(
                                "w-full text-left px-3 py-2 text-sm rounded-sm hover:bg-primary/20",
                                value === site._id && "bg-primary/10 font-medium"
                            )}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelect(site._id)}
                        >
                            {site.name}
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
                    <span className="flex-1 truncate text-md">{selected.name}</span>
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
                        placeholder={selected ? selected.name : isLoading ? "..." : searchPlaceholder}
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
