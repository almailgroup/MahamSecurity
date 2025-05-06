"use client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import { Input } from "@/components/ui/input"
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import {
  ColumnDef,
  ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
  VisibilityState
} from "@tanstack/react-table"
import { ArrowUpDown, ChevronDown, MoreHorizontal } from "lucide-react"
import { useState } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import PaginationCard from "../PaginationCard"
import DropdownMenuCard from "../DropdownMenuCard"
import { Badge } from "@/components/ui/badge"



type tableProps = {
  className?: string,
  paymentHistory?: any
}
// const data: Payment[] = [
//   {
//     id: "m5gr84i9",
//     amount: 316,
//     status: "pending",
//     name: "jhosn don",
//     email: "jhosn48@yahoo.com",
//   },
//   {
//     id: "3u1reuv4",
//     amount: 242,
//     status: "success",
//     name: "Ilsiond Saprot",
//     email: "Abe45@gmail.com",
//   },
//   {
//     id: "derv1ws0",
//     amount: 837,
//     status: "processing",
//     name: "Monserrat shanro",
//     email: "Monserrat44@gmail.com",
//   },
//   {
//     id: "5kma53ae",
//     amount: 874,
//     status: "success",
//     name: "Silas d",
//     email: "Silas22@gmail.com",
//   },
//   {
//     id: "bhqecj4p",
//     amount: 495,
//     status: "failed",
//     name: "carmella joh",
//     email: "carmella@hotmail.com",
//   },
//   {
//     id: "m5grsd45",
//     amount: 789,
//     status: "success",
//     name: "kensew don",
//     email: "ken99@yahoo.com",
//   },
// ]

export type Payment = {
  id: string
  amount: number
  status: "pending" | "processing" | "success" | "failed"
  userName: string,
  userEmail: string,
}

export const columns: ColumnDef<Payment>[] = [
  // {
  //   id: "select",
  //   header: ({ table }) => (
  //     <Checkbox
  //       checked={
  //         table.getIsAllPageRowsSelected() ||
  //         (table.getIsSomePageRowsSelected() && "indeterminate")
  //       }
  //       onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
  //       aria-label="Select all"
  //     />
  //   ),
  //   cell: ({ row }) => (
  //     <Checkbox
  //       checked={row.getIsSelected()}
  //       onCheckedChange={(value) => row.toggleSelected(!!value)}
  //       aria-label="Select row"
  //     />
  //   ),
  //   enableSorting: false,
  //   enableHiding: false,
  // },

  {
    accessorKey: "userName",
    header: () => <div className="ml-6">Name</div>,

    // header: ({ column }) => {
    //   return (
    //     <Button
    //       variant="link"
    //       className="p-0"
    //       onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
    //     >
    //       Name
    //       {/* <ArrowUpDown className="ml-2 h-4 w-4" /> */}
    //     </Button>
    //   )
    // },
    cell: ({ row }) => <div className="capitalize">{row.getValue("userName") ?? "-"}</div>,
  },
  {
    accessorKey: "userEmail",
    header: () => <div className="">Email</div>,
    // header: ({ column }) => {
    //   return (
    //     <Button
    //       variant="link"
    //       className="p-0"
    //       onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
    //     >
    //       Email
    //       {/* <ArrowUpDown className="ml-2 h-4 w-4" /> */}
    //     </Button>
    //   )
    // },
    cell: ({ row }) => <div className="lowercase">{row.getValue("userEmail") ?? "-"}</div>,
  },
  {
    accessorKey: "amount",
    header: () => <div className="">Amount</div>,
    cell: ({ row }) => {
      const amount = parseFloat(row.getValue("amount"))

      // Format the amount as a dollar amount
      const formatted = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(amount)

      return <div className="font-medium">{formatted ?? "-"}</div>
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge className="min-w-[100px] justify-center capitalize" variant={"lightSuccess"}>Completed</Badge>
      // row.getValue("status") === "success" ?
      //   : row.getValue("status") === "pending" ?
      //     <Badge className="min-w-[100px] justify-center capitalize" variant={"lightDanger"}>{row.getValue("status")}</Badge>
      //     : row.getValue("status") === "processing" ?
      //       <Badge className="min-w-[100px] justify-center capitalize" variant={"lightWarning"}>{row.getValue("status")}</Badge>
      //       : row.getValue("status") === "failed" ?
      //         <Badge className="min-w-[100px] justify-center capitalize" variant={"lightDanger"}>{row.getValue("status")}</Badge>
      //         : <></>
    ),
  },
  {
    id: "actions",
    enableHiding: false,
    cell: ({ row }) => {
      const payment = row.original
      return (
        <></>
        // <DropdownMenuCard />
      )
    },
  },
]

const OrdersTable = ({ className, paymentHistory }: tableProps) => {
  const data: Payment[] = paymentHistory ?? [];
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
    <Card className={cn(className)}>
      <CardHeader className="flex-row justify-between items-center flex-wrap gap-4">
        <CardTitle>Payment History</CardTitle>
        {/* <Input
          placeholder="Filter emails..."
          value={(table.getColumn("userEmail")?.getFilterValue() as string) ?? ""}
          onChange={(event) =>
            table.getColumn("userEmail")?.setFilterValue(event.target.value)
          }
          className="max-w-xs"
          variant={'outline'}
        /> */}
      </CardHeader>
      <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
        <div className="w-full">
          <div className="mb-4">
            <Table>
              <THead>
                {table?.getHeaderGroups()?.map((headerGroup) => (
                  <TR key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      return (
                        <TH key={header.id} className={header.id.includes('status') ? "text-center" : "text-start"}>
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
                {table?.getRowModel()?.rows?.length ? (
                  table?.getRowModel()?.rows?.map((row) => (
                    <TR
                      key={row.id}
                      data-state={row.getIsSelected() && "selected"}
                    >
                      {row?.getVisibleCells()?.map((cell) => {
                        return (
                          <TD key={cell.id} className={cell.id.includes('_actions') ? "text-end" : cell.id.includes('_status') ? "text-center" : "text-start"}>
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

          <div className="flex justify-end mt-8">
            <a
              href="/secureAdmin/finance/doctor/transaction-list" 
              className="text-md text-primary hover:underline font-bold"
            >
              View All
            </a>
          </div>

          {/* <PaginationCard /> */}
          {/* <div className="flex items-center justify-end space-x-2 py-4">
            <div className="flex-1 text-sm text-muted-foreground">
              {table.getFilteredSelectedRowModel().rows.length} of{" "}
              {table.getFilteredRowModel().rows.length} row(s) selected.
            </div>
            <div className="space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                Next
              </Button>
            </div>
          </div> */}
        </div>
      </CardContent>
    </Card>

  )
}

export default OrdersTable