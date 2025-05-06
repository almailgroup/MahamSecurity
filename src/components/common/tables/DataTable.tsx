"use client";
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table"
import { ColumnDef, ColumnFiltersState, flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, SortingState, useReactTable, VisibilityState } from "@tanstack/react-table"
import { ArrowUpDown } from "lucide-react"
import { useState } from "react"
import DropdownMenuCard from "../DropdownMenuCard"
import PaginationCard from "../PaginationCard"
import { ContentLayout } from "@/components/layout/contentLayout";
import { Badge } from "@/components/ui/badge";
import OrdersTable from "../dashboard/OrdersTable";
import Image from "next/image";
import { ImagePath } from "@/Constant";


type dataTableProps = {
    className?: string
}

const data: Payment[] = [
    {
        profile: `${ImagePath}/avatar/Avatar1.jpg`,
        name: 'Evans Mayo',
        year: '2019',
        date: '05 Aug',
        product: 'Cap',
        country: `${ImagePath}/flag/1.png`,
        total: '$508653',
        status: 'Completed',
    },
    {
        profile: `${ImagePath}/avatar/Avatar2.jpg`,
        name: 'Smith Lovell',
        year: '2020',
        date: '21 March',
        product: 'Branded Shoes',
        country: `${ImagePath}/flag/2.png`,
        total: '$372870',
        status: 'Completed',
    },
    {
        profile: `${ImagePath}/avatar/Avatar3.jpg`,
        name: 'Jones Brooks',
        year: '2021',
        date: '09 March',
        product: 'Cap',
        country: `${ImagePath}/flag/3.png`,
        total: '$312233',
        status: 'Pending',
    },
    {
        profile: `${ImagePath}/avatar/Avatar4.jpg`,
        name: 'Brown Acum',
        year: '2021',
        date: '09 March',
        product: 'Cell Phone',
        country: `${ImagePath}/flag/4.png`,
        total: '$748123',
        status: 'Canceled',
    },
    {
        profile: `${ImagePath}/avatar/Avatar5.jpg`,
        name: 'Evans Mayo',
        year: '2022',
        date: '09 March',
        product: 'Earings',
        country: `${ImagePath}/flag/5.png`,
        total: '	$458653',
        status: 'Canceled',
    },
    {
        profile: `${ImagePath}/avatar/Avatar6.jpg`,
        name: 'Wilson Pipes',
        year: '2022',
        date: '12 Jan',
        product: 'Iphone 11',
        country: `${ImagePath}/flag/5.png`,
        total: '$508653',
        status: 'Completed',
    },
]


export type Payment = {
    profile: string;
    name: string;
    year: string;
    date: string;
    product: string;
    country: string;
    total: string;
    status: "Completed" | "Pending" | "Canceled"
}

export const columns: ColumnDef<Payment>[] = [
    {
        id: "select",
        header: ({ table }) => (
            <Checkbox
                checked={
                    table.getIsAllPageRowsSelected() ||
                    (table.getIsSomePageRowsSelected() && "indeterminate")
                }
                onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
                aria-label="Select all"
            />
        ),
        cell: ({ row }) => (
            <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(value) => row.toggleSelected(!!value)}
                aria-label="Select row"
            />
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "profile",
        header: "Profile",
        cell: ({ row }) => (
            <div className="flex items-center gap-3">
                <div className="h-12 w-12 bg-primary/10 flex items-center justify-center rounded-full">
                    <Image src={row.getValue("profile")} alt="" width={40} height={40} className="h-10 w-10 rounded-full" />
                </div>
                <div className="">
                    <p>{row.original.name}</p>
                    <p>{row.original.year}</p>
                </div>
            </div>
        ),
    },
    {
        accessorKey: "date",
        header: 'Date',
        cell: ({ row }) => <div>{row.getValue("date")}</div>,
    },
    {
        accessorKey: "product",
        header: 'Product',
        cell: ({ row }) => <div>{row.getValue("product")}</div>
    },
    {
        accessorKey: "country",
        header: 'Country',
        cell: ({ row }) => <div><Image src={row.getValue("country")} width={28} height={22} alt="" /></div>
    },
    {
        accessorKey: "total",
        header: 'Total',
        cell: ({ row }) => <div>{row.getValue("total")}</div>
    },
    {
        accessorKey: "status",
        header: 'Status',
        cell: ({ row }) => <div><Badge className="w-24 justify-center" variant={row.getValue("status") === 'Completed' ? 'lightSuccess' : row.getValue("status") === 'Pending' ? 'lightWarning' : 'lightDanger'}>{row.getValue("status")}</Badge></div>
    },
    {
        id: "actions",
        enableHiding: false,
        cell: ({ row }) => {
            const payment = row.original
            // return (
            //     // <DropdownMenuCard />
            // )
        },
    },
]



export default function DataTable({ className }: dataTableProps) {
    const [sorting, setSorting] = useState<SortingState>([])
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
    const [rowSelection, setRowSelection] = useState({})
    const table = useReactTable({
        data,
        columns,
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
    })

    return (
        <ContentLayout title="Tables">
            <Card className="mb-6">
                <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                    <CardTitle>Transactions History</CardTitle>
                    <Input
                        placeholder="Filter emails..."
                        value={(table.getColumn("email")?.getFilterValue() as string) ?? ""}
                        onChange={(event) =>
                            table.getColumn("email")?.setFilterValue(event.target.value)
                        }
                        className="max-w-xs"
                        variant={'outline'}
                    />
                </CardHeader>
                <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                    <div className="w-full">
                        <div className="mb-4">
                            <Table>
                                <THead>
                                    {table.getHeaderGroups().map((headerGroup) => (
                                        <TR key={headerGroup.id}>
                                            {headerGroup.headers.map((header) => {
                                                return (
                                                    <TH key={header.id} className={className}>
                                                        {header.isPlaceholder
                                                            ? null
                                                            : flexRender(
                                                                header.column.columnDef.header,
                                                                header.getContext()
                                                            )}
                                                    </TH>
                                                )
                                            })}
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
                                                {row.getVisibleCells().map((cell) => {
                                                    return (
                                                        <TD key={cell.id} className={cell.id.includes('_actions') ? "text-end" : "text-start"}>
                                                            {flexRender(
                                                                cell.column.columnDef.cell,
                                                                cell.getContext()
                                                            )}
                                                        </TD>
                                                    );
                                                })}
                                            </TR>
                                        ))
                                    ) : (
                                        <TR>
                                            <TD
                                                colSpan={columns.length}
                                                className="h-24 text-center"
                                            >
                                                No results.
                                            </TD>
                                        </TR>
                                    )}
                                </TBody>
                            </Table>
                        </div>
                        {/* <PaginationCard /> */}
                    </div>
                </CardContent>
            </Card>
            <OrdersTable />
        </ContentLayout >
    )
}