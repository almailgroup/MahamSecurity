"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "react-query";
import { ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { countriesList } from "@/actions/authAction";

type CountryNationalityRecord = {
    _id?: string;
    name?: string;
    nationality?: string;
    code?: string;
};

type GuardNationalitySearchSelectProps = {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    searchPlaceholder: string;
    noResultsText: string;
    loadErrorText: string;
    disabled?: boolean;
    className?: string;
};

const fetchCountryNationalities = async (): Promise<CountryNationalityRecord[]> => {
    const response = await countriesList({ params: { isAll: 3 } });
    if (response?.status === 2) {
        throw new Error("Failed to load nationalities");
    }
    return (response?.data as CountryNationalityRecord[]) ?? [];
};

export const GuardNationalitySearchSelect = ({
    value,
    onChange,
    placeholder,
    searchPlaceholder,
    noResultsText,
    loadErrorText,
    disabled = false,
    className,
}: GuardNationalitySearchSelectProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const { data: countries = [], isLoading, isError } = useQuery(
        ["country-nationalities"],
        fetchCountryNationalities,
        {
            staleTime: 1000 * 60 * 60,
            retry: 1,
        }
    );

    const allOptions = useMemo(() => {
        const unique = new Set<string>();
        countries.forEach((country) => {
            const nationality = country.nationality?.trim();
            if (nationality) {
                unique.add(nationality);
            }
        });
        return Array.from(unique).sort((a, b) => a.localeCompare(b));
    }, [countries]);

    const selectedValue = useMemo(() => {
        const trimmed = value?.trim();
        if (!trimmed) {
            return "";
        }
        return allOptions.includes(trimmed) ? trimmed : "";
    }, [allOptions, value]);

    useEffect(() => {
        if (isLoading || allOptions.length === 0) {
            return;
        }
        const trimmed = value?.trim();
        if (trimmed && !allOptions.includes(trimmed)) {
            onChange("");
        }
    }, [isLoading, value, allOptions, onChange]);

    const filteredOptions = allOptions.filter((item) =>
        item.toLowerCase().includes(searchTerm.trim().toLowerCase())
    );

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
                setSearchTerm("");
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleSelect = (nationality: string) => {
        onChange(nationality);
        setIsOpen(false);
        setSearchTerm("");
    };

    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        onChange("");
        setSearchTerm("");
    };

    return (
        <div className="relative" ref={containerRef}>
            <div
                className={cn(
                    "flex h-10 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm cursor-text",
                    "focus-within:outline-none focus-within:ring-1 focus-within:ring-input",
                    disabled && "cursor-not-allowed opacity-50",
                    className
                )}
                onClick={() => {
                    if (!disabled && !isLoading) {
                        setIsOpen(true);
                        inputRef.current?.focus();
                    }
                }}
            >
                {selectedValue && !isOpen ? (
                    <span className="flex-1 truncate text-md">{selectedValue}</span>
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
                        placeholder={
                            selectedValue ||
                            (isLoading ? "..." : isError ? loadErrorText : searchPlaceholder || placeholder)
                        }
                        className="flex-1 min-w-0 bg-transparent border-none outline-none text-sm placeholder:text-muted-foreground"
                        disabled={disabled || isLoading}
                    />
                )}
                {selectedValue && !disabled && (
                    <button type="button" onClick={handleClear} className="text-muted-foreground hover:text-foreground">
                        <X className="h-4 w-4" />
                    </button>
                )}
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground", isOpen && "rotate-180")} />
            </div>

            {isOpen && !disabled && !isLoading && !isError && (
                <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-md shadow-lg max-h-60 overflow-auto">
                    {filteredOptions.length > 0 ? (
                        <div className="p-1">
                            {filteredOptions.map((nationality) => (
                                <button
                                    key={nationality}
                                    type="button"
                                    className={cn(
                                        "w-full text-left px-3 py-2 text-sm rounded-sm hover:bg-primary/20",
                                        selectedValue === nationality && "bg-primary/10 font-medium"
                                    )}
                                    onClick={() => handleSelect(nationality)}
                                >
                                    {nationality}
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="px-3 py-2 text-sm text-muted-foreground text-center">{noResultsText}</div>
                    )}
                </div>
            )}

            {isOpen && !disabled && isError && (
                <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-md shadow-lg">
                    <div className="px-3 py-2 text-sm text-muted-foreground text-center">{loadErrorText}</div>
                </div>
            )}
        </div>
    );
};
