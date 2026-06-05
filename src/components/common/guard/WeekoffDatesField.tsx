"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { ar, enUS } from "date-fns/locale";
import { isRtlLanguage } from "@/i18n/settings";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, CalendarDays, X } from "lucide-react";
import {
  formatIsoDateDisplay,
  isWeekoffCalendarDaySelected,
  normalizeWeekoffDateKey,
  sortWeekoffDateValues,
  toWeekoffApiDateString,
} from "@/lib/weekoffDates";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { cn } from "@/lib/utils";
import {
  GUARD_PAIRED_FIELD_CONTROL_CLASS,
  GUARD_PAIRED_FIELD_HINT_CLASS,
  GUARD_PAIRED_FIELD_LABEL_CLASS,
} from "@/components/common/guard/guardFormFieldLayout";

function getMonthCells(year: number, monthIndex: number): ({ day: number; key: string } | null)[] {
  const first = new Date(year, monthIndex, 1);
  const startPad = first.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: ({ day: number; key: string } | null)[] = [];
  for (let i = 0; i < startPad; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ day: d, key });
  }
  return cells;
}

export type WeekoffDatesFieldProps = {
  value: string[];
  onChange: (next: string[]) => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  /** Company attendance timezone (e.g. Asia/Kolkata) — API UTC dates are shown in this zone. */
  attendanceTimezone?: string;
  /** Align label and trigger with join-date field in a two-column row */
  pairedLayout?: boolean;
  /** Render only control and selected dates (used inside GuardJoinWeekoffRow grid) */
  controlOnly?: boolean;
};

export function WeekoffDatesField({
  value,
  onChange,
  t,
  attendanceTimezone,
  pairedLayout = false,
  controlOnly = false,
}: WeekoffDatesFieldProps) {
  const params = useParams() as { lng?: string };
  const lng = params?.lng ?? "en";
  const locale = lng === "ar" ? ar : enUS;

  const monthLabels = useMemo(
    () =>
      Array.from({ length: 12 }, (_, monthIndex) =>
        format(new Date(2000, monthIndex, 1), "LLLL", { locale })
      ),
    [locale]
  );

  const weekDayLabels = useMemo(() => {
    const refSunday = new Date(2024, 0, 7);
    const labels: string[] = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(refSunday);
      day.setDate(refSunday.getDate() + i);
      labels.push(format(day, "EEE", { locale }));
    }
    return labels;
  }, [locale]);

  const [open, setOpen] = useState(false);
  const [displayYear, setDisplayYear] = useState(() => new Date().getFullYear());

  const syncDisplayYearFromValue = useCallback(() => {
    if (!value.length) return;
    const years = value
      .map((v) => normalizeWeekoffDateKey(v, attendanceTimezone))
      .filter((k): k is string => Boolean(k))
      .map((k) => parseInt(k.slice(0, 4), 10))
      .filter((y) => Number.isFinite(y));
    if (years.length) {
      setDisplayYear(Math.min(...years));
    }
  }, [value, attendanceTimezone]);

  useEffect(() => {
    if (open) {
      syncDisplayYearFromValue();
    }
  }, [open, syncDisplayYearFromValue]);

  const sortedList = useMemo(
    () => sortWeekoffDateValues(value, attendanceTimezone),
    [value, attendanceTimezone]
  );

  const toggleKey = (calendarKey: string) => {
    if (isWeekoffCalendarDaySelected(calendarKey, value, attendanceTimezone)) {
      onChange(
        sortWeekoffDateValues(
          value.filter((v) => normalizeWeekoffDateKey(v, attendanceTimezone) !== calendarKey),
          attendanceTimezone
        )
      );
      return;
    }
    onChange(
      sortWeekoffDateValues(
        [...value, toWeekoffApiDateString(calendarKey, value, attendanceTimezone)],
        attendanceTimezone
      )
    );
  };

  const clearAll = () => onChange([]);

  const removeDate = (iso: string) => {
    const key = normalizeWeekoffDateKey(iso, attendanceTimezone);
    onChange(
      sortWeekoffDateValues(
        value.filter((v) => v !== iso && normalizeWeekoffDateKey(v, attendanceTimezone) !== key),
        attendanceTimezone
      )
    );
  };

  const fieldControl = (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn(
          "w-full justify-start gap-2 px-3 text-left font-normal border-input focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-input",
          "hover:bg-background hover:text-foreground dark:hover:bg-card/60",
          pairedLayout ? `${GUARD_PAIRED_FIELD_CONTROL_CLASS} items-center py-0` : "h-auto min-h-10 py-2"
        )}
        onClick={() => {
          syncDisplayYearFromValue();
          setOpen(true);
        }}
      >
        <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
        <span className="truncate">
          {value.length === 0
            ? t("guard_module.weekoff_pick_dates")
            : t("guard_module.weekoff_selected_count", { count: value.length })}
        </span>
      </Button>

      {sortedList.length > 0 && (
        <ul
          className={cn(
            "flex flex-wrap gap-2.5 rounded-md border border-input p-3 text-sm",
            "bg-transparent",
            "dark:border-input dark:bg-transparent"
          )}
        >
          {sortedList.map((iso) => (
            <li
              key={iso}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg pl-2.5 pr-1 py-1.5",
                "border border-border/70 bg-muted/10 text-foreground",
                "dark:border-border/80 dark:bg-background/40"
              )}
            >
              <span
                className={cn("text-foreground", lng !== "ar" && "tabular-nums")}
                dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
              >
                {formatIsoDateDisplay(iso, lng, attendanceTimezone)}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  removeDate(iso);
                }}
                className={cn(
                  "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
                  "text-muted-foreground hover:bg-transparent hover:text-muted-foreground",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                )}
                aria-label={t("guard_module.weekoff_remove_date")}
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.5} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
          className="max-w-[min(96vw,1100px)] max-h-[90vh] overflow-y-auto gap-0 p-0"
        >
          <div className="p-4 sm:p-6 pb-4 border-b border-border">
            <div className="flex items-center justify-between relative">
              <Button
                type="button"
                variant="outline"
                size="icon-md"
                className={cn(
                  "shrink-0",
                  "hover:bg-background hover:text-foreground dark:hover:bg-card/60"
                )}
                onClick={() => setDisplayYear((y) => y - 1)}
                aria-label="Previous year"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[22px] font-bold tracking-tight text-center"
                dir="ltr"
              >
                {lng === "ar" ? convertToArabicNumerals(String(displayYear), "ar") : displayYear}
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon-md"
                className={cn(
                  "shrink-0",
                  "hover:bg-background hover:text-foreground dark:hover:bg-card/60"
                )}
                onClick={() => setDisplayYear((y) => y + 1)}
                aria-label="Next year"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8">
            {monthLabels.map((monthName, monthIndex) => {
              const cells = getMonthCells(displayYear, monthIndex);
              return (
                <div key={`m-${monthIndex}`} className="min-w-0">
                  <h3
                    className={cn(
                      "text-center text-xs font-semibold text-primary mb-2 border-b border-border pb-1",
                      lng !== "ar" && "uppercase tracking-wide"
                    )}
                  >
                    {monthName}
                  </h3>
                  <div className="grid grid-cols-7 gap-0.5 text-[10px] sm:text-xs">
                    {weekDayLabels.map((d, wi) => (
                      <div
                        key={`wd-${wi}`}
                        className="text-center text-muted-foreground font-medium py-0.5"
                      >
                        {d}
                      </div>
                    ))}
                    {cells.map((cell, idx) =>
                      cell ? (
                        <button
                          key={cell.key}
                          type="button"
                          onClick={() => toggleKey(cell.key)}
                          dir="ltr"
                          className={cn(
                            "aspect-square max-h-8 rounded-sm text-xs",
                            isWeekoffCalendarDaySelected(cell.key, value, attendanceTimezone)
                              ? "bg-primary font-semibold !text-white hover:bg-primary hover:!text-white"
                              : "text-foreground hover:bg-transparent"
                          )}
                        >
                          {lng === "ar"
                            ? convertToArabicNumerals(String(cell.day), "ar")
                            : cell.day}
                        </button>
                      ) : (
                        <span key={`pad-${monthIndex}-${idx}`} className="max-h-8" />
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-row items-center justify-between p-4 sm:p-5 border-t border-border">
            <Button
              type="button"
              variant="outline"
              className="font-semibold rounded-lg px-6 py-2"
              onClick={clearAll}
            >
              {t("guard_module.weekoff_clear_all")}
            </Button>
            <Button type="button" onClick={() => setOpen(false)} className="font-semibold">
              {t("guard_module.weekoff_done")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );

  if (controlOnly) {
    return <div className="w-full space-y-2">{fieldControl}</div>;
  }

  return (
    <div className={cn("w-full", pairedLayout ? "space-y-0" : "space-y-2")}>
      <label className={cn(pairedLayout ? GUARD_PAIRED_FIELD_LABEL_CLASS : "block text-md")}>
        {t("guard_module.weekoff_dates")}
      </label>
      <p className={cn(pairedLayout ? GUARD_PAIRED_FIELD_HINT_CLASS : "text-xs text-muted-foreground")}>
        {t("guard_module.weekoff_dates_hint")}
      </p>
      {fieldControl}
    </div>
  );
}