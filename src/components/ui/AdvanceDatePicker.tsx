import { format, parse, isValid } from "date-fns"
import { Calendar, X, ChevronDown } from "lucide-react"
import type React from "react"
import { useEffect, useRef, useState, useCallback } from "react"
import { DayPicker } from "react-day-picker"
import "react-day-picker/dist/style.css"
import classNames from "react-day-picker/style.module.css";

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

type SingleDatePickerProps = {
    date: Date | undefined
    onDateChange: (date: Date | undefined) => void
    placeholder?: string
    disabled?: boolean
    minDate?: Date
    maxDate?: Date
    disabledFuture?: boolean
}

export function AdvanceDatePicker({
    date,
    onDateChange,
    placeholder = "DD/MM/YYYY",
    disabled = false,
    minDate,
    maxDate,
    disabledFuture = false,
}: SingleDatePickerProps) {
    const [inputValue, setInputValue] = useState("")
    const [isCalendarVisible, setIsCalendarVisible] = useState(false)
    const [isEditingInput, setIsEditingInput] = useState(false)
    const [calendarMonth, setCalendarMonth] = useState<Date>()
    const [lastValidValue, setLastValidValue] = useState("")
    const calendarRef = useRef<any>(null)
    const inputRef = useRef<any>(null)

    // Strict date validation
    const isValidDateString = useCallback((value: string): boolean => {
        if (!value || value.trim() === "") return true;
        
        // Must be exactly in DD/MM/YYYY format
        const exactPattern = /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;
        if (!exactPattern.test(value)) return false;
        
        // Try to parse and validate the actual date
        const parsedDate = parse(value, "dd/MM/yyyy", new Date());
        if (!isValid(parsedDate)) return false;
        
        // Check constraints
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const isWithinRange =
            (!minDate || parsedDate >= minDate) &&
            (!maxDate || parsedDate <= maxDate) &&
            (!disabledFuture || parsedDate <= today);
            
        return isWithinRange;
    }, [minDate, maxDate, disabledFuture]);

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
                    const parsedDate = parse(domValue, "dd/MM/yyyy", new Date());
                    if (isValid(parsedDate)) {
                        onDateChange(parsedDate);
                    }
                } else {
                    onDateChange(undefined);
                }
            } else {
                // Invalid - restore last valid value
                const valueToRestore = lastValidValue || (date ? format(date, "dd/MM/yyyy") : "");
                inputElement.value = valueToRestore;
                setInputValue(valueToRestore);
            }
        }
    }, [inputValue, lastValidValue, isValidDateString, date, onDateChange]);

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
            attributeFilter: ['value']
        });

        // 2. Input event listener (catches most programmatic changes)
        const handleInputEvent = () => {
            if (!isEditingInput) {
                forceInputSync();
            }
        };

        inputElement.addEventListener('input', handleInputEvent, true);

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
            subtree: true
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

        inputElement.addEventListener('focus', handleFocusCapture, true);

        return () => {
            attributeObserver.disconnect();
            propertyObserver.disconnect();
            inputElement.removeEventListener('input', handleInputEvent, true);
            inputElement.removeEventListener('focus', handleFocusCapture, true);
            clearInterval(intervalId);
        };
    }, [forceInputSync, inputValue, isEditingInput]);

    // Update input value when date prop changes
    useEffect(() => {
        const newValue = date ? format(date, "dd/MM/yyyy") : "";
        setInputValue(newValue);
        setLastValidValue(newValue);
        
        // Also ensure DOM is in sync
        if (inputRef.current && inputRef.current.value !== newValue) {
            inputRef.current.value = newValue;
        }
    }, [date]);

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
            setCalendarMonth(date);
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

        // Only update if it's a valid date
        if (isValidDateString(value)) {
            setLastValidValue(value);
            const parsedDate = parse(value, "dd/MM/yyyy", new Date());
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
                const valueToRestore = lastValidValue || (date ? format(date, "dd/MM/yyyy") : "");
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
        const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        return months.map((month, index) => ({ value: index, label: month }));
    };

    const getYearOptions = () => {
        const currentYear = new Date().getFullYear();
        const startYear = minDate ? minDate.getFullYear() : currentYear - 100;
        const endYear = maxDate ? maxDate.getFullYear() : currentYear + 10;
        
        const years = [];
        for (let year = startYear; year <= endYear; year++) {
            years.push({ value: year, label: year.toString() });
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
            <div className="relative w-full">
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
                    // Pattern and validation
                    pattern="\d{2}/\d{2}/\d{4}"
                    maxLength={10}
                    inputMode="numeric"
                    className="w-full rounded-md px-2 py-2 focus:outline-none focus:ring-1 focus:ring-gray-200 bg-white text-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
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
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-teal-600 hover:text-teal-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    type="button"
                >
                    <Calendar size={20} />
                </button>
            </div>

            {isCalendarVisible && !disabled && (
                <div className="absolute z-50 mt-2 bg-white rounded-lg shadow-lg border border-gray-200 w-auto dark:bg-background dark:border-gray-700">
                    <div className="flex">
                        <div className="p-4">
                            <DayPicker
                                mode="single"
                                selected={date}
                                onSelect={(newDate) => {
                                    if (newDate) {
                                        const correctedDate = new Date(newDate.getFullYear(), newDate.getMonth(), newDate.getDate());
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
                                styles={{
                                    root: { width: "100%" },
                                }}
                                // modifiersClassNames={{
                                //     selected: "bg-teal-500 text-white hover:bg-teal-600",
                                //     today: "bg-purple-300",
                                // }}
                                classNames={classNames}
                                weekStartsOn={1}
                                footer={
                                    <div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-200">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={handleClearDate}
                                            className="text-primary border-gray-300 hover:border-gray-400"
                                        >
                                            Clear
                                        </Button>
                                    </div>
                                }
                            />
                        </div>

                        <div className="border-l border-gray-200 p-4 min-w-[180px] bg-gray-50 dark:bg-gray-800">
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Month
                                    </label>
                                    <div className="relative">
                                        <select
                                            value={calendarMonth?.getMonth() || 0}
                                            onChange={(e) => handleMonthChange(parseInt(e.target.value))}
                                            className="w-full appearance-none bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                                        >
                                            {getMonthOptions().map((month) => (
                                                <option key={month.value} value={month.value}>
                                                    {month.label}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="absolute right-2 top-2.5 h-4 w-4 text-gray-400 pointer-events-none" />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Year
                                    </label>
                                    <div className="relative">
                                        <select
                                            value={calendarMonth?.getFullYear() || new Date().getFullYear()}
                                            onChange={(e) => handleYearChange(parseInt(e.target.value))}
                                            className="w-full appearance-none bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent max-h-40 overflow-y-auto"
                                        >
                                            {getYearOptions().map((year) => (
                                                <option key={year.value} value={year.value}>
                                                    {year.label}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="absolute right-2 top-2.5 h-4 w-4 text-gray-400 pointer-events-none" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}