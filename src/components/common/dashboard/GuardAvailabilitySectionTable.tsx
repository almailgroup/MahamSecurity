"use client";

import {
    flexRender,
    getCoreRowModel,
    useReactTable,
    type ColumnDef,
} from "@tanstack/react-table";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { DATA_TABLE_TRUNCATABLE_CLASS } from "@/components/common/tables/TableTruncatedCell";
import type { LabeledGuardAvailabilityRow } from "@/lib/guardAvailabilityPresentation";

export const GUARD_AVAILABILITY_COLUMN_WIDTHS = ["8%", "22%", "18%", "16%", "16%", "20%"] as const;

type GuardAvailabilitySectionTableProps = {
    columns: ColumnDef<LabeledGuardAvailabilityRow>[];
    data: LabeledGuardAvailabilityRow[];
    emptyMessage: string;
    tableClass?: string;
};

const GuardAvailabilitySectionTable = ({
    columns,
    data,
    emptyMessage,
    tableClass,
}: GuardAvailabilitySectionTableProps) => {
    const table = useReactTable({
        data,
        columns,
        getCoreRowModel: getCoreRowModel(),
    });

    const headerGroups = table.getHeaderGroups();
    const rows = table.getRowModel().rows;

    return (
        <div className={cn("w-full overflow-x-auto", DATA_TABLE_TRUNCATABLE_CLASS, tableClass)}>
            <Table className="table-fixed w-full">
                <colgroup>
                    {GUARD_AVAILABILITY_COLUMN_WIDTHS.map((width, index) => (
                        <col key={index} style={{ width }} />
                    ))}
                </colgroup>
                <THead>
                    {headerGroups.map((headerGroup) => (
                        <TR key={headerGroup.id} className="dark:border-primary/50">
                            {headerGroup.headers.map((header, index) => (
                                <TH
                                    key={header.id}
                                    className="align-top"
                                    style={{ width: GUARD_AVAILABILITY_COLUMN_WIDTHS[index] }}
                                >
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
                <TBody className="[&_tr:last-child]:border-b">
                    {rows.length > 0 ? (
                        rows.map((row) => (
                            <TR key={row.id}>
                                {row.getVisibleCells().map((cell, index) => (
                                    <TD
                                        key={cell.id}
                                        className="max-w-0 align-top"
                                        style={{ width: GUARD_AVAILABILITY_COLUMN_WIDTHS[index] }}
                                    >
                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                    </TD>
                                ))}
                            </TR>
                        ))
                    ) : (
                        <TR>
                            <TD
                                colSpan={GUARD_AVAILABILITY_COLUMN_WIDTHS.length}
                                className="py-4 text-center text-sm text-muted-foreground"
                            >
                                {emptyMessage}
                            </TD>
                        </TR>
                    )}
                </TBody>
            </Table>
        </div>
    );
};

export default GuardAvailabilitySectionTable;
