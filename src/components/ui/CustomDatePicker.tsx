"use client";

import { parse, isValid } from "date-fns";
import { Calendar, ChevronDown } from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/dist/style.css";
import { themedDayPickerClassNames } from "@/components/ui/datePickerTheme";
import moment from "moment";
import { isRtlLanguage } from "@/i18n/settings";
import {
    buildDayPickerFormatters,
    formatLocalizedMonthLabel,
    formatLocalizedYearLabel,
    resolveDateFnsLocale,
} from "@/utils/dateFnsLocale";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { localizeDigitString, convertToEnglishNumerals, formatLocalizedDdMmYyyy, localizeDatePlaceholder } from "@/utils/numeralUtils";
import { parseYmdToLocalDate } from "@/helpers/timezoneHelper";

type SingleDatePickerProps = {
   date: string | undefined; // Changed from Date | undefined to string | undefined
   onDateChange: (date: Date | undefined) => void;
   placeholder?: string;
   disabled?: boolean;
   minDate?: Date;
   maxDate?: Date;
   disabledFuture?: boolean;
   /** Override "today" date for timezone-correct highlighting */
   today?: Date;
   className?: string;
};

export function SingleDatePicker({
   date,
   onDateChange,
   placeholder = "DD/MM/YYYY",
   disabled = false,
   minDate,
   maxDate,
   disabledFuture = false,
   today,
   className,
}: SingleDatePickerProps) {
   const params = useParams() as { lng: string; webUser: string };
   const { lng, webUser } = params;
   const { t } = useTranslation(lng, "validations");
   const isRTL = isRtlLanguage(lng);

   const locale = useMemo(() => resolveDateFnsLocale(lng), [lng]);

   const [inputValue, setInputValue] = useState("");
   const [isCalendarVisible, setIsCalendarVisible] = useState(false);
   const [isEditingInput, setIsEditingInput] = useState(isCalendarVisible);
   const [calendarMonth, setCalendarMonth] = useState<Date>();
   const [calendarPosition, setCalendarPosition] = useState<"bottom" | "top">("bottom");
   const calendarRef = useRef<any>(null);
   const inputRef = useRef<any>(null);
   const calendarContainerRef = useRef<HTMLDivElement>(null);

   const effectiveToday = useMemo(() => {
      if (today) {
         return new Date(today.getFullYear(), today.getMonth(), today.getDate());
      }
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
   }, [today]);

   // Convert formatted string to Date object for internal use (calendar wall date, no TZ shift)
   const dateObject = useMemo(() => {
      if (!date) return undefined;
      const fromYmd = parseYmdToLocalDate(date);
      if (fromYmd) return fromYmd;

      const strictDdMmYyyy = moment(date, "DD-MM-YYYY", true);
      if (strictDdMmYyyy.isValid()) return strictDdMmYyyy.toDate();

      const fallback = moment(date);
      return fallback.isValid() ? fallback.toDate() : undefined;
   }, [date]);

   useEffect(() => {
      if (date) {
         if (moment(date, "DD-MM-YYYY", true).isValid()) {
            setInputValue(localizeDigitString(date.replace(/-/g, "/"), lng));
         } else if (moment(date, "YYYY-MM-DD", true).isValid()) {
            setInputValue(formatLocalizedDdMmYyyy(moment(date, "YYYY-MM-DD").toDate(), lng));
         } else {
            const parsedDate = moment(date).toDate();
            if (isValid(parsedDate)) {
               setInputValue(formatLocalizedDdMmYyyy(parsedDate, lng));
            }
         }
      } else {
         setInputValue("");
      }
   }, [date, lng]);

   // Set default calendar month based on available date range
   useEffect(() => {
      // Initial setup of calendar month
      if (dateObject && isValid(dateObject)) {
         // If there's a selected date, show that month
         setCalendarMonth(dateObject);
      } else if (minDate && maxDate) {
         if (effectiveToday >= minDate && effectiveToday <= maxDate) {
            setCalendarMonth(effectiveToday);
         } else {
            setCalendarMonth(minDate);
         }
      } else if (minDate) {
         setCalendarMonth(minDate);
      } else {
         setCalendarMonth(effectiveToday);
      }
   }, [minDate, maxDate, dateObject, effectiveToday]);

   const normalizedMinDate = useMemo(() => {
      if (!minDate || Number.isNaN(minDate.getTime())) return undefined;
      return new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
   }, [minDate]);

   const normalizedMaxDate = useMemo(() => {
      if (!maxDate || Number.isNaN(maxDate.getTime())) return undefined;
      return new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate());
   }, [maxDate]);

   // Disabled matcher: only allow days within [minDate, maxDate] (inclusive)
   const isDateDisabled = useMemo(() => {
      return (day: Date) => {
         const d = new Date(day.getFullYear(), day.getMonth(), day.getDate());
         if (normalizedMinDate && d < normalizedMinDate) return true;
         if (normalizedMaxDate && d > normalizedMaxDate) return true;
         if (disabledFuture && d > effectiveToday) return true;
         return false;
      };
   }, [normalizedMinDate, normalizedMaxDate, disabledFuture, effectiveToday]);

   // Calculate optimal calendar position
   const calculateCalendarPosition = () => {
      if (!inputRef.current) return;

      const inputRect = inputRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const calendarHeight = 320; // Approximate height of the calendar
      const spaceBelow = viewportHeight - inputRect.bottom;
      const spaceAbove = inputRect.top;

      // If there's not enough space below but enough space above, position at top
      if (spaceBelow < calendarHeight && spaceAbove > calendarHeight) {
         setCalendarPosition("top");
      } else {
         setCalendarPosition("bottom");
      }
   };

   // Recalculate position when calendar opens; prefer allowed range month
   useEffect(() => {
      if (isCalendarVisible) {
         calculateCalendarPosition();

         if (dateObject && isValid(dateObject) && !isDateDisabled(dateObject)) {
            setCalendarMonth(dateObject);
         } else if (normalizedMinDate) {
            setCalendarMonth(normalizedMinDate);
         }

         // Also recalculate on window resize
         const handleResize = () => calculateCalendarPosition();
         window.addEventListener("resize", handleResize);

         return () => window.removeEventListener("resize", handleResize);
      }
   }, [isCalendarVisible, dateObject, normalizedMinDate, isDateDisabled]);

   const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setInputValue(value);

      if (!value) {
         onDateChange(undefined);
         return;
      }

      const normalizedValue = convertToEnglishNumerals(value, lng);
      const datePattern = /(\d{2}\/\d{2}\/\d{4})/;
      const match = normalizedValue.match(datePattern);

      if (match) {
         const parsedDate = parse(match[1], "dd/MM/yyyy", new Date());

         if (isValid(parsedDate) && !isDateDisabled(parsedDate)) {
            onDateChange(parsedDate);
         }
      }
   };

   const handleInputFocus = () => {
      if (!disabled) {
         setIsEditingInput(true);
      }
   };

   const handleInputBlur = () => {
      setIsEditingInput(false);

      // Restore formatted value if input is invalid
      if (dateObject) {
         setInputValue(formatLocalizedDdMmYyyy(dateObject, lng));
      }
   };

   const toggleCalendar = () => {
      if (!isEditingInput && !disabled) {
         const newIsVisible = !isCalendarVisible;
         setIsCalendarVisible(newIsVisible);

         // When opening the calendar, show selected day or the start of allowed range
         if (newIsVisible) {
            if (dateObject && isValid(dateObject) && !isDateDisabled(dateObject)) {
               setCalendarMonth(dateObject);
            } else if (normalizedMinDate) {
               setCalendarMonth(normalizedMinDate);
            }
         }
      }
   };

   const handleClearDate = () => {
      onDateChange(undefined);
      setInputValue("");
      setIsCalendarVisible(false);
   };

   useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
         if (calendarRef.current && !calendarRef.current.contains(event.target as Node)) {
            setIsCalendarVisible(false);
         }
      };

      document.addEventListener("mousedown", handleClickOutside);
      return () => {
         document.removeEventListener("mousedown", handleClickOutside);
      };
   }, []);

   // Close calendar on scroll so it does not float/detach inside scrollable modals
   useEffect(() => {
      if (!isCalendarVisible) return;

      const handleScroll = (event: Event) => {
         const target = event.target as Node | null;
         if (target && calendarContainerRef.current?.contains(target)) return;
         setIsCalendarVisible(false);
      };

      window.addEventListener("scroll", handleScroll, true);
      return () => window.removeEventListener("scroll", handleScroll, true);
   }, [isCalendarVisible]);

   // Dynamic classes for calendar positioning
   const getCalendarClasses = () => {
      const baseClasses =
         "absolute z-50 bg-popover rounded-lg shadow-lg border border-border w-auto max-sm:-ms-5";
      const rtlClasses = isRTL ? "rtl" : "ltr";

      if (calendarPosition === "top") {
         return `${baseClasses} ${rtlClasses} bottom-full mb-2`;
      } else {
         return `${baseClasses} ${rtlClasses} top-full mt-2`;
      }
   };

   const getMonthOptions = () => {
      return Array.from({ length: 12 }, (_, i) => ({
         value: i,
         label: formatLocalizedMonthLabel(i, lng, locale),
      }));
   };

   const getYearOptions = () => {
      const currentYear = new Date().getFullYear();
      const startYear = normalizedMinDate ? normalizedMinDate.getFullYear() : currentYear - 100;
      const endYear = normalizedMaxDate ? normalizedMaxDate.getFullYear() : currentYear + 10;

      const years = [];
      for (let year = startYear; year <= endYear; year++) {
         years.push({ value: year, label: formatLocalizedYearLabel(year, lng) });
      }

      return years.reverse();
   };

   const handleMonthChange = (monthIndex: number) => {
      if (calendarMonth) {
         const newDate = new Date(calendarMonth.getFullYear(), monthIndex, 1);
         setCalendarMonth(newDate);
      }
   };

   const handleYearChange = (year: number) => {
      if (calendarMonth) {
         const newDate = new Date(year, calendarMonth.getMonth(), 1);
         setCalendarMonth(newDate);
      }
   };

   const formatters = useMemo(() => buildDayPickerFormatters(lng, locale), [lng, locale]);

   return (
      <div className="date-picker-container" ref={calendarRef}>
         <div className="relative w-full" ref={calendarContainerRef}>
            <Input
               type="text"
               value={inputValue}
               onChange={handleInputChange}
               onFocus={handleInputFocus}
               onBlur={handleInputBlur}
               ref={inputRef}
               placeholder={localizeDatePlaceholder(placeholder, lng)}
               disabled={disabled}
               className={`w-full ${isRTL ? "ps-10" : "pe-10"}${className ? ` ${className}` : ""}`}
               onClick={(e) => {
                  if (!isEditingInput && !disabled) {
                     toggleCalendar();
                     e.currentTarget.blur();
                  }
               }}
            />
            <button
               onClick={toggleCalendar}
               disabled={disabled}
               className={`absolute ${isRTL ? "start-3" : "end-3"
                  } top-1/2 transform -translate-y-1/2 text-primary hover:text-primary/80 disabled:opacity-50 disabled:cursor-not-allowed`}
               type="button"
            >
               <Calendar size={20} />
            </button>

            {isCalendarVisible && !disabled && (
               <div className={getCalendarClasses()}>
                  <div className={`flex max-h-full overflow-hidden ${isRTL ? "flex-row-reverse" : ""}`}>
                     <div className="p-4 flex-shrink-0 custome-datepicker-calendar">
                        <DayPicker
                           mode="single"
                           selected={dateObject}
                           today={effectiveToday}
                           onSelect={(newDate) => {
                              if (newDate) {
                                 // Fix: Ensure we preserve the exact date without timezone issues
                                 const correctedDate = new Date(
                                    newDate.getFullYear(),
                                    newDate.getMonth(),
                                    newDate.getDate()
                                 );
                                 onDateChange(correctedDate);
                                 setIsCalendarVisible(false);
                              }
                           }}
                           // Use the calculated calendar month
                           month={calendarMonth}
                           onMonthChange={setCalendarMonth}
                           startMonth={normalizedMinDate}
                           endMonth={normalizedMaxDate}
                           fromDate={normalizedMinDate}
                           toDate={normalizedMaxDate}
                           showOutsideDays={false}
                           disabled={isDateDisabled}
                           locale={locale}
                           formatters={formatters}
                           styles={{
                              root: {
                                 width: "100%",
                                 fontSize: "14px",
                              },
                           }}
                           classNames={themedDayPickerClassNames}
                           weekStartsOn={isRTL ? 6 : 1} // Start week on Sunday for Arabic, Monday for others
                           dir={isRTL ? "rtl" : "ltr"}
                           footer={
                              <div className="flex justify-between items-center mt-3 pt-3 border-t border-border">
                                 <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={handleClearDate}
                                    className="text-primary border-border hover:border-primary/40"
                                 >
                                    {t("date_time_picker.clear")}
                                 </Button>
                              </div>
                           }
                        />
                     </div>

                     <div className="border-l border-border min-w-[120px] sm:min-w-[150px] p-4 bg-muted/30">
                        <div className="space-y-4">
                           <div>
                              <label className="block text-sm font-medium text-foreground mb-2">
                                 {t("date_time_picker.month")}
                              </label>
                              <div className="relative">
                                 <select
                                    value={calendarMonth?.getMonth() || 0}
                                    onChange={(e) => handleMonthChange(Number.parseInt(e.target.value))}
                                    className="w-full appearance-none bg-background border border-input rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary text-foreground"
                                 >
                                    {getMonthOptions().map((month) => (
                                       <option key={month.value} value={month.value}>
                                          {month.label}
                                       </option>
                                    ))}
                                 </select>
                                 <ChevronDown className="absolute end-2 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                              </div>
                           </div>

                           <div>
                              <label className="block text-sm font-medium text-foreground mb-2">
                                 {t("date_time_picker.year")}
                              </label>
                              <div className="relative">
                                 <select
                                    value={calendarMonth?.getFullYear() || new Date().getFullYear()}
                                    onChange={(e) => handleYearChange(Number.parseInt(e.target.value))}
                                    className="w-full appearance-none bg-background border border-input rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary text-foreground"
                                 >
                                    {getYearOptions().map((year) => (
                                       <option key={year.value} value={year.value}>
                                          {year.label}
                                       </option>
                                    ))}
                                 </select>
                                 <ChevronDown className="absolute end-2 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                              </div>
                           </div>
                        </div>
                     </div>
                  </div>
               </div>
            )}
         </div>
      </div>
   );
}
