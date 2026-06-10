"use client";

import { Checkbox } from "@/components/ui/checkbox";
import {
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
    const selected = sanitizeWeekOffDays(value);

    const toggleDay = (day: WeekOffDay) => {
        if (selected.includes(day)) {
            onChange(selected.filter((d) => d !== day));
            return;
        }
        onChange(sanitizeWeekOffDays([...selected, day]));
    };

    return (
        <div className="flex flex-wrap gap-x-5 gap-y-3">
            {WEEK_OFF_DAYS.map(({ value: day, labelKey }) => (
                <div key={day} className="flex items-center gap-2">
                    <Checkbox
                        id={`weekoff-day-${day}`}
                        checked={selected.includes(day)}
                        onCheckedChange={() => toggleDay(day)}
                    />
                    <label
                        htmlFor={`weekoff-day-${day}`}
                        className="text-sm cursor-pointer select-none"
                    >
                        {t(labelKey)}
                    </label>
                </div>
            ))}
        </div>
    );
}
