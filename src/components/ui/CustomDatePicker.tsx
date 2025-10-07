"use client"

import { format, parse, isValid } from "date-fns"
import { Calendar, ChevronDown } from "lucide-react"
import type React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { DayPicker } from "react-day-picker"
import "react-day-picker/dist/style.css"
import classNames from "react-day-picker/style.module.css"
import moment from "moment"
import { enUS, ar } from "date-fns/locale"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { useTranslation } from "@/i18n/client"
import { useParams } from "next/navigation"
import { convertToArabicNumerals } from "@/utils/numeralUtils"

type SingleDatePickerProps = {
    date: string | undefined // Changed from Date | undefined to string | undefined
    onDateChange: (date: Date | undefined) => void
    placeholder?: string
    disabled?: boolean
    minDate?: Date
    maxDate?: Date
    disabledFuture?: boolean
}

export function SingleDatePicker({
    date,
    onDateChange,
    placeholder = "DD/MM/YYYY",
    disabled = false,
    minDate,
    maxDate,
    disabledFuture = false,
}: SingleDatePickerProps) {
    const params = useParams() as { lng: string, webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng, "validations");
    const isRTL = lng === 'ar'

    // Get the appropriate locale for date-fns
    const locale = useMemo(() => {
        return lng === 'ar' ? ar : enUS
    }, [lng])


    const [inputValue, setInputValue] = useState("")
    const [isCalendarVisible, setIsCalendarVisible] = useState(false)
    const [isEditingInput, setIsEditingInput] = useState(isCalendarVisible)
    const [calendarMonth, setCalendarMonth] = useState<Date>()
    const [calendarPosition, setCalendarPosition] = useState<'bottom' | 'top'>('bottom')
    const calendarRef = useRef<any>(null)
    const inputRef = useRef<any>(null)
    const calendarContainerRef = useRef<HTMLDivElement>(null)

    // Convert formatted string to Date object for internal use
    const dateObject = useMemo(() => {
        return date ? moment(date, "DD-MM-YYYY").toDate() : undefined
    }, [date])

    useEffect(() => {
        if (date) {
            // Use the formatted string directly if it matches DD-MM-YYYY format
            if (moment(date, "DD-MM-YYYY", true).isValid()) {
                setInputValue(date.replace(/-/g, "/")) // Convert DD-MM-YYYY to DD/MM/YYYY for display
            } else {
                // Fallback: try to parse and format
                const parsedDate = moment(date).toDate()
                if (isValid(parsedDate)) {
                    setInputValue(format(parsedDate, "dd/MM/yyyy"))
                }
            }
        } else {
            setInputValue("")
        }
    }, [date])

    // Set default calendar month based on available date range
    useEffect(() => {
        // Initial setup of calendar month
        if (dateObject && isValid(dateObject)) {
            // If there's a selected date, show that month
            setCalendarMonth(dateObject)
        } else if (minDate && maxDate) {
            // If current date is within range, use it; otherwise use minDate
            const today = new Date()
            if (today >= minDate && today <= maxDate) {
                setCalendarMonth(today)
            } else {
                setCalendarMonth(minDate)
            }
        } else if (minDate) {
            setCalendarMonth(minDate)
        } else {
            setCalendarMonth(new Date())
        }
    }, [minDate, maxDate, dateObject]) // Now safe to use dateObject since it's memoized

    // Calculate optimal calendar position
    const calculateCalendarPosition = () => {
        if (!inputRef.current) return

        const inputRect = inputRef.current.getBoundingClientRect()
        const viewportHeight = window.innerHeight
        const calendarHeight = 320 // Approximate height of the calendar
        const spaceBelow = viewportHeight - inputRect.bottom
        const spaceAbove = inputRect.top

        // If there's not enough space below but enough space above, position at top
        if (spaceBelow < calendarHeight && spaceAbove > calendarHeight) {
            setCalendarPosition('top')
        } else {
            setCalendarPosition('bottom')
        }
    }

    // Recalculate position when calendar opens
    useEffect(() => {
        if (isCalendarVisible) {
            calculateCalendarPosition()

            // Also recalculate on window resize
            const handleResize = () => calculateCalendarPosition()
            window.addEventListener('resize', handleResize)

            return () => window.removeEventListener('resize', handleResize)
        }
    }, [isCalendarVisible])

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value
        setInputValue(value)

        if (!value) {
            onDateChange(undefined)
            return
        }

        const datePattern = /(\d{2}\/\d{2}\/\d{4})/
        const match = value.match(datePattern)

        if (match) {
            const parsedDate = parse(match[1], "dd/MM/yyyy", new Date())

            if (isValid(parsedDate)) {
                // Check if the parsed date is within the allowed range
                const isWithinRange =
                    (!minDate || parsedDate >= minDate) &&
                    (!maxDate || parsedDate <= maxDate) &&
                    (!disabledFuture || parsedDate <= new Date())

                if (isWithinRange) {
                    onDateChange(parsedDate)
                }
            }
        }
    }

    const handleInputFocus = () => {
        if (!disabled) {
            setIsEditingInput(true)
        }
    }

    const handleInputBlur = () => {
        setIsEditingInput(false)

        // Restore formatted value if input is invalid
        if (dateObject) {
            setInputValue(format(dateObject, "dd/MM/yyyy"))
        }
    }

    const toggleCalendar = () => {
        if (!isEditingInput && !disabled) {
            const newIsVisible = !isCalendarVisible
            setIsCalendarVisible(newIsVisible)

            // When opening the calendar, ensure it shows the selected date's month
            if (newIsVisible && dateObject && isValid(dateObject)) {
                setCalendarMonth(dateObject)
            }
        }
    }

    const handleClearDate = () => {
        onDateChange(undefined)
        setInputValue("")
        setIsCalendarVisible(false)
    }

    // Create disabled date matcher
    const getDisabledDates = () => {
        const disabledConditions = []

        if (minDate) {
            disabledConditions.push({ before: minDate })
        }

        if (maxDate) {
            disabledConditions.push({ after: maxDate })
        }

        if (disabledFuture) {
            const today = new Date()
            today.setHours(23, 59, 59, 999) // End of today
            disabledConditions.push({ after: today })
        }

        return disabledConditions
    }

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (calendarRef.current && !calendarRef.current.contains(event.target as Node)) {
                setIsCalendarVisible(false)
            }
        }

        document.addEventListener("mousedown", handleClickOutside)
        return () => {
            document.removeEventListener("mousedown", handleClickOutside)
        }
    }, [])

    // Dynamic classes for calendar positioning
    const getCalendarClasses = () => {
        const baseClasses = "absolute z-50 bg-white rounded-lg shadow-lg border border-gray-200 w-auto dark:bg-background dark:border-gray-700 max-sm:-ms-5"
        const rtlClasses = isRTL ? "rtl" : "ltr"

        if (calendarPosition === 'top') {
            return `${baseClasses} ${rtlClasses} bottom-full mb-2`
        } else {
            return `${baseClasses} ${rtlClasses} top-full mt-2`
        }
    }

    const getMonthOptions = () => {
        return Array.from({ length: 12 }, (_, i) => ({
            value: i,
            label: format(new Date(2000, i, 1), "LLLL", { locale }), // 👈 localized month name
        }))
    }

    const getYearOptions = () => {
        const currentYear = new Date().getFullYear()
        const startYear = minDate ? minDate.getFullYear() : currentYear - 100
        const endYear = maxDate ? maxDate.getFullYear() : currentYear + 10

        const years = []
        const formatter = new Intl.NumberFormat(lng === "ar" ? "ar-EG" : "en-US", {
            useGrouping: false,
        })

        for (let year = startYear; year <= endYear; year++) {
            years.push({ value: year, label: formatter.format(year) })
        }

        return years.reverse()
    }

    const handleMonthChange = (monthIndex: number) => {
        if (calendarMonth) {
            const newDate = new Date(calendarMonth.getFullYear(), monthIndex, 1)
            setCalendarMonth(newDate)
        }
    }

    const handleYearChange = (year: number) => {
        if (calendarMonth) {
            const newDate = new Date(year, calendarMonth.getMonth(), 1)
            setCalendarMonth(newDate)
        }
    }

    // Memoize formatters for DayPicker
    const formatters = useMemo(() => ({
        formatDay: (day: Date) => {
            const formatter = new Intl.NumberFormat(lng === "ar" ? "ar-EG" : "en-US")
            return formatter.format(day.getDate())
        },
        formatWeekdayName: (day: Date) => {
            return format(day, "EEE", { locale })
        },
        formatCaption: (date: Date) => {
            const formatted = format(date, "LLLL yyyy", { locale })
            return convertToArabicNumerals(formatted, lng)
        },
    }), [lng, locale]) // Dependencies for formatters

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
                    placeholder={placeholder}
                    disabled={disabled}
                    className={`w-full rounded-md px-2 py-2 ${isRTL ? 'ps-10' : 'pe-10'} focus:outline-none focus:ring-1 focus:ring-gray-200 bg-white text-gray-800 disabled:opacity-50 disabled:cursor-not-allowed`}
                    onClick={(e) => {
                        if (!isEditingInput && !disabled) {
                            toggleCalendar()
                            e.currentTarget.blur()
                        }
                    }}
                />
                <button
                    onClick={toggleCalendar}
                    disabled={disabled}
                    className={`absolute ${isRTL ? 'start-3' : 'end-3'} top-1/2 transform -translate-y-1/2 text-teal-600 hover:text-teal-700 disabled:opacity-50 disabled:cursor-not-allowed`}
                    type="button"
                >
                    <Calendar size={20} />
                </button>

                {isCalendarVisible && !disabled && (
                    <div className={getCalendarClasses()}>
                        <div className={`flex max-h-full overflow-hidden ${isRTL ? 'flex-row-reverse' : ''}`}>
                            <div className="p-4 flex-shrink-0 custome-datepicker-calendar">
                                <DayPicker
                                    mode="single"
                                    selected={dateObject}
                                    onSelect={(newDate) => {
                                        if (newDate) {
                                            // Fix: Ensure we preserve the exact date without timezone issues
                                            const correctedDate = new Date(newDate.getFullYear(), newDate.getMonth(), newDate.getDate())
                                            onDateChange(correctedDate)
                                            setIsCalendarVisible(false)
                                        }
                                    }}
                                    // Use the calculated calendar month
                                    defaultMonth={calendarMonth}
                                    onMonthChange={setCalendarMonth}
                                    fromDate={minDate}
                                    toDate={maxDate}
                                    showOutsideDays={false}
                                    disabled={getDisabledDates()}
                                    locale={locale}
                                    formatters={formatters}
                                    styles={{
                                        root: {
                                            width: "100%",
                                            fontSize: "14px",
                                        }
                                    }}
                                    modifiersClassNames={{
                                        selected: "bg-teal-500 rounded text-white hover:bg-teal-600",
                                        today: "bg-purple-300 rounded",

                                    }}

                                    classNames={classNames}
                                    weekStartsOn={isRTL ? 6 : 1} // Start week on Sunday for Arabic, Monday for others
                                    dir={isRTL ? 'rtl' : 'ltr'}
                                    footer={
                                        (<div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-200">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={handleClearDate}
                                                className="text-primary border-gray-300 hover:border-gray-400"
                                            >
                                                {t('date_time_picker.clear')}
                                            </Button>
                                        </div>
                                        )}
                                />
                            </div>

                            <div className="border-l border-gray-200 min-w-[120px] sm:min-w-[150px] dark:border-gray-600 p-4 bg-gray-50 dark:bg-gray-700">
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('date_time_picker.month')}</label>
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
                                            <ChevronDown className="absolute end-2 top-2.5 h-4 w-4 text-gray-400 pointer-events-none" />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('date_time_picker.year')}</label>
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
                                            <ChevronDown className="absolute end-2 top-2.5 h-4 w-4 text-gray-400 pointer-events-none" />
                                        </div>
                                    </div>
                                </div>
                            </div>

                        </div>
                    </div>
                )}
            </div>
        </div>

    )
}