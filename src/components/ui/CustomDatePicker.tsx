"use client"

import { format, parse, isValid } from "date-fns"
import { Calendar, X } from "lucide-react"
import type React from "react"
import { useEffect, useRef, useState } from "react"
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
    disabledFuture?: boolean
}

export function SingleDatePicker({
    date,
    onDateChange,
    placeholder = "DD/MM/YYYY",
    disabled = false,
    minDate,
    disabledFuture = false,
}: SingleDatePickerProps) {
    const [inputValue, setInputValue] = useState("")
    const [isCalendarVisible, setIsCalendarVisible] = useState(false)
    const [isEditingInput, setIsEditingInput] = useState(false)
    const calendarRef = useRef<any>(null)
    const inputRef = useRef<any>(null)

    useEffect(() => {
        if (date) {
            setInputValue(format(date, "dd/MM/yyyy"))
        } else {
            setInputValue("")
        }
    }, [date])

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
                onDateChange(parsedDate)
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
        if (date) {
            setInputValue(format(date, "dd/MM/yyyy"))
        }
    }

    const toggleCalendar = () => {
        if (!isEditingInput && !disabled) {
            setIsCalendarVisible(!isCalendarVisible)
        }
    }

    const handleClearDate = () => {
        onDateChange(undefined)
        setInputValue("")
        setIsCalendarVisible(false)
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
                    className="w-full rounded-md px-2 py-2 focus:outline-none focus:ring-1 focus:ring-gray-200 bg-white text-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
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
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-teal-600 hover:text-teal-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    type="button"
                >
                    <Calendar size={20} />
                </button>
            </div>

            {isCalendarVisible && !disabled && (
                <div className="absolute z-50 mt-2 bg-white rounded-lg shadow-lg border border-gray-200 w-auto dark:bg-background dark:border-gray-700">
                    <div className="p-4">
                        <DayPicker
                            mode="single"
                            selected={date}
                            onSelect={(newDate) => {
                                if (newDate) {
                                    // Fix: Ensure we preserve the exact date without timezone issues
                                    const correctedDate = new Date(newDate.getFullYear(), newDate.getMonth(), newDate.getDate())
                                    onDateChange(correctedDate)
                                    setIsCalendarVisible(false)
                                }
                            }}
                            // Fix: Use current date or selected date for default month, but handle month transitions properly
                            defaultMonth={date ?? new Date()}
                            // Fix: Prevent automatic month navigation that might cause date changes
                            fromDate={minDate}
                            showOutsideDays={false}
                            // disabled={minDate ? { before: minDate } : undefined}
                            disabled={[
                                ...(minDate ? [{ before: minDate }] : []),
                                ...(disabledFuture ? [{ after: new Date() }] : [])
                            ]}

                            styles={{
                                root: { width: "100%" },
                            }}
                            modifiersClassNames={{
                                selected: "bg-teal-500 text-white hover:bg-teal-600",
                                today: "bg-purple-300",
                            }}
                            classNames={classNames}
                            // classNames={{
                            //     months: "flex flex-col space-y-4",
                            //     month_caption: "text-center",
                            //     caption: "flex justify-between items-center",
                            //     caption_label: "text-base font-medium",
                            //     day: "h-10 w-10 p-0 font-normal aria-selected:opacity-100 hover:bg-teal-50",
                            //     nav: "flex flex-rows items-start justify-between",
                            //     button_previous: "absolute left-1",
                            //     button_next: "absolute right-1",
                            //     chevron: "size-5 color-gray-500 dark:color-white-300",
                            // }}
                            weekStartsOn={1} // Start week on Monday
                            footer={
                                <div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-200">
                                    <Button
                                        type="button"
                                        variant="lightPrimary"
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
                </div>
            )}
        </div>
    )
}