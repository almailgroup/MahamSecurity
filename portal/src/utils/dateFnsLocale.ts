import { format } from "date-fns";
import { ar, enUS, hi } from "date-fns/locale";
import type { Locale } from "date-fns";
import { formatLocalizedNumber, localizeDigitString } from "@/utils/numeralUtils";

/** date-fns locale for portal UI language (ar / hi / en; ur falls back to en + digit shaping). */
export function resolveDateFnsLocale(lng?: string | null): Locale {
    switch (lng) {
        case "ar":
            return ar;
        case "hi":
            return hi;
        default:
            return enUS;
    }
}

/** Shared react-day-picker formatters — month/weekday names + locale digits. */
export function buildDayPickerFormatters(lng: string, locale: Locale) {
    return {
        formatDay: (day: Date) => localizeDigitString(format(day, "d", { locale }), lng),
        formatWeekdayName: (day: Date) => format(day, "EEE", { locale }),
        formatCaption: (date: Date) =>
            localizeDigitString(format(date, "LLLL yyyy", { locale }), lng),
    };
}

export function formatLocalizedMonthLabel(monthIndex: number, lng: string, locale: Locale): string {
    return format(new Date(2000, monthIndex, 1), "LLLL", { locale });
}

export function formatLocalizedYearLabel(year: number, lng: string): string {
    return formatLocalizedNumber(year, lng);
}
