"use client";

import type { ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type Props = {
    content?: ReactNode;
    children: ReactNode;
    className?: string;
    contentClassName?: string;
    side?: "top" | "right" | "bottom" | "left";
    align?: "start" | "center" | "end";
};

/**
 * Shows extra info on click/tap (works on mobile).
 * Prefer this over Radix Tooltip for status badges — hover tooltips don't open on touch.
 */
export function TapFriendlyTooltip({
    content,
    children,
    className,
    contentClassName,
    side = "top",
    align = "center",
}: Props) {
    if (content == null || content === false || content === "") {
        return <>{children}</>;
    }

    return (
        <Popover>
            <PopoverTrigger asChild>
                <span
                    className={cn(
                        "inline-flex cursor-pointer touch-manipulation",
                        className
                    )}
                >
                    {children}
                </span>
            </PopoverTrigger>
            <PopoverContent
                side={side}
                align={align}
                className={cn(
                    "z-[100] w-auto max-w-[min(90vw,20rem)] break-words p-2 text-sm text-foreground",
                    contentClassName
                )}
                onOpenAutoFocus={(e) => e.preventDefault()}
            >
                {typeof content === "string" || typeof content === "number" ? (
                    <p>{content}</p>
                ) : (
                    content
                )}
            </PopoverContent>
        </Popover>
    );
}
