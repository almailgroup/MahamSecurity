"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";

export type GuardOption = {
    _id: string;
    name: string;
    email?: string;
};

type GuardSearchSelectProps = {
    guards: GuardOption[];
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    searchPlaceholder: string;
    noResultsText: string;
    isLoading?: boolean;
    disabled?: boolean;
    extraOption?: GuardOption | null;
    triggerClassName?: string;
    /** When selected._id equals this value the clear (×) button is hidden */
    clearSentinelId?: string;
};

export const GuardSearchSelect = ({
    guards,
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
}: GuardSearchSelectProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const allOptions = useMemo(() => {
        const map = new Map<string, GuardOption>();
        // extraOption (e.g. "All") ne sabse pehle add karo
        if (extraOption) {
            map.set(extraOption._id, extraOption);
        }
        guards.forEach((g) => map.set(g._id, g));
        return Array.from(map.values());
    }, [guards, extraOption]);

    const selected = allOptions.find((g) => g._id === value);

    const filteredOptions = allOptions.filter((guard) => {
        const term = searchTerm.trim().toLowerCase();
        if (!term) return true;
        return (
            guard.name.toLowerCase().includes(term) ||
            (guard.email?.toLowerCase().includes(term) ?? false)
        );
    });

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node;
            if (containerRef.current && !containerRef.current.contains(target)) {
                setIsOpen(false);
                setSearchTerm("");
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleSelect = (guardId: string) => {
        onChange(guardId);
        setIsOpen(false);
        setSearchTerm("");
    };

    return (
        <div className="relative w-fit min-w-0 max-w-full" ref={containerRef}>
            <div
                className={cn(
                    "flex h-10 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-sm cursor-text overflow-hidden",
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
                    <span className="flex-1 min-w-0 truncate text-md" title={selected.name}>
                        {selected.name}
                    </span>
                ) : !isOpen ? (
                    <span className="flex-1 min-w-0 truncate text-sm text-muted-foreground">
                        {isLoading ? "..." : placeholder}
                    </span>
                ) : (
                    <input
                        ref={inputRef}
                        type="text"
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setIsOpen(true);
                        }}
                        onFocus={() => setIsOpen(true)}
                        placeholder={searchPlaceholder}
                        className="flex-1 min-w-0 bg-transparent border-none outline-none text-sm placeholder:text-muted-foreground"
                        disabled={disabled || isLoading}
                        aria-label={placeholder}
                    />
                )}
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
            </div>

            {isOpen && !disabled && !isLoading && (
                <div className="absolute z-50 left-0 top-full mt-1 w-max min-w-full max-w-[min(90vw,22rem)] overflow-hidden rounded-md border border-border bg-card shadow-lg">
                    <div className="max-h-60 overflow-y-auto overflow-x-hidden p-1 min-w-0">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((guard) => (
                                <button
                                    key={guard._id}
                                    type="button"
                                    title={guard.email ? `${guard.name} (${guard.email})` : guard.name}
                                    className={cn(
                                        "flex w-full max-w-full min-w-0 items-center justify-between gap-3 overflow-hidden rounded-sm px-3 py-2 text-left text-sm hover:bg-primary/20",
                                        value === guard._id && "bg-primary/10 font-medium"
                                    )}
                                    onClick={() => handleSelect(guard._id)}
                                >
                                    <TableTruncatedCell value={guard.name} className="text-sm min-w-0 flex-1" />
                                    {guard.email ? (
                                        <span className="shrink-0 text-xs text-muted-foreground truncate max-w-[10rem]">
                                            ({guard.email})
                                        </span>
                                    ) : null}
                                </button>
                            ))
                        ) : (
                            <div className="px-3 py-2 text-sm text-muted-foreground text-center">{noResultsText}</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
