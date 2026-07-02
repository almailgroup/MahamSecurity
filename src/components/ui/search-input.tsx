"use client";

import type React from "react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchInputProps {
   placeholder?: string;
   onSearch?: (value: string) => void;
   onClear?: () => void;
   className?: string;
   value?: string;
   onChange?: (value: string) => void;
}

export function SearchInput({
   placeholder = "Search...",
   onSearch,
   onClear,
   className,
   value: controlledValue,
   onChange,
}: SearchInputProps) {
   const [internalValue, setInternalValue] = useState("");

   // Use controlled value if provided, otherwise use internal state
   const searchValue = controlledValue !== undefined ? controlledValue : internalValue;
   const setSearchValue = onChange || setInternalValue;

   const handleSearch = () => {
      onSearch?.(searchValue);
   };

   const handleClear = () => {
      setSearchValue("");
      onClear?.();
   };

   const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
         e.preventDefault();
         handleSearch();
      }
   };

   return (
      <div className={cn("relative flex items-center", className)}>
         <div className="relative flex-1">
            <Input
               type="text"
               placeholder={placeholder}
               value={searchValue}
               onChange={(e) => setSearchValue(e.target.value)}
               onKeyDown={handleKeyDown}
               className={cn("h-10 w-full min-w-0", searchValue ? "pe-16" : "pe-10")}
            />
            <div className="absolute end-0 top-0 flex h-full items-center">
               <div className="flex h-full items-center gap-0">
                  {searchValue ? (
                     <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-full shrink-0 rounded-none px-1.5 hover:bg-transparent"
                        onClick={handleClear}
                     >
                        <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                        <span className="sr-only">Clear search</span>
                     </Button>
                  ) : null}
                  <Button
                     type="button"
                     variant="ghost"
                     size="sm"
                     className="h-full shrink-0 rounded-none px-1.5 hover:bg-transparent"
                     onClick={handleSearch}
                  >
                     <Search className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                     <span className="sr-only">Search</span>
                  </Button>
               </div>
            </div>
         </div>
      </div>
   );
}
