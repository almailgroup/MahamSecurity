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
    t: (key: string) => string;
    lng: string;
    searchName: string;
    daysFilter: string;
    onSearchNameChange: (value: string) => void;
    onDaysFilterChange: (value: string) => void;
    onClear: () => void;
    daysOrder?: Array<number | "free">;
};

const DEFAULT_DAYS_ORDER: Array<number | "free"> = [7, 6, 5, 4, 3, 2, 1, "free"];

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
    <div className="flex flex-col gap-3 w-full sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium mb-1.5">{t("dashboard.search_guard_name")}</label>
            <Input
                value={searchName}
                onChange={(e) => onSearchNameChange(e.target.value)}
                placeholder={t("dashboard.search_guard_name_placeholder")}
                className="h-10"
            />
        </div>
        <div className="w-full sm:w-[180px]">
            <label className="block text-sm font-medium mb-1.5">{t("dashboard.filter_days")}</label>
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
                                {convertToArabicNumerals(String(day), lng)}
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
