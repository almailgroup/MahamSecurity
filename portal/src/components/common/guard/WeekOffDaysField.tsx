"use client";

import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import {
    MAX_WEEK_OFF_DAYS,
    sanitizeWeekOffDays,
    WEEK_OFF_DAYS,
    type WeekOffDay,
} from "@/lib/weekOffDays";

type WeekOffDaysFieldProps = {
    value: number[];
    onChange: (next: number[]) => void;
    t: (key: string) => string;
};

export function WeekOffDaysField({ value, onChange, t }: WeekOffDaysFieldProps) {
    const [limitMessage, setLimitMessage] = useState("");
    const selected = sanitizeWeekOffDays(value);
    const atMaxSelection = selected.length >= MAX_WEEK_OFF_DAYS;

    const toggleDay = (day: WeekOffDay) => {
        if (selected.includes(day)) {
            setLimitMessage("");
            onChange(selected.filter((d) => d !== day));
            return;
        }
        if (atMaxSelection) {
            setLimitMessage(t("guard_module.weekoff_max_days_exceeded"));
            return;
        }
        setLimitMessage("");
        onChange(sanitizeWeekOffDays([...selected, day]));
    };

    return (
        <div>
            <div className="flex flex-wrap gap-x-5 gap-y-3">
                {WEEK_OFF_DAYS.map(({ value: day, labelKey }) => {
                    const isSelected = selected.includes(day);
                    const isDisabled = atMaxSelection && !isSelected;

                    return (
                        <div key={day} className="flex items-center gap-2">
                            <Checkbox
                                id={`weekoff-day-${day}`}
                                checked={isSelected}
                                disabled={isDisabled}
                                onCheckedChange={() => toggleDay(day)}
                            />
                            <label
                                htmlFor={`weekoff-day-${day}`}
                                className={`text-sm select-none ${isDisabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
                            >
                                {t(labelKey)}
                            </label>
                        </div>
                    );
                })}
            </div>
            {limitMessage ? (
                <p className="pt-1 text-red-500 text-sm">{limitMessage}</p>
            ) : null}
        </div>
    );
}
