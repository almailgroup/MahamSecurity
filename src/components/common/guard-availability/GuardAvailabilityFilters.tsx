"use client";

import { SearchInput } from "@/components/ui/search-input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { X } from "lucide-react";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { cn } from "@/lib/utils";

type GuardAvailabilityFiltersProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
    searchInputValue: string;
    daysFilter: string;
    onSearchInputChange: (value: string) => void;
    onSearchSubmit: () => void;
    onSearchClear: () => void;
    onDaysFilterChange: (value: string) => void;
    daysOrder?: Array<number | "free">;
};

const DEFAULT_DAYS_ORDER: Array<number | "free"> = ["free", 1, 2, 3, 4, 5, 6, 7];

const GuardAvailabilityFilters = ({
    t,
    lng,
    searchInputValue,
    daysFilter,
    onSearchInputChange,
    onSearchSubmit,
    onSearchClear,
    onDaysFilterChange,
    daysOrder = DEFAULT_DAYS_ORDER,
}: GuardAvailabilityFiltersProps) => (
    <div className="flex w-full flex-col gap-2">
        <div className="w-full">
            <SearchInput
                placeholder={t("dashboard.search_guard_name_placeholder")}
                value={searchInputValue}
                onChange={onSearchInputChange}
                onSearch={onSearchSubmit}
                onClear={onSearchClear}
                className="w-full"
            />
        </div>
        <div className="flex flex-nowrap items-center justify-start gap-2 overflow-visible">
            <div className="relative w-[150px] min-w-[150px]">
                <Select
                    value={daysFilter || " "}
                    onValueChange={(value) => onDaysFilterChange(value.trim())}
                >
                    <SelectTrigger
                        className={cn("input-class text-muted w-full", daysFilter && "pe-8")}
                    >
                        <SelectValue placeholder={t("dashboard.filter_days_placeholder")} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectGroup>
                            <SelectItem value=" ">{t("common.all")}</SelectItem>
                            {daysOrder.map((day) =>
                                day === "free" ? (
                                    <SelectItem key="free" value="free">
                                        {t("dashboard.free_guard")}
                                    </SelectItem>
                                ) : (
                                    <SelectItem key={day} value={String(day)} className="text-sm">
                                        {convertToArabicNumerals(
                                            day === 1
                                                ? t("dashboard.filter_days_option_one")
                                                : t("dashboard.filter_days_option_other", { count: day }),
                                            lng
                                        )}
                                    </SelectItem>
                                )
                            )}
                        </SelectGroup>
                    </SelectContent>
                </Select>
                {daysFilter && (
                    <button
                        type="button"
                        className="absolute end-8 top-1/2 z-10 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onDaysFilterChange("");
                        }}
                    >
                        <X className="h-4 w-4" />
                        <span className="sr-only">Clear filter</span>
                    </button>
                )}
            </div>
        </div>
    </div>
);

export default GuardAvailabilityFilters;
