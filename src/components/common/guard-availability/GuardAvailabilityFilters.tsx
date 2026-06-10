"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Search, X } from "lucide-react";
import { convertToArabicNumerals } from "@/utils/numeralUtils";

type GuardAvailabilityFiltersProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
    searchName: string;
    daysFilter: string;
    onSearchNameChange: (value: string) => void;
    onDaysFilterChange: (value: string) => void;
    onClear: () => void;
    daysOrder?: Array<number | "free">;
};

const DEFAULT_DAYS_ORDER: Array<number | "free"> = ["free", 1, 2, 3, 4, 5, 6, 7];

const GuardAvailabilityFilters = ({
    t,
    lng,
    searchName,
    daysFilter,
    onSearchNameChange,
    onDaysFilterChange,
    onClear,
    daysOrder = DEFAULT_DAYS_ORDER,
}: GuardAvailabilityFiltersProps) => (
    <div className="flex w-full flex-nowrap items-center gap-2 overflow-visible">
        <div className="min-w-0 flex-[1_1_auto]">
            <div className="relative flex items-center w-[200px] min-w-[200px] max-w-full">
                <Input
                    value={searchName}
                    onChange={(e) => onSearchNameChange(e.target.value)}
                    onKeyDown={(ev) => {
                        if (ev.key === "Enter") {
                            onSearchNameChange(searchName);
                        }
                    }}
                    placeholder={t("dashboard.search_guard_name_placeholder")}
                    type="text"
                    className="pe-10 w-full"
                />
                <div className="absolute end-0 top-0 h-full flex items-center">
                    {searchName && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-full px-2 hover:bg-transparent"
                            onClick={() => onSearchNameChange("")}
                        >
                            <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                            <span className="sr-only">Clear search</span>
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-full px-3 hover:bg-transparent"
                        onClick={() => onSearchNameChange(searchName)}
                    >
                        <Search className="h-4 w-4 text-muted-foreground" />
                        <span className="sr-only">Search</span>
                    </Button>
                </div>
            </div>
        </div>
        <div className="min-w-0 flex-[1_1_auto]">
            <Select value={daysFilter || undefined} onValueChange={onDaysFilterChange}>
                <SelectTrigger className="input-class text-muted w-[150px] min-w-[150px]">
                    <SelectValue placeholder={t("dashboard.filter_days_placeholder")} />
                </SelectTrigger>
                <SelectContent>
                    <SelectGroup>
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
        </div>
        <div className="min-w-0 flex-[1_1_auto] shrink-0">
            <Button type="button" variant="outline" size="sm" onClick={onClear}>
                {t("common.clear")}
            </Button>
        </div>
    </div>
);

export default GuardAvailabilityFilters;
