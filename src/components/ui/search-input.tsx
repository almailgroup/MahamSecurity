"use client"

import type React from "react"
import { useState } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Search, X } from "lucide-react"
import { cn } from "@/lib/utils"

interface SearchInputProps {
    placeholder?: string
    onSearch?: (value: string) => void
    onClear?: () => void
    className?: string
    value?: string
    onChange?: (value: string) => void
}

export function SearchInput({
    placeholder = "Search...",
    onSearch,
    onClear,
    className,
    value: controlledValue,
    onChange,
}: SearchInputProps) {
    const [internalValue, setInternalValue] = useState("")

    // Use controlled value if provided, otherwise use internal state
    const searchValue = controlledValue !== undefined ? controlledValue : internalValue
    const setSearchValue = onChange || setInternalValue

    const handleSearch = () => {
        onSearch?.(searchValue)
    }

    const handleClear = () => {
        setSearchValue("")
        onClear?.()
    }

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") {
            handleSearch()
        }
    }

    return (
        <div className={cn("relative flex items-center", className)}>
            <div className="relative flex-1">
                <Input
                    type="search"
                    placeholder={placeholder}
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="pr-12"
                />
                <div className="absolute right-0 top-0 h-full flex items-center">
                    {/* {searchValue && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-full px-2 hover:bg-transparent"
                            onClick={handleClear}
                        >
                            <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                            <span className="sr-only">Clear search</span>
                        </Button>
                    )} */}
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-full px-3 hover:bg-transparent border-l"
                        onClick={handleSearch}
                    >
                        <Search className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                        <span className="sr-only">Search</span>
                    </Button>
                </div>
            </div>
        </div>
    )
}
