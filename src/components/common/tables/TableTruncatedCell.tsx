"use client";

import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Props = {
    value?: string | null;
    fallback?: string;
    className?: string;
    /** Use for email / longer text columns (320px cap vs 280px). */
    wide?: boolean;
};

/** Kept for backward compatibility — truncation/layout is handled in DataTable. */
export const DATA_TABLE_TRUNCATABLE_CLASS = "";

/** Apply on `<TD>` (DataTable does this automatically). Caps width only for truncate cells. */
export const TABLE_TRUNCATED_TD_CLASS =
    "align-middle [&:has([data-table-truncate])]:whitespace-nowrap [&:has([data-table-truncate])]:max-w-[280px] [&:has([data-table-truncate=wide])]:max-w-[320px] [&:has([data-table-truncate])]:overflow-hidden";

/**
 * Truncates long cell text with ellipsis.
 * Desktop: native `title` on hover.
 * Mobile: tap opens a popover with the full value (native title tooltips don't work on touch).
 */
export function TableTruncatedCell({ value, fallback = "-", className, wide = false }: Props) {
    const text = value?.trim() || fallback;
    const showFull = Boolean(value?.trim());
    const truncateAttr = wide ? "wide" : "true";
    const sharedClassName = cn(
        "block w-full min-w-0 truncate leading-normal text-start",
        className
    );

    if (!showFull) {
        return (
            <div data-table-truncate={truncateAttr} className={sharedClassName}>
                {fallback}
            </div>
        );
    }

    return (
        <Popover>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    data-table-truncate={truncateAttr}
                    className={cn(
                        sharedClassName,
                        "cursor-pointer appearance-none border-0 bg-transparent p-0 font-[inherit] text-inherit touch-manipulation"
                    )}
                    title={text}
                    aria-label={text}
                >
                    {text}
                </button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                side="bottom"
                className="z-[100] w-auto max-w-[min(90vw,20rem)] break-words p-2 text-sm text-foreground"
                onOpenAutoFocus={(e) => e.preventDefault()}
            >
                {text}
            </PopoverContent>
        </Popover>
    );
}
