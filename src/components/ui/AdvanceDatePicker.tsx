"use client";

import { format, parse, isValid } from "date-fns";
import { Calendar, ChevronDown } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/dist/style.css";
import classNames from "react-day-picker/style.module.css";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { enUS, ar } from "date-fns/locale";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { convertToArabicNumerals, convertToEnglishNumerals } from "@/utils/numeralUtils";

type SingleDatePickerProps = {
   date: Date | string | undefined;
   onDateChange: (date: Date | undefined) => void;
   placeholder?: string;
   disabled?: boolean;
   minDate?: Date;
   maxDate?: Date;
   disabledFuture?: boolean;
};

export function AdvanceDatePicker({
   date,
   onDateChange,
   placeholder = "DD/MM/YYYY",
   disabled = false,
   minDate,
   maxDate,
   disabledFuture = false,
}: SingleDatePickerProps) {
   const params = useParams() as { lng: string; webUser: string };
   const { lng } = params;
   const { t } = useTranslation(lng, "validations");
   const isRTL = lng === "ar";

   // Get the appropriate locale for date-fns
   const locale = useMemo(() => {
      return lng === "ar" ? ar : enUS;
   }, [lng]);

   const [inputValue, setInputValue] = useState("");
   const [isCalendarVisible, setIsCalendarVisible] = useState(false);
   const [isEditingInput, setIsEditingInput] = useState(false);
   const [calendarMonth, setCalendarMonth] = useState<Date>();
   const [lastValidValue, setLastValidValue] = useState("");
   const [calendarPosition, setCalendarPosition] = useState<"bottom" | "top">("bottom");
   const [calendarAlignment, setCalendarAlignment] = useState<"left" | "right">("left");
   const calendarRef = useRef<any>(null);
   const inputRef = useRef<any>(null);
   const containerRef = useRef<HTMLDivElement>(null);

   // Strict date validation
   const isValidDateString = useCallback(
      (value: string): boolean => {
         if (!value || value.trim() === "") return true;

         // Convert Arabic numerals to English for validation
         const englishValue = convertToEnglishNumerals(value, lng);

         // Must be exactly in DD/MM/YYYY format
         const exactPattern = /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;
         if (!exactPattern.test(englishValue)) return false;

         // Try to parse and validate the actual date
         const parsedDate = parse(englishValue, "dd/MM/yyyy", new Date());
         if (!isValid(parsedDate)) return false;

         // Check constraints
         const today = new Date();
         today.setHours(0, 0, 0, 0);

         const isWithinRange =
            (!minDate || parsedDate >= minDate) &&
            (!maxDate || parsedDate <= maxDate) &&
            (!disabledFuture || parsedDate <= today);

         return isWithinRange;
      },
      [minDate, maxDate, disabledFuture, lng]
   );

   // Smart positioning calculation with container awareness
   const calculateCalendarPosition = useCallback(() => {
      if (!containerRef.current) return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;

      // Calendar dimensions (approximate)
      const calendarHeight = 400;
      const calendarWidth = 500;

      // Find the nearest scrollable container or modal
      let scrollContainer = containerRef.current.parentElement;
      let constrainingContainer = null;

      while (scrollContainer && scrollContainer !== document.body) {
         const computedStyle = window.getComputedStyle(scrollContainer);
         const overflow = computedStyle.overflow + computedStyle.overflowY + computedStyle.overflowX;

         // Check if this is a modal, dialog, or constraining container
         if (
            overflow.includes("auto") ||
            overflow.includes("scroll") ||
            overflow.includes("hidden") ||
            scrollContainer.classList.contains("modal") ||
            scrollContainer.classList.contains("dialog") ||
            scrollContainer.getAttribute("role") === "dialog" ||
            computedStyle.position === "fixed" ||
            computedStyle.position === "absolute"
         ) {
            constrainingContainer = scrollContainer;
            break;
         }
         scrollContainer = scrollContainer.parentElement;
      }

      // Use constraining container bounds if found, otherwise use viewport
      let availableRect;
      if (constrainingContainer) {
         availableRect = constrainingContainer.getBoundingClientRect();
      } else {
         availableRect = {
            top: 0,
            left: 0,
            right: viewportWidth,
            bottom: viewportHeight,
            width: viewportWidth,
            height: viewportHeight,
         };
      }

      // Calculate available space within the constraining container
      const spaceBelow = availableRect.bottom - containerRect.bottom - 10; // 10px margin
      const spaceAbove = containerRect.top - availableRect.top - 10;
      const spaceRight = availableRect.right - containerRect.left - 10;
      const spaceLeft = containerRect.right - availableRect.left - 10;

      // Determine vertical position
      if (spaceBelow >= calendarHeight || spaceBelow >= spaceAbove) {
         setCalendarPosition("bottom");
      } else {
         setCalendarPosition("top");
      }

      // Determine horizontal alignment
      if (spaceRight >= calendarWidth) {
         setCalendarAlignment("left");
      } else if (spaceLeft >= calendarWidth) {
         setCalendarAlignment("right");
      } else {
         // If neither side has enough space, align to the side with more space
         setCalendarAlignment(spaceRight >= spaceLeft ? "left" : "right");
      }
   }, []);

   // Force input synchronization
   const forceInputSync = useCallback(() => {
      const inputElement = inputRef.current;
      if (!inputElement) return;

      const domValue = inputElement.value;

      // If DOM value doesn't match our state, validate and correct
      if (domValue !== inputValue) {
         if (isValidDateString(domValue)) {
            // Valid date - update state
            setInputValue(domValue);
            setLastValidValue(domValue);

            if (domValue) {
               const englishValue = convertToEnglishNumerals(domValue, lng);
               const parsedDate = parse(englishValue, "dd/MM/yyyy", new Date());
               if (isValid(parsedDate)) {
                  onDateChange(parsedDate);
               }
            } else {
               onDateChange(undefined);
            }
         } else {
            // Invalid - restore last valid value
            const valueToRestore =
               lastValidValue || (date ? convertToArabicNumerals(format(date, "dd/MM/yyyy", { locale }), lng) : "");
            inputElement.value = valueToRestore;
            setInputValue(valueToRestore);
         }
      }
   }, [inputValue, lastValidValue, isValidDateString, date, onDateChange, lng, locale]);

   // Multiple monitoring approaches
   useEffect(() => {
      const inputElement = inputRef.current;
      if (!inputElement) return;

      // 1. MutationObserver for attribute changes
      const attributeObserver = new MutationObserver(() => {
         forceInputSync();
      });

      attributeObserver.observe(inputElement, {
         attributes: true,
         attributeFilter: ["value"],
      });

      // 2. Input event listener (catches most programmatic changes)
      const handleInputEvent = () => {
         if (!isEditingInput) {
            forceInputSync();
         }
      };

      inputElement.addEventListener("input", handleInputEvent, true);

      // 3. Property change detection (for direct property assignment)
      let lastKnownValue = inputElement.value;
      const propertyObserver = new MutationObserver(() => {
         if (inputElement.value !== lastKnownValue) {
            lastKnownValue = inputElement.value;
            if (!isEditingInput) {
               forceInputSync();
            }
         }
      });

      propertyObserver.observe(inputElement.parentNode!, {
         childList: true,
         subtree: true,
      });

      // 4. Frequent polling as final fallback
      const intervalId = setInterval(() => {
         if (!isEditingInput && inputElement.value !== inputValue) {
            forceInputSync();
         }
      }, 100); // More frequent checking

      // 5. Focus/blur monitoring
      const handleFocusCapture = () => {
         // Check value when focus is gained
         setTimeout(forceInputSync, 0);
      };

      inputElement.addEventListener("focus", handleFocusCapture, true);

      return () => {
         attributeObserver.disconnect();
         propertyObserver.disconnect();
         inputElement.removeEventListener("input", handleInputEvent, true);
         inputElement.removeEventListener("focus", handleFocusCapture, true);
         clearInterval(intervalId);
      };
   }, [forceInputSync, inputValue, isEditingInput]);

   // Calculate position when calendar opens
   useEffect(() => {
      if (isCalendarVisible) {
         calculateCalendarPosition();

         // Recalculate on window resize or scroll
         const handleResize = () => calculateCalendarPosition();
         const handleScroll = () => calculateCalendarPosition();

         window.addEventListener("resize", handleResize);
         window.addEventListener("scroll", handleScroll, true);

         return () => {
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("scroll", handleScroll, true);
         };
      }
   }, [isCalendarVisible, calculateCalendarPosition]);

   // Update input value when date prop changes
   // Update input value when date prop changes
   useEffect(() => {
      if (!date) {
         setInputValue("");
         setLastValidValue("");
         if (inputRef.current) {
            inputRef.current.value = "";
         }
         return;
      }

      try {
         const formattedDate = format(date, "dd/MM/yyyy", { locale });
         const localizedDate = convertToArabicNumerals(formattedDate, lng);
         setInputValue(localizedDate);
         setLastValidValue(localizedDate);

         // Keep DOM in sync
         if (inputRef.current && inputRef.current.value !== localizedDate) {
            inputRef.current.value = localizedDate;
         }
      } catch (err) {
         console.error("Date formatting error:", err);
      }
   }, [date, locale, lng]);

   // Set default calendar month
   useEffect(() => {
      if (minDate && maxDate) {
         const today = new Date();
         if (today >= minDate && today <= maxDate) {
            setCalendarMonth(today);
         } else {
            setCalendarMonth(minDate);
         }
      } else if (minDate) {
         setCalendarMonth(minDate);
      } else if (date) {
         setCalendarMonth(typeof date === "string" ? new Date(date) : date);
      } else {
         setCalendarMonth(new Date());
      }
   }, [minDate, maxDate, date]);

   const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setInputValue(value);

      if (!value || value.trim() === "") {
         onDateChange(undefined);
         setLastValidValue("");
         return;
      }

      // Convert Arabic numerals to English for parsing
      const englishValue = convertToEnglishNumerals(value, lng);

      // Only update if it's a valid date
      if (isValidDateString(englishValue)) {
         setLastValidValue(value);
         const parsedDate = parse(englishValue, "dd/MM/yyyy", new Date());
         if (isValid(parsedDate)) {
            onDateChange(parsedDate);
         }
      }
   };

   const handleInputFocus = () => {
      if (!disabled) {
         setIsEditingInput(true);
         // Double-check on focus
         setTimeout(forceInputSync, 0);
      }
   };

   const handleInputBlur = () => {
      setIsEditingInput(false);

      // Force validation on blur
      setTimeout(() => {
         const currentValue = inputRef.current?.value || "";

         if (!isValidDateString(currentValue)) {
            // Restore last valid value
            const valueToRestore =
               lastValidValue || (date ? convertToArabicNumerals(format(date, "dd/MM/yyyy", { locale }), lng) : "");
            setInputValue(valueToRestore);
            if (inputRef.current) {
               inputRef.current.value = valueToRestore;
            }
         } else if (currentValue !== inputValue) {
            // Update state with valid value
            setInputValue(currentValue);
            setLastValidValue(currentValue);
         }
      }, 0);
   };

   const toggleCalendar = () => {
      // Only toggle calendar state, don't validate input
      if (!disabled) {
         setIsCalendarVisible(!isCalendarVisible);
      }
   };

   const handleClearDate = () => {
      onDateChange(undefined);
      setInputValue("");
      setLastValidValue("");
      if (inputRef.current) {
         inputRef.current.value = "";
      }
      setIsCalendarVisible(false);
   };

   // Create disabled date matcher
   const getDisabledDates = () => {
      const disabledConditions = [];

      if (minDate) {
         disabledConditions.push({ before: minDate });
      }

      if (maxDate) {
         disabledConditions.push({ after: maxDate });
      }

      if (disabledFuture) {
         const today = new Date();
         today.setHours(23, 59, 59, 999);
         disabledConditions.push({ after: today });
         disabledConditions.push(today);
      }

      return disabledConditions;
   };
   const getMonthOptions = () => {
      return Array.from({ length: 12 }, (_, i) => ({
         value: i,
         label: format(new Date(2000, i, 1), "LLLL", { locale }), // 👈 localized month name
      }));
   };

   const getYearOptions = () => {
      const currentYear = new Date().getFullYear();
      const startYear = minDate ? minDate.getFullYear() : currentYear - 100;
      const endYear = maxDate ? maxDate.getFullYear() : currentYear + 10;

      const years = [];
      const formatter = new Intl.NumberFormat(lng === "ar" ? "ar-EG" : "en-US", {
         useGrouping: false,
      });

      for (let year = startYear; year <= endYear; year++) {
         years.push({ value: year, label: formatter.format(year) });
      }

      return years.reverse();
   };

   // Memoize formatters for DayPicker
   const formatters = useMemo(
      () => ({
         formatDay: (day: Date) => {
            const formatter = new Intl.NumberFormat(lng === "ar" ? "ar-EG" : "en-US");
            return formatter.format(day.getDate());
         },
         formatWeekdayName: (day: Date) => {
            return format(day, "EEE", { locale });
         },
         formatCaption: (date: Date) => {
            const formatted = format(date, "LLLL yyyy", { locale });
            return convertToArabicNumerals(formatted, lng);
         },
      }),
      [lng, locale]
   ); // Dependencies for formatters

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

   // Dynamic calendar classes based on position with better overflow handling
   const getCalendarClasses = () => {
      let classes =
         "absolute z-[9999] bg-white rounded-lg shadow-xl border border-gray-200 dark:bg-gray-800 dark:border-gray-700";

      // Vertical positioning
      if (calendarPosition === "top") {
         classes += " bottom-full mb-2";
      } else {
         classes += " top-full mt-2";
      }

      // Horizontal alignment
      if (calendarAlignment === "right") {
         classes += " right-0";
      } else {
         classes += " left-0";
      }

      // Responsive width handling with better constraints
      classes += " w-auto min-w-[320px] max-w-[min(500px,95vw)]";

      // Add max height and scrolling for constrained spaces
      classes += " max-h-[min(400px,80vh)] overflow-hidden";

      return classes;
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

   return (
      <div className="date-picker-container" ref={calendarRef}>
         <div className="relative w-full" ref={containerRef}>
            <Input
               type="text"
               value={inputValue}
               onChange={handleInputChange}
               onFocus={handleInputFocus}
               onBlur={handleInputBlur}
               ref={inputRef}
               placeholder={placeholder}
               disabled={disabled}
               // Anti-fake-filler attributes
               autoComplete="off"
               autoCorrect="off"
               autoCapitalize="off"
               spellCheck="false"
               data-form-type="other"
               data-lpignore="true"
               data-1p-ignore="true"
               data-bwignore="true"
               // Additional attributes to confuse fake fillers
               role="textbox"
               aria-label="Date input"
               // Disable HTML5 validation to prevent "Please match the requested format" error
               // We handle validation through our custom isValidDateString function
               maxLength={10}
               inputMode="numeric"
               title={t("date_format_tooltip")}
               className={`w-full rounded-md px-2 py-2 ${
                  isRTL ? "ps-10" : "pe-10"
               } focus:outline-none focus:ring-1 focus:ring-gray-200 bg-white text-gray-800 disabled:opacity-50 disabled:cursor-not-allowed`}
               onClick={(e) => {
                  // Don't open calendar on input click, only on manual typing
                  if (!isEditingInput && !disabled) {
                     e.currentTarget.focus();
                  }
               }}
            />
            <button
               onClick={toggleCalendar}
               disabled={disabled}
               className={`absolute ${
                  isRTL ? "start-3" : "end-3"
               } top-1/2 transform -translate-y-1/2 text-teal-600 hover:text-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors`}
               type="button"
               aria-label="Open calendar"
            >
               <Calendar size={20} />
            </button>

            {isCalendarVisible && !disabled && (
               <div className={getCalendarClasses()}>
                  <div
                     className={`flex flex-col sm:flex-row max-h-full overflow-hidden ${
                        isRTL ? "sm:flex-row-reverse" : ""
                     }`}
                  >
                     <div className="p-4 flex-shrink-0 overflow-y-auto max-h-[310px]">
                        <DayPicker
                           mode="single"
                           selected={typeof date === "string" ? new Date(date) : date}
                           onSelect={(newDate) => {
                              if (newDate) {
                                 const correctedDate = new Date(
                                    newDate.getFullYear(),
                                    newDate.getMonth(),
                                    newDate.getDate()
                                 );
                                 onDateChange(correctedDate);
                                 setIsCalendarVisible(false);
                              }
                           }}
                           defaultMonth={calendarMonth}
                           month={calendarMonth}
                           onMonthChange={setCalendarMonth}
                           fromDate={minDate}
                           toDate={maxDate}
                           showOutsideDays={false}
                           disabled={getDisabledDates()}
                           locale={locale}
                           formatters={formatters}
                           styles={{
                              root: { width: "100%" },
                           }}
                           classNames={classNames}
                           weekStartsOn={isRTL ? 6 : 1}
                           dir={isRTL ? "rtl" : "ltr"}
                           footer={
                              <div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-200 dark:border-gray-600">
                                 <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={handleClearDate}
                                    className="text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500"
                                 >
                                    {t("date_time_picker.clear")}
                                 </Button>
                              </div>
                           }
                        />
                     </div>

                     <div
                        className={`border-t sm:border-t-0 ${
                           isRTL ? "sm:border-r" : "sm:border-l"
                        } border-gray-200 min-w-[150px] dark:border-gray-600 p-4 bg-gray-50 dark:bg-gray-700 overflow-y-auto max-h-[300px]`}
                     >
                        <div className="space-y-4">
                           <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                 {t("date_time_picker.month")}
                              </label>
                              <div className="relative">
                                 <select
                                    value={calendarMonth?.getMonth() || 0}
                                    onChange={(e) => handleMonthChange(Number.parseInt(e.target.value))}
                                    className="w-full appearance-none bg-white dark:bg-gray-600 border border-gray-300 dark:border-gray-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-gray-900 dark:text-gray-100"
                                 >
                                    {getMonthOptions().map((month) => (
                                       <option key={month.value} value={month.value}>
                                          {month.label}
                                       </option>
                                    ))}
                                 </select>
                                 <ChevronDown
                                    className={`absolute ${
                                       isRTL ? "start-2" : "end-2"
                                    } top-2.5 h-4 w-4 text-gray-400 pointer-events-none`}
                                 />
                              </div>
                           </div>

                           <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                 {t("date_time_picker.year")}
                              </label>
                              <div className="relative">
                                 <select
                                    value={calendarMonth?.getFullYear() || new Date().getFullYear()}
                                    onChange={(e) => handleYearChange(Number.parseInt(e.target.value))}
                                    className="w-full appearance-none bg-white dark:bg-gray-600 border border-gray-300 dark:border-gray-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent text-gray-900 dark:text-gray-100"
                                 >
                                    {getYearOptions().map((year) => (
                                       <option key={year.value} value={year.value}>
                                          {year.label}
                                       </option>
                                    ))}
                                 </select>
                                 <ChevronDown
                                    className={`absolute ${
                                       isRTL ? "start-2" : "end-2"
                                    } top-2.5 h-4 w-4 text-gray-400 pointer-events-none`}
                                 />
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
