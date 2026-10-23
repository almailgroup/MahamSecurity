"use client";

import { Button } from "@/components/ui/button";
import { Edit, EyeIcon, Plus } from "lucide-react";
import { useState } from "react";
import { useQuery } from "react-query";
import {
  getPenaltyOptionsApi,
  updatePenaltyOptionStatusApi,
} from "@/actions/penaltyOptionAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import PenaltyOptionModal from "@/modals/PenaltyOptionModal";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { getLocalizedText } from "@/utils/multiLangUtils";

interface Props {
  t: (key: string) => string;
  lng: string;
}

const isOtherPenaltyOption = (title: any): boolean => {
  const en = typeof title === "object" && title ? String(title.en || "") : String(title || "");
  return /^others?$/i.test(en.trim());
};

const PenaltyOptionList = ({ t, lng }: Props) => {
  const [searchText, setSearchText] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editData, setEditData] = useState<any | null>(null);
  const [viewMode, setViewMode] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [statusFilter, setStatusFilter] = useState("");
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();

  const canAdd =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("penalty_option_add"));
  const canUpdate =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
      permissions.includes("penalty_option_update"));

  const openView = (row: any) => {
    setEditData({
      optionId: String(row._id),
      title: row.title,
      amount: row.amount,
    });
    setViewMode(true);
    setModalOpen(true);
  };

  const openEdit = (row: any) => {
    setEditData({
      optionId: String(row._id),
      title: row.title,
      amount: row.amount,
    });
    setViewMode(false);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditData(null);
    setViewMode(false);
  };

  const { data: listData, isLoading: isListLoading, refetch } = useQuery(
    ["penaltyOptionList", searchText, currentPage, limit, statusFilter],
    async () => {
      const response = await getPenaltyOptionsApi({
        search: searchText,
        page: currentPage,
        limit,
        isActive: statusFilter === "all" || !statusFilter ? undefined : statusFilter,
      });
      if (response?.status === 2) handleApiError(response);
      return response;
    },
    { keepPreviousData: true, refetchOnWindowFocus: false }
  );

  const handleChangeStatus = async (row: any) => {
    const nextLabel = row.isActive === 1 ? t("common.inactive") : t("common.active");
    const confirmed = await Swal.fire({
      title: t("penalty_option.statusConfirmTitle"),
      text: `${t("penalty_option.statusConfirmText")} ${nextLabel} ${getLocalizedText(row.title, lng)}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: t("common.yes"),
      cancelButtonText: t("common.cancel"),
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        const response = await updatePenaltyOptionStatusApi(row._id);
        if (response?.status === 2) {
          Swal.fire(t("common.error"), response?.error?.error || t("common.failedToUpdate"), "error");
          return false;
        }
        Swal.fire(t("common.success"), response?.message || t("penalty_option.success_status"), "success");
        return true;
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });
    if (confirmed.isConfirmed) refetch();
  };

  const columns: ColumnDef<any>[] = [
    {
      accessorKey: "id",
      header: t("penalty_option.id"),
      cell: ({ row }) => formatTableRowIndex(row.index, limit, currentPage, lng),
    },
    {
      accessorKey: "title",
      header: t("penalty_option.name"),
      cell: ({ row }) => getLocalizedText(row.original.title, lng),
    },
    {
      accessorKey: "amount",
      header: t("penalty_option.amount"),
      cell: ({ row }) =>
        row.original.amount != null ? Number(row.original.amount).toFixed(2) : "-",
    },
    {
      accessorKey: "isActive",
      header: t("penalty_option.status"),
      cell: ({ row }) => {
        const data = row.original;
        return canUpdate ? (
          <button type="button" onClick={() => handleChangeStatus(data)} className="btn btn-link">
            <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
              {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
            </Badge>
          </button>
        ) : (
          <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
            {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
          </Badge>
        );
      },
    },
  ];

  columns.push({
    id: "actions",
    header: t("company_module.actions"),
    cell: ({ row }) => {
      const isOther = isOtherPenaltyOption(row.original.title);
      return (
        <TooltipProvider>
          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon-sm"
                  variant="lightPrimary"
                  onClick={() => openView(row.original)}
                >
                  <EyeIcon size={20} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t("common.view")}</p>
              </TooltipContent>
            </Tooltip>
            {canUpdate && !isOther && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon-sm"
                    variant="lightPrimary"
                    onClick={() => openEdit(row.original)}
                  >
                    <Edit size={20} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{t("penalty_option.edit")}</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </TooltipProvider>
      );
    },
  });

  return (
    <>
      <DataTable
        columns={columns}
        data={listData?.data || []}
        searchKey="title"
        searchPlaceholder={t("common.search")}
        onSearch={(value) => {
          setSearchText(value);
          setCurrentPage(1);
        }}
        totalCount={listData?.meta?.total || 0}
        currentPage={currentPage}
        limit={limit}
        totalPages={Math.ceil((listData?.meta?.total || 0) / limit)}
        onPageChange={setCurrentPage}
        handleLimitChange={(value) => {
          setLimit(value);
          setCurrentPage(1);
        }}
        showCheckbox={false}
        showPagination={true}
        isLoading={isListLoading}
        loadingComponent={<Loading />}
        headerFilters={
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value.trim());
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="input-class text-muted w-[150px]">
              <SelectValue placeholder={t("common.select_status")} />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">{t("common.all")}</SelectItem>
                <SelectItem value="1">{t("common.actived")}</SelectItem>
                <SelectItem value="2">{t("common.inactived")}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        }
        headerActions={
          canAdd && (
            <Button
              type="button"
              onClick={() => {
                setEditData(null);
                setViewMode(false);
                setModalOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t("penalty_option.add_option")}
            </Button>
          )
        }
      />

      <PenaltyOptionModal
        open={modalOpen}
        close={closeModal}
        editData={editData}
        t={t}
        viewMode={viewMode}
      />
    </>
  );
};

export default PenaltyOptionList;
