import { cn } from "@/lib/utils";

type Props = {
    value?: string | null;
    fallback?: string;
    className?: string;
};

/**
 * Use with DataTable `tableClass={DATA_TABLE_TRUNCATABLE_CLASS}` on list pages only.
 * Avoids editing the shared DataTable while still constraining long name cells.
 */
export const DATA_TABLE_TRUNCATABLE_CLASS =
    "[&_table]:w-full [&_table]:table-fixed [&_th]:align-top [&_td]:max-w-0 [&_td]:align-top [&_tbody_tr]:!whitespace-normal [&_td:last-child]:max-w-none [&_td:last-child]:!whitespace-nowrap";

export function TableTruncatedCell({ value, fallback = "-", className }: Props) {
    const text = value?.trim() || fallback;

    return (
        <div
            className={cn("block w-full min-w-0 truncate", className)}
            title={text !== fallback ? text : undefined}
        >
            {text}
        </div>
    );
}
