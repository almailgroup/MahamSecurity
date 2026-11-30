"use client";

import type React from "react";
import { useState, useEffect, useRef } from "react";
import {
    type ColumnDef,
    type ColumnFiltersState,
    type SortingState,
    type VisibilityState,
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
} from "@tanstack/react-table";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search-input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import PaginationCard from "../PaginationCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { TABLE_TRUNCATED_TD_CLASS } from "@/components/common/tables/TableTruncatedCell";
import { formatLocalizedNumber } from "@/utils/numeralUtils";

interface DataTableProps<TData, TValue> {
    title?: string | React.ReactNode;
    columns: ColumnDef<TData, TValue>[];
    data: TData[];
    searchKey?: string;
    searchPlaceholder?: string;
    onSearch?: (value: string) => void;
    totalCount?: number;
    currentPage?: number;
    limit?: number;
    totalPages?: number;
    onPageChange?: (page: number) => void;
    handleLimitChange?: (limit: number) => void;
    showCheckbox?: boolean;
    showPagination?: boolean;
    headerActions?: React.ReactNode;
    headerFilters?: React.ReactNode; // New prop for filters
    headerDatePicker?: React.ReactNode; // New prop for date picker
    inlineHeaderFilters?: boolean;
    isLoading?: boolean;
    loadingComponent?: React.ReactNode;
    emptyState?: React.ReactNode;
    className?: string;
    tableClass?: string;
}

export function DataTable<TData, TValue>({
    title,
    columns,
    data,
    searchKey,
    searchPlaceholder = "Search...",
    onSearch,
    totalCount = 0,
    currentPage = 1,
    limit = 10,
    totalPages = 1,
    onPageChange,
    handleLimitChange,
    showCheckbox = false,
    showPagination = true,
    headerActions,
    headerFilters, // New prop
    headerDatePicker, // New prop
    inlineHeaderFilters = false,
    isLoading = false,
    loadingComponent,
    emptyState,
    className,
    tableClass,
}: DataTableProps<TData, TValue>) {
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
    const [rowSelection, setRowSelection] = useState({});
    const [searchValue, setSearchValue] = useState("");
    const [internalPageSize, setInternalPageSize] = useState(limit);
    // After the first settled load, never replace the table with a blocking spinner again
    // (lists often pass isFetching; a hung refetch used to leave the UI stuck).
    const hasLoadedOnceRef = useRef(false);
    if (!isLoading) {
        hasLoadedOnceRef.current = true;
    }
    const showBlockingLoader = Boolean(
        isLoading && loadingComponent && !hasLoadedOnceRef.current
    );

    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");

    const isServerPagination = !!onPageChange;
    const filteredColumns = showCheckbox ? columns : columns.filter((column) => column.id !== "select");

    const table = useReactTable({
        data,
        columns: filteredColumns,
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        getCoreRowModel: getCoreRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        onColumnVisibilityChange: setColumnVisibility,
        onRowSelectionChange: setRowSelection,
        state: {
            sorting,
            columnFilters,
            columnVisibility,
            rowSelection,
        },
        manualPagination: isServerPagination,
        pageCount: isServerPagination ? totalPages : undefined,
        autoResetPageIndex: false,
    });

    // Sync internal page size with external changes
    useEffect(() => {
        setInternalPageSize(limit);
    }, [limit]);

    // Handle client-side pagination when not using server pagination
    useEffect(() => {
        if (!isServerPagination) {
            table.setPageSize(internalPageSize);
        }
    }, [internalPageSize, isServerPagination, table]);

    const handleSearch = () => {
        if (onSearch) {
            onSearch(searchValue);
        } else if (searchKey) {
            table.getColumn(searchKey)?.setFilterValue(searchValue);
        }
        // Reset to first page when searching
        if (isServerPagination) {
            onPageChange?.(1);
        } else {
            table.setPageIndex(0);
        }
    };

    const handleClearSearch = () => {
        setSearchValue("");
        if (onSearch) {
            onSearch("");
        } else if (searchKey) {
            table.getColumn(searchKey)?.setFilterValue("");
        }
        // Reset to first page when clearing search
        if (isServerPagination) {
            onPageChange?.(1);
        } else {
            table.setPageIndex(0);
        }
    };

    const handlePageSizeChange = (value: string) => {
        const newSize = Number(value);
        setInternalPageSize(newSize);
        if (handleLimitChange) {
            handleLimitChange(newSize);
        }
        // Reset to first page when changing page size
        if (isServerPagination) {
            onPageChange?.(1);
        } else {
            table.setPageIndex(0);
        }
    };

    const getPaginationState = () => {
        if (isServerPagination) {
            return {
                currentPage,
                totalPages,
                totalCount,
            };
        }
        return {
            currentPage: table.getState().pagination.pageIndex + 1,
            totalPages: table.getPageCount(),
            totalCount: data.length,
        };
    };

    const {
        currentPage: displayPage,
        totalPages: displayTotalPages,
        totalCount: displayTotalCount,
    } = getPaginationState();

    return (
        <Card className={`mb-6 ${className}`}>
            {(title || searchKey || headerActions || headerFilters || headerDatePicker) && (
                <CardHeader className="flex flex-col gap-4">
                    {/* First Row: Title */}
                    {title && (
                        <div className="flex items-center">
                            <CardTitle>{title}</CardTitle>
                        </div>
                    )}

                    {/* Second Row: Search + Actions on top, Filters below */}
                    {(searchKey || headerFilters || headerActions || headerDatePicker) && (
                        <div className="flex flex-col gap-4 w-full">
                            {/* Top row: Search and Actions */}
                            {/* Top row: Search/DatePicker + Actions */}
                            <div className="flex flex-wrap items-center justify-between gap-4 w-full">
                                <div className="flex flex-wrap items-center gap-3 min-w-0">
                                    {searchKey && (
                                        <SearchInput
                                            placeholder={searchPlaceholder || t("common.searchPlaceholder")}
                                            value={searchValue}
                                            onChange={setSearchValue}
                                            onSearch={handleSearch}
                                            onClear={handleClearSearch}
                                            className="w-full max-w-[200px]"
                                        />
                                    )}
                                    {headerDatePicker && (
                                        <div className="w-[220px] shrink-0">
                                            {headerDatePicker}
                                        </div>
                                    )}
                                    {inlineHeaderFilters && headerFilters && (
                                        <div className="flex flex-wrap items-center gap-3">
                                            {headerFilters}
                                        </div>
                                    )}
                                </div>
                                {/* Right side: Action buttons */}
                                {headerActions && (
                                    <div className="flex items-center gap-2 shrink-0 ms-auto">
                                        {headerActions}
                                    </div>
                                )}
                            </div>

                            {/* Bottom row: Filters */}
                            {headerFilters && !inlineHeaderFilters && (
                                <div className="flex flex-wrap items-center gap-3 w-full justify-start">
                                    {headerFilters}
                                </div>
                            )}
                        </div>
                    )}
                </CardHeader>
            )}

            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="w-full">
                    <div className={cn("mb-4", tableClass)}>
                        {showBlockingLoader ? (
                            loadingComponent
                        ) : (
                            <Table>
                                <THead>
                                    {table.getHeaderGroups().map((headerGroup) => (
                                        <TR key={headerGroup.id} className="dark:border-primary/50">
                                            {headerGroup.headers.map((header) => (
                                                <TH
                                                    key={header.id}
                                                    className={header.column.id === "actions" ? "sticky right-0 z-10 bg-card" : undefined}
                                                >
                                                    {header.isPlaceholder
                                                        ? null
                                                        : flexRender(header.column.columnDef.header, header.getContext())}
                                                </TH>
                                            ))}
                                        </TR>
                                    ))}
                                </THead>
                                <TBody className="[&_tr:last-child]:border-b">
                                    {table.getRowModel().rows?.length ? (
                                        table.getRowModel().rows.map((row) => (
                                            <TR
                                                key={row.id}
                                                data-state={row.getIsSelected() && "selected"}
                                            >
                                                {row.getVisibleCells().map((cell) => (
                                                    <TD
                                                        key={cell.id}
                                                        className={cn(
                                                            TABLE_TRUNCATED_TD_CLASS,
                                                            cell.id.includes("_actions") ? "text-end sticky right-0 z-10 bg-card" : "text-start"
                                                        )}
                                                    >
                                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                    </TD>
                                                ))}
                                            </TR>
                                        ))
                                    ) : (
                                        <TR>
                                            <TD colSpan={filteredColumns.length} className="h-24 text-center">
                                                {emptyState || t("common.data_not_found")}
                                            </TD>
                                        </TR>
                                    )}
                                </TBody>
                            </Table>
                        )}
                    </div>
                    {showPagination && data.length > 0 && (
                        <div className="flex items-center justify-between px-4 py-2 border-t">
                            <div className="flex w-full gap-5 items-center">
                                <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{t("common.rows_per_page")}</span>
                                <Select value={String(internalPageSize)} onValueChange={handlePageSizeChange}>
                                    <SelectTrigger className="w-[100px]">
                                        <SelectValue placeholder={formatLocalizedNumber(internalPageSize, lng)} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {[10, 20, 30, 40, 50].map((size) => (
                                            <SelectItem key={size} value={String(size)}>
                                                {formatLocalizedNumber(size, lng)}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <PaginationCard
                                totalCount={displayTotalCount}
                                currentPage={displayPage}
                                totalPages={displayTotalPages}
                                lng={lng}
                                onPageChange={(page) => {
                                    if (isServerPagination) {
                                        onPageChange?.(page);
                                    } else {
                                        table.setPageIndex(page - 1);
                                    }
                                }}
                            />
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
