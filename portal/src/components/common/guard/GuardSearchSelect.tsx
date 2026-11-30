"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";

export type GuardOption = {
    _id: string;
    name: string;
    email?: string;
    /** Optional secondary label (e.g. Site Management name). Shown instead of email when set. */
    detail?: string;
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
    containerClassName?: string;
    /** When selected._id equals this value the clear (×) button is hidden */
    clearSentinelId?: string;
    remote?: boolean;
    onSearchChange?: (value: string) => void;
    onListEnd?: () => void;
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
    containerClassName = "w-fit",
    clearSentinelId,
    remote = false,
    onSearchChange,
    onListEnd,
}: GuardSearchSelectProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [remembered, setRemembered] = useState<GuardOption | null>(null);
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

    const selectedFromList = allOptions.find((g) => g._id === value);
    const selected =
        selectedFromList || (remembered && remembered._id === value ? remembered : undefined);

    const filteredOptions = remote
        ? allOptions
        : allOptions.filter((guard) => {
              const term = searchTerm.trim().toLowerCase();
              if (!term) return true;
              return (
                  (guard.name || "").toLowerCase().includes(term) ||
                  (guard.detail?.toLowerCase().includes(term) ?? false) ||
                  (guard.email?.toLowerCase().includes(term) ?? false)
              );
          });

    const onSearchChangeRef = useRef(onSearchChange);
    onSearchChangeRef.current = onSearchChange;

    useEffect(() => {
        if (value) return;
        setRemembered(null);
        setSearchTerm("");
        setIsOpen(false);
    }, [value]);

    useEffect(() => {
        if (!onSearchChangeRef.current) return;
        const timer = setTimeout(() => onSearchChangeRef.current?.(searchTerm), 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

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
        const option = allOptions.find((guard) => guard._id === guardId) || null;
        setRemembered(option);
        onChange(guardId);
        setIsOpen(false);
        setSearchTerm("");
    };

    return (
        <div className={cn("relative min-w-0 max-w-full", isOpen && "z-30", containerClassName)} ref={containerRef}>
            <div
                className={cn(
                    "flex h-10 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-sm cursor-text overflow-hidden",
                    "focus-within:outline-none focus-within:ring-1 focus-within:ring-input",
                    disabled && "cursor-not-allowed opacity-50",
                    triggerClassName
                )}
                onClick={() => {
                    if (disabled || isLoading) return;
                    setIsOpen((open) => {
                        const next = !open;
                        if (next) setTimeout(() => inputRef.current?.focus(), 0);
                        else setSearchTerm("");
                        return next;
                    });
                }}
            >
                {selected ? (
                    <span className="flex-1 min-w-0 truncate text-md" title={selected.name}>
                        {selected.name}
                    </span>
                ) : (
                    <span className="flex-1 min-w-0 truncate text-sm text-muted-foreground">
                        {placeholder}
                    </span>
                )}
                {isLoading ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
                ) : (
                    <ChevronDown
                        className={cn(
                            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                            isOpen && "rotate-180"
                        )}
                    />
                )}
            </div>

            {isOpen && !disabled && !isLoading && (
                <div className="absolute z-50 left-0 top-full mt-1 w-max min-w-full max-w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-md border border-border bg-card shadow-lg">
                    <div className="border-b border-border p-2">
                        <input
                            ref={inputRef}
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            placeholder={searchPlaceholder}
                            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-input"
                            aria-label={searchPlaceholder}
                        />
                    </div>
                    <div
                        className="max-h-60 overflow-y-auto overflow-x-hidden p-1 min-w-0"
                        onScroll={(event) => {
                            if (!onListEnd) return;
                            const element = event.currentTarget;
                            if (element.scrollHeight - element.clientHeight - element.scrollTop < 40) {
                                onListEnd();
                            }
                        }}
                    >
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((guard) => {
                                const email = guard.email?.trim() || "";
                                const label = guard.name || email || "-";
                                return (
                                <button
                                    key={guard._id}
                                    type="button"
                                    title={email && guard.name ? `${guard.name} (${email})` : label}
                                    className={cn(
                                        "flex w-full max-w-full min-w-0 items-center justify-between gap-3 overflow-hidden rounded-sm px-3 py-2 text-left text-sm hover:bg-primary/20",
                                        value === guard._id && "bg-primary/10 font-medium"
                                    )}
                                    onClick={() => handleSelect(guard._id)}
                                >
                                    <TableTruncatedCell value={guard.name || "-"} className="text-sm min-w-0 flex-1" />
                                    {email ? (
                                        <span className="shrink-0 text-xs text-muted-foreground truncate max-w-[11rem]">
                                            ({email})
                                        </span>
                                    ) : null}
                                </button>
                                );
                            })
                        ) : (
                            <div className="px-3 py-2 text-sm text-muted-foreground text-center">{noResultsText}</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
