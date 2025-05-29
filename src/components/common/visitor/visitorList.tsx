"use client"

import { Button } from "@/components/ui/button"
import { Edit, Plus, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
import { useMutation, useQuery } from "react-query"
import Loading from "../loader"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TooltipProvider } from "@/components/ui/tooltip"
import Swal from "sweetalert2"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge"
import { useRouter } from "next/navigation"
import { handleApiError } from "@/lib/validation"
import moment from "moment"
import { sitesList } from "@/actions/siteAction"
import { getGuardList } from "@/actions/authAction"
import DatePickerRange from "@/components/ui/DatePicker"
import { deleteVisitor, listvisitor, visitor, visitorPayload } from "@/actions/visitorAction"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Eye } from "lucide-react"
import VisitorModel from "@/modals/visitorModel"

const VisitorList = ({ t }: { t: (key: string) => string }) => {
  const [searchText, setSearchText] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [total, setTotal] = useState(0)
  const [siteId, setSiteId] = useState<string>("")
  const [guardId, setGuardId] = useState<string>("")
  const [startDate, setStartDate] = useState<Date | null>(null)
  const [endDate, setEndDate] = useState<Date | null>(null)
  const router = useRouter()
  const [openModal, setOpenModal] = useState(false)




  // Load sites for filter dropdown
  const { data: siteData } = useQuery(
    ["sites"],
    async () => {
      const response = await sitesList({})
      if (response?.status == 2) handleApiError(response)
      return response?.data
    },
    { enabled: true, refetchOnWindowFocus: false }
  )

  // Load guards for filter dropdown
  const { data: guardData } = useQuery(
    ["guards"],
    async () => {
      const response = await getGuardList({})
      return response?.data
    },
    { enabled: true, refetchOnWindowFocus: false }
  )

  // Fetch visitor logs with filters
  const queryKey = useMemo(
    () => ["visitor-list", currentPage, limit, searchText, siteId, guardId, startDate, endDate],
    [currentPage, limit, searchText, siteId, guardId, startDate, endDate]
  )

  const { data: listData, isFetching, refetch } = useQuery(
    queryKey,
    async () => {
      const params: visitorPayload = {
        page: currentPage,
        limit: limit,
        search: searchText,
        siteId: siteId || undefined,
        guardId: guardId || undefined,
        fromDate: startDate ? moment(startDate).format("YYYY-MM-DD") : undefined,
        toDate: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
      }
      const response = await listvisitor(params)
      if (response?.status == 2) handleApiError(response)
      setTotal(response.meta?.total || 0)
      return response.data || []
    },
    { enabled: true, refetchOnWindowFocus: false }
  )

  const handleSearch = (value: string) => {
    setSearchText(value)
    setCurrentPage(1)
  }

  const handlePageChange = (page: number) => setCurrentPage(page)
  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit)
    setCurrentPage(1)
  }

  const handleEditData = (data: visitor) => {
    setOpenModal(true)
  }

  // Handle modal close
  const handleModalClose = () => {
    setOpenModal(false)
  }


  // Delete visitor log mutation
  const { mutateAsync: deleteVisitorApi } = useMutation(
    async (data: visitor) => {
      const res = await deleteVisitor(data?._id);
      return res;
    },
    {
      onSuccess: (data: { status: number; error?: string }) => {
        if (data.status === 2) {
          handleApiError(data.error);
        } else {
          refetch();
        }
      },
      onError: (error: any) => {
        console.error('Delete role error:', error);
      }
    }
  )

  const handleDelete = async (data: visitor) => {
    await Swal.fire({
      title: "Are you sure?",
      text: "You want to delete this visitor log?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes",
      cancelButtonText: "Cancel",
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          await deleteVisitorApi(data);
          Swal.fire("Success", `This visitor log has been deleted successfully`, "success")
          return true
        } catch (error: any) {
          Swal.fire("Error", error.message || "Failed to delete visitor log", "error")
          return false
        }
      },
      allowOutsideClick: () => !Swal.isLoading(),
    })
  }

  const handleView = (data: any) => {
    console.log(data);

    router.push(`visitor/details?id=${data?._id}`);
  }



  // Define table columns for visitor log
  const columns: ColumnDef<any>[] = [
    {
      accessorKey: "id",
      header: t("general_module.id"),
      cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
    },
    {
      accessorKey: "guard.name",
      header: t("guard_module.guard_name") || "Guard",
      cell: ({ row }) => row.original.guard?.name || "-",
    },
    {
      accessorKey: "site.name",
      header: t("site.site_name") || "Site",
      cell: ({ row }) => row.original.site?.name || "-",
    },
    {
      accessorKey: "name",
      header: t("visitor.visitor_name") || "Name",
    },
    // {
    //   accessorKey: "mobile",
    //   header: t("visitor.visitor_mobile") || "Mobile",
    // },
    // {
    //   accessorKey: "vehicleNo",
    //   header: t("visitor.vehicle_no") || "Vehicle No",
    //   cell: ({ getValue }) => getValue() || "-",
    // },
    {
      accessorKey: "purpose",
      header: t("visitor.purpose") || "Purpose",
      cell: ({ getValue }) => {
        const purposeMap: Record<number, string> = {
          1: "Visitor",
          2: "Meeting",
          3: "Delivery",
          4: "Interview",
          5: "Maintenance",
          6: "Other",
        }
        return purposeMap[getValue() as number] || "-"
      },
    },
    {
      accessorKey: "checkIn",
      header: t("visitor.check_in") || "Check In",
      cell: ({ getValue }) => {
        const value = getValue() as string | number | Date | undefined
        return value ? moment(value).format("DD-MM-YYYY HH:mm") : "-"
      },
    },
    {
      accessorKey: "checkOut",
      header: t("visitor.check_out") || "Check Out",
      cell: ({ getValue }) => {
        const value = getValue() as string | number | Date | undefined
        return value ? moment(value).format("DD-MM-YYYY HH:mm") : "-"
      },
    },
    // {
    //   accessorKey: "notes",
    //   header: t("visitor.notes") || "Notes",
    //   cell: ({ getValue }) => getValue() || "-",
    // },
    {
      id: "actions",
      header: t("general_module.action") || "Actions",
      cell: ({ row }) => (
        <TooltipProvider>
          <div className="flex items-center gap-2">
            {/* View button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  

                // onClick={() => {
                //   // Handle view logic here — e.g., route to detail page
                //   router.push(`/visitor/${row.original._id}`)
                // }}
                >
                  <Eye size={20} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t("general_module.view") || "View"}</p>
              </TooltipContent>
            </Tooltip>

            {/* Delete button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon-sm"
                  variant="lightDanger"
                  onClick={() => handleDelete(row.original)}
                >
                  <Trash2 size={20} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t("general_module.delete") || "Delete"}</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </TooltipProvider>
      ),
    }
  ]

  return (
    <>
      <DataTable
        columns={columns}
        data={listData || []}
        searchKey="name mobile vehicleNo notes"
        searchPlaceholder={t("general_module.search") || "Search visitors"}
        onSearch={handleSearch}
        totalCount={total}
        currentPage={currentPage}
        limit={limit}
        totalPages={Math.ceil(total / limit)}
        onPageChange={handlePageChange}
        handleLimitChange={handleLimitChange}
        showCheckbox={false}
        showPagination={true}
        isLoading={isFetching}
        loadingComponent={<Loading />}
        headerFilters={
          <>
            <Select
              value={siteId}
              onValueChange={(value: string) => {
                setSiteId(value === "all" ? "" : value)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="input-class text-muted w-[160px]">
                <SelectValue placeholder={t("shifting.select_site") || "Select Site"} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">All</SelectItem>
                  {siteData?.map((site: any) => (
                    <SelectItem key={site._id} value={site._id} className="text-sm">
                      {site.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={guardId}
              onValueChange={(value: string) => {
                setGuardId(value === "all" ? "" : value)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="input-class text-muted w-[160px]">
                <SelectValue placeholder={t("scheduling.select_guard") || "Select Guard"} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">All</SelectItem>
                  {guardData?.map((guard: any) => (
                    <SelectItem key={guard._id} value={guard._id} className="text-sm">
                      {guard.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <DatePickerRange
              noMaxDate={true}
              startDate={startDate}
              endDate={endDate}
              setStartDate={setStartDate}
              setEndDate={setEndDate}
            />
          </>
        }
        // headerActions={
        //   <Button type="button" disabled>
        //     {/* Add visitor creation button if you implement */}
        //     <Plus className="mr-2 h-4 w-4" />
        //     {t("visitor.add_visitor") || "Add Visitor"}
        //   </Button>
        // }
        headerActions={
          <Button type="button" onClick={() => setOpenModal(true)}>
            <Plus className="mr-2 h-4 w-4" />
            {t("visitor.visitor_details") || "Visitor details"}
          </Button>
        }
      />
      {openModal && (
        <VisitorModel
          close={handleModalClose}
          t={t}
        />
      )}
    </>
  )
}


export default VisitorList
