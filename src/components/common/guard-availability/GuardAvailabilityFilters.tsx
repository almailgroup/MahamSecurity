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
import { localizeDigitString } from "@/utils/numeralUtils";

type GuardAvailabilityFiltersProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
    searchPlaceholderKey?: string;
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
    searchPlaceholderKey = "dashboard.search_guard_name_placeholder",
    searchInputValue,
    daysFilter,
    onSearchInputChange,
    onSearchSubmit,
    onSearchClear,
    onDaysFilterChange,
    daysOrder = DEFAULT_DAYS_ORDER,
}: GuardAvailabilityFiltersProps) => (
    <div className="flex w-full flex-col items-stretch gap-2">
        <div className="w-full max-w-[320px]">
            <SearchInput
                placeholder={t(searchPlaceholderKey)}
                value={searchInputValue}
                onChange={onSearchInputChange}
                onSearch={onSearchSubmit}
                onClear={onSearchClear}
                className="w-full"
            />
        </div>
        <div className="flex flex-nowrap items-center justify-start gap-2 overflow-visible">
            <div className="relative w-[180px] min-w-[180px]">
                <Select
                    value={daysFilter}
                    onValueChange={(value) =>
                        onDaysFilterChange(value === " " || !value.trim() ? "" : value.trim())
                    }
                >
                    <SelectTrigger className="input-class text-muted w-full">
                        <SelectValue
                            placeholder={
                                t("dashboard.filter_days_placeholder") || "Filter by days"
                            }
                        />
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
                                        {localizeDigitString(
                                            day === 1
                                                ? t("dashboard.filter_days_option_one")
                                                : t("dashboard.filter_days_option_other", {
                                                      count: day,
                                                  }),
                                            lng
                                        )}
                                    </SelectItem>
                                )
                            )}
                        </SelectGroup>
                    </SelectContent>
                </Select>
            </div>
        </div>
    </div>
);

export default GuardAvailabilityFilters;
