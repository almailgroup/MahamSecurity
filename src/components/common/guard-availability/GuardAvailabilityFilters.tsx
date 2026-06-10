"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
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
    <div className="flex flex-col gap-3 w-full sm:flex-row sm:flex-wrap sm:items-center">
        <div className="w-full sm:w-[180px]">
            <Input
                value={searchName}
                onChange={(e) => onSearchNameChange(e.target.value)}
                placeholder={t("dashboard.search_guard_name_placeholder")}
                className="h-10"
            />
        </div>
        <div className="w-full sm:w-[180px]">
            <Select value={daysFilter || undefined} onValueChange={onDaysFilterChange}>
                <SelectTrigger className="input-class h-10 text-sm">
                    <SelectValue placeholder={t("dashboard.filter_days_placeholder")} />
                </SelectTrigger>
                <SelectContent>
                    {daysOrder.map((day) =>
                        day === "free" ? (
                            <SelectItem key="free" value="free">
                                {t("dashboard.free_guard")}
                            </SelectItem>
                        ) : (
                            <SelectItem key={day} value={String(day)}>
                                {convertToArabicNumerals(
                                    day === 1
                                        ? t("dashboard.filter_days_option_one")
                                        : t("dashboard.filter_days_option_other", { count: day }),
                                    lng
                                )}
                            </SelectItem>
                        )
                    )}
                </SelectContent>
            </Select>
        </div>
        <Button type="button" variant="outline" className="h-10" onClick={onClear}>
            {t("dashboard.clear_filters")}
        </Button>
    </div>
);

export default GuardAvailabilityFilters;
