"use client";

import {
    flexRender,
    getCoreRowModel,
    useReactTable,
    type ColumnDef,
} from "@tanstack/react-table";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { LabeledGuardAvailabilityRow } from "@/lib/guardAvailabilityPresentation";

const COLUMN_WIDTHS = ["8%", "22%", "18%", "16%", "16%", "20%"];

type GuardAvailabilitySectionTableProps = {
    columns: ColumnDef<LabeledGuardAvailabilityRow>[];
    data: LabeledGuardAvailabilityRow[];
    emptyMessage: string;
    showHeader?: boolean;
    tableClass?: string;
};

const GuardAvailabilitySectionTable = ({
    columns,
    data,
    emptyMessage,
    showHeader = true,
    tableClass,
}: GuardAvailabilitySectionTableProps) => {
    const table = useReactTable({
        data,
        columns,
        getCoreRowModel: getCoreRowModel(),
    });

    if (data.length === 0) {
        return (
            <div className="py-4 text-center text-sm text-muted-foreground">{emptyMessage}</div>
        );
    }

    return (
        <div className={cn("w-full overflow-x-auto", tableClass)}>
            <Table className="table-fixed w-full">
                <colgroup>
                    {COLUMN_WIDTHS.map((width, index) => (
                        <col key={index} style={{ width }} />
                    ))}
                </colgroup>
                {showHeader && (
                    <THead>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <TR key={headerGroup.id} className="dark:border-primary/50">
                                {headerGroup.headers.map((header) => (
                                    <TH key={header.id}>
                                        {header.isPlaceholder
                                            ? null
                                            : flexRender(
                                                  header.column.columnDef.header,
                                                  header.getContext()
                                              )}
                                    </TH>
                                ))}
                            </TR>
                        ))}
                    </THead>
                )}
                <TBody className="[&_tr:last-child]:border-b">
                    {table.getRowModel().rows.map((row) => (
                        <TR key={row.id}>
                            {row.getVisibleCells().map((cell) => (
                                <TD key={cell.id}>
                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </TD>
                            ))}
                        </TR>
                    ))}
                </TBody>
            </Table>
        </div>
    );
};

export default GuardAvailabilitySectionTable;
