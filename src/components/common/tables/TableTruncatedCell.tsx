import { cn } from "@/lib/utils";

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
    "align-middle whitespace-nowrap [&:has([data-table-truncate])]:w-[1%] [&:has([data-table-truncate])]:max-w-[280px] [&:has([data-table-truncate=wide])]:max-w-[320px] [&:has([data-table-truncate])]:overflow-hidden";

export function TableTruncatedCell({ value, fallback = "-", className, wide = false }: Props) {
    const text = value?.trim() || fallback;

    return (
        <div
            data-table-truncate={wide ? "wide" : "true"}
            className={cn("block w-full min-w-0 truncate leading-normal", className)}
            title={text !== fallback ? text : undefined}
        >
            {text}
        </div>
    );
}
