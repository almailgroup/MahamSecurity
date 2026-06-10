"use client";

import { useMemo, useState, FC } from "react";
import { useQuery } from "react-query";
import { EyeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import Loading from "../loader";
import { handleApiError } from "@/lib/validation";
import { getProfileUpdateRequestsApi, ProfileUpdateRequestPayload } from "@/actions/profileUpdateRequestAction";
import ProfileUpdateRequestModal from "@/modals/ProfileUpdateRequestModal";
import moment from "moment";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

interface Props {
  t: (key: string) => string;
  lng: string;
}

const ProfileUpdateRequestList: FC<Props> = ({ t, lng }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [openModal, setOpenModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<ProfileUpdateRequestPayload | null>(null);

  const useStore = useAuthStore();
  const { adminData } = useStore();

  // Load profile requests
  const { data: listData, isFetching } = useQuery(
    useMemo(
      () => ["profile-update-requests", currentPage, limit, filterStatus],
      [currentPage, limit, filterStatus]
    ),
    async () => {
      const response = await getProfileUpdateRequestsApi({
        page: currentPage,
        limit: limit,
        status: filterStatus || undefined,
      });

      if (response?.status === 2) {
        handleApiError(response);
        return { data: [], meta: { total: 0 } };
      }

      return response;
    },
    {
      refetchOnWindowFocus: false,
      onSuccess: (data) => {
        if (data?.meta?.total !== undefined) {
          setTotal(data.meta.total);
        }
      },
    }
  );

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setCurrentPage(1);
  };

  const handleView = (request: ProfileUpdateRequestPayload) => {
    setSelectedRequest(request);
    setOpenModal(true);
  };

  // Define columns
  const columns = useMemo<ColumnDef<ProfileUpdateRequestPayload>[]>(() => {
    const cols: ColumnDef<ProfileUpdateRequestPayload>[] = [
      {
        accessorKey: "guardId.name",
        header: t("profile_request.name"),
        cell: ({ row }) => (
          <span className="font-semibold text-foreground">
            {row.original.guardId?.name || t("general_module.na")}
          </span>
        ),
      },
      {
        accessorKey: "siteId.name",
        header: t("general_module.site"),
        cell: ({ row }) => row.original.siteId?.name || t("general_module.na"),
      },
      {
        accessorKey: "createdAt",
        header: t("general_module.joining_date"), // or a custom date label
        cell: ({ row }) => moment(row.original.createdAt).format("DD/MM/YYYY hh:mm A"),
      },
      {
        accessorKey: "siteStatus",
        header: t("profile_request.site_status"),
        cell: ({ row }) => {
          const status = row.original.siteStatus;
          return (
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
              status === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400" :
              status === 1 ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400" :
              status === 2 ? "bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-400" :
              "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400"
            }`}>
              {status === 0 ? t("profile_request.pending") :
               status === 1 ? t("profile_request.approved") :
               status === 2 ? t("profile_request.rejected") :
               t("profile_request.auto_transferred")}
            </span>
          );
        },
      },
      {
        accessorKey: "companyStatus",
        header: t("profile_request.company_status"),
        cell: ({ row }) => {
          const status = row.original.companyStatus;
          return (
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
              status === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400" :
              status === 1 ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400" :
              "bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-400"
            }`}>
              {status === 0 ? t("profile_request.pending") :
               status === 1 ? t("profile_request.approved") :
               t("profile_request.rejected")}
            </span>
          );
        },
      },
      {
        accessorKey: "status",
        header: t("general_module.status"),
        cell: ({ row }) => {
          const status = row.original.status;
          return (
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              status === 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400" :
              status === 1 ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400" :
              "bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-400"
            }`}>
              {status === 0 ? t("profile_request.pending") :
               status === 1 ? t("profile_request.approved") :
               t("profile_request.rejected")}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: t("company_module.actions"),
        cell: ({ row }) => (
          <TooltipProvider>
            <div className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon-sm"
                    variant="lightPrimary"
                    onClick={() => handleView(row.original)}
                  >
                    <EyeIcon size={20} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{t("profile_request.request_details")}</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </TooltipProvider>
        ),
      },
    ];
    return cols;
  }, [t]);

  const tableData = listData?.data || [];

  return (
    <>
      <DataTable
        columns={columns}
        data={tableData}
        searchKey="guardId.name siteId.name"
        searchPlaceholder={t("general_module.search")}
        onSearch={() => {}} // Search handled via client side searchKey filtering inside DataTable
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
          <div className="flex flex-wrap gap-2">
            <Select
              value={filterStatus}
              onValueChange={(val) => {
                setFilterStatus(val.trim());
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="input-class text-muted w-[180px]">
                <SelectValue placeholder={t("profile_request.select_status")} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value=" ">{t("common.all") || "All"}</SelectItem>
                  <SelectItem value="0">{t("profile_request.pending")}</SelectItem>
                  <SelectItem value="1">{t("profile_request.approved")}</SelectItem>
                  <SelectItem value="2">{t("profile_request.rejected")}</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        }
      />

      {openModal && selectedRequest && (
        <ProfileUpdateRequestModal
          open={openModal}
          close={() => {
            setOpenModal(false);
            setSelectedRequest(null);
          }}
          editData={selectedRequest}
          t={t}
        />
      )}
    </>
  );
};

export default ProfileUpdateRequestList;
