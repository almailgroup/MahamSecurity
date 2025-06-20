"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { X, ChevronDown } from 'lucide-react'
import { cn } from "@/lib/utils"

interface Option {
    _id: string
    title: string
}

interface MultiSelectProps {
    options: Option[]
    value: string[]
    onChange: (value: string[]) => void
    placeholder?: string
    disabled?: boolean
    className?: string
    instructionText?: string // New prop for showing instruction text
    showInstruction?: boolean // New prop to control when to show instruction
}

export function MultiSelect({
    options = [],
    value = [],
    onChange,
    placeholder = "Select options...",
    disabled = false,
    className,
    instructionText,
    showInstruction = false,
}: MultiSelectProps) {
    const [isOpen, setIsOpen] = useState(false)
    const [searchTerm, setSearchTerm] = useState("")
    const dropdownRef = useRef<HTMLDivElement>(null)
    const inputRef = useRef<HTMLInputElement>(null)

    // Get selected option objects
    const selectedOptions = options.filter((option) => {
        if (Array.isArray(value)) {
            return value.some((val: any) => {
                if (typeof val === "string") {
                    return val === option._id
                }
                return val._id === option._id
            })
        }
        return false
    })

    // Close dropdown when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false)
                setSearchTerm("")
            }
        }

        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [])

    // Filter options based on search term
    const filteredOptions = options.filter(
        (option) => option.title.toLowerCase().includes(searchTerm.toLowerCase()) && !value.includes(option._id),
    )

    const handleSelect = (optionId: string) => {
        if (!value.includes(optionId)) {
            onChange([...value, optionId])
        }
        setSearchTerm("")
    }

    const handleRemove = (optionId: string) => {
        onChange(value.filter((id) => id !== optionId))
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Backspace" && searchTerm === "" && value.length > 0) {
            // Remove last selected item when backspace is pressed and input is empty
            onChange(value.slice(0, -1))
        }
    }

    return (
        <div className={cn("relative", className)} ref={dropdownRef}>
            <div
                className={cn(
                    "min-h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm ring-offset-background",
                    "cursor-text",
                    disabled && "cursor-not-allowed opacity-50",
                    className,
                )}
                onClick={() => {
                    if (!disabled) {
                        setIsOpen(true)
                        inputRef.current?.focus()
                    }
                }}
            >
                <div className="flex flex-wrap gap-1 items-center">
                    {/* Selected tags */}
                    {selectedOptions.map((option) => (
                        <div
                            key={option._id}
                            className="inline-flex items-center gap-1 bg-primary/20 text-primary px-2 py-1 rounded-md text-xs font-medium"
                        >
                            <span>{option.title}</span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-4 w-4 p-0 hover:bg-primary hover:text-white"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    handleRemove(option._id)
                                }}
                                disabled={disabled}
                            >
                                <X className="h-3 w-3" />
                            </Button>
                        </div>
                    ))}

                    {/* Search input */}
                    <input
                        ref={inputRef}
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={value.length === 0 ? placeholder : ""}
                        className="flex-1 min-w-[120px] bg-transparent border-none outline-none text-sm placeholder:text-muted-foreground"
                        disabled={disabled}
                        onFocus={() => setIsOpen(true)}
                    />

                    {/* Dropdown arrow */}
                    <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                </div>
            </div>

            {/* Dropdown */}
            {isOpen && !disabled && (
                <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-md shadow-lg max-h-60 overflow-auto">
                    {showInstruction && instructionText ? (
                        <div className="px-3 py-2 text-sm text-muted-foreground">
                            {instructionText}
                        </div>
                    ) : filteredOptions.length > 0 ? (
                        <div className="p-1">
                            {filteredOptions.map((option) => (
                                <div
                                    key={option._id}
                                    className="flex items-center justify-between px-2 py-2 text-sm cursor-pointer hover:bg-primary/20 hover:text-white-foreground rounded-sm"
                                    onClick={() => handleSelect(option._id)}
                                >
                                    <span>{option.title}</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="p-2 text-sm text-center text-muted-foreground">
                            {searchTerm ? "No options found" : "No more options available"}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
