"use client";

import { Button } from "@/components/ui/button";
import { Edit, Plus } from "lucide-react";
import { useState } from "react";
import { useQuery } from "react-query";
import {
  getIncidentTypesApi,
  updateIncidentTypeStatusApi,
} from "@/actions/incidentTypeAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import IncidentTypeModal from "@/modals/IncidentTypeModal";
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

const IncidentTypeList = ({ t, lng }: Props) => {
  const [searchText, setSearchText] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editData, setEditData] = useState<any | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [statusFilter, setStatusFilter] = useState("");
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();

  const canAdd =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      permissions.includes("admin_incident_type_add"));
  const canUpdate =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      permissions.includes("admin_incident_type_update"));

  const { data: listData, isLoading: isListLoading, refetch } = useQuery(
    ["incidentTypeList", searchText, currentPage, limit, statusFilter],
    async () => {
      const response = await getIncidentTypesApi({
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
      title: t("incident_type.statusConfirmTitle"),
      text: `${t("incident_type.statusConfirmText")} ${nextLabel} ${getLocalizedText(row.title, lng)}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: t("common.yes"),
      cancelButtonText: t("common.cancel"),
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        const response = await updateIncidentTypeStatusApi(row._id);
        if (response?.status === 2) {
          Swal.fire(t("common.error"), response?.error?.error || t("common.failedToUpdate"), "error");
          return false;
        }
        Swal.fire(t("common.success"), response?.message || t("incident_type.success_status"), "success");
        return true;
      },
      allowOutsideClick: () => !Swal.isLoading(),
    });
    if (confirmed.isConfirmed) refetch();
  };

  const columns: ColumnDef<any>[] = [
    {
      accessorKey: "id",
      header: t("incident_type.id"),
      cell: ({ row }) => formatTableRowIndex(row.index, limit, currentPage, lng),
    },
    {
      accessorKey: "title",
      header: t("incident_type.name"),
      cell: ({ row }) => getLocalizedText(row.original.title, lng),
    },
    {
      accessorKey: "isActive",
      header: t("incident_type.status"),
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

  if (canUpdate) {
    columns.push({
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
                  onClick={() => {
                    setEditData({
                      typeId: String(row.original._id),
                      title: row.original.title,
                    });
                    setModalOpen(true);
                  }}
                >
                  <Edit size={20} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t("incident_type.edit")}</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </TooltipProvider>
      ),
    });
  }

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
                setModalOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t("incident_type.add_type")}
            </Button>
          )
        }
      />

      <IncidentTypeModal
        open={modalOpen}
        close={() => {
          setModalOpen(false);
          setEditData(null);
        }}
        editData={editData}
        t={t}
      />
    </>
  );
};

export default IncidentTypeList;
