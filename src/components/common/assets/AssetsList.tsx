"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, History, Plus, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DataTable } from "../tables/DataTable";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import permissionProvider from "@/context/PermissionProvider";
import { AssetCondition, AssetStatus, UserType } from "@/actions/clientCommon";
import { getAssetCategoriesApi, getAssetsApi, updateAssetStatusApi } from "@/actions/assetAction";
import Swal from "sweetalert2";
import { fireSwal } from "@/lib/swal";
import { sitesList } from "@/actions/siteAction";
import { handleApiError } from "@/lib/validation";
import AssetFormModal from "@/modals/AssetFormModal";
import AssignAssetsModal from "@/modals/AssignAssetsModal";
import ReassignGuardModal from "@/modals/ReassignGuardModal";
import ReturnAssetModal from "@/modals/ReturnAssetModal";
import AssetHistoryModal from "@/modals/AssetHistoryModal";
import AssetActionButtons from "./AssetActionButtons";
import { categoryLabel, conditionLabel, statusBadgeVariant, statusLabel } from "./assetPresentation";

interface Props {
  t: (key: string, options?: any) => string;
  lng: string;
}

const AssetsList = ({ t, lng }: Props) => {
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const userType = Number(adminData?.userType);
  /** Site Management: view list/detail of assets assigned to site or employees only. */
  const isSiteViewer = userType === UserType.SITE_MANAGEMENT;
  /** Site Supervisor: assign WITH_SITE assets to employees (API / future portal). */
  const isSiteActor = userType === UserType.SITE_SUPERVISOR;
  const { permissions } = permissionProvider();
  const { navigateTo } = useAppNavigation();
  const queryClient = useQueryClient();

  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [conditionFilter, setConditionFilter] = useState("ALL");
  const [siteId, setSiteId] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editData, setEditData] = useState<any | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignAsset, setAssignAsset] = useState<any | null>(null);
  const [reassignOpen, setReassignOpen] = useState(false);
  const [reassignAsset, setReassignAsset] = useState<any | null>(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnAsset, setReturnAsset] = useState<any | null>(null);
  const [historyAsset, setHistoryAsset] = useState<any | null>(null);

  const canFilterBySite =
    !isSiteViewer &&
    !isSiteActor &&
    (userType !== UserType.COMPANY_ROLE || permissions.includes("site_list"));
  const canAdd =
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_add"));
  const canUpdate =
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_update"));
  const canDelete =
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_delete"));
  // Site management: list + detail only. Site supervisor / company can assign.
  const canAssign =
    isSiteActor ||
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_assign"));
  const canToggleStatus =
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_update"));
  const canReassign =
    isSiteActor ||
    userType === UserType.COMPANY ||
    (userType === UserType.COMPANY_ROLE && permissions.includes("asset_assign"));
  const canView = userType !== UserType.COMPANY_ROLE || permissions.includes("asset_view");

  const { data: listData, isLoading: isListLoading } = useQuery(
    ["assetsList", currentPage, limit, searchText, statusFilter, categoryFilter, conditionFilter, siteId],
    async () => {
      const response = await getAssetsApi({
        page: currentPage,
        limit,
        search: searchText || undefined,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        category: categoryFilter === "ALL" ? undefined : categoryFilter,
        condition: conditionFilter === "ALL" ? undefined : conditionFilter,
        siteId: siteId || undefined,
      });
      if (response?.status === 2) handleApiError(response);
      return response;
    },
    { keepPreviousData: true, refetchOnWindowFocus: false }
  );

  const { data: sitesRes } = useQuery(
    ["asset-sites"],
    async () => sitesList({ page: 1, limit: 200 }),
    { enabled: canFilterBySite, refetchOnWindowFocus: false }
  );

  const { data: categoriesRes } = useQuery(
    ["assetCategoriesActive"],
    async () => {
      const response = await getAssetCategoriesApi({ isActive: 1, limit: 200 });
      if (response?.status === 2) return { data: [] };
      return response;
    },
    { refetchOnWindowFocus: false }
  );
  const categories = (categoriesRes?.data || []) as { _id: string; title: string }[];

  const refresh = () => {
    queryClient.invalidateQueries(["assetsList"]);
  };

  const handleChangeStatus = (row: any) => {
    if (!canToggleStatus || row.status !== AssetStatus.AVAILABLE) return;
    const nextLabel = row.isActive === 1 ? t("common.inactive") : t("common.active");
    window.setTimeout(async () => {
      const result = await fireSwal({
        title: t("asset.status_confirm_title"),
        text: `${t("asset.status_confirm_text")} ${nextLabel}?`,
        icon: "warning",
        showCancelButton: true,
        focusConfirm: false,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: t("common.yes"),
        cancelButtonText: t("common.cancel"),
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        preConfirm: async () => {
          const response = await updateAssetStatusApi(row._id, row.isActive === 1 ? 2 : 1);
          if (response?.status === 2) {
            Swal.showValidationMessage(response?.error?.error || t("common.failedToUpdate"));
            return false;
          }
          return response;
        },
      });
      if (result.isConfirmed) refresh();
    }, 0);
  };

  const columns: ColumnDef<any>[] = useMemo(() => {
    const cols: ColumnDef<any>[] = [
      {
        accessorKey: "id",
        header: t("guard_module.id"),
        cell: ({ row }) => formatTableRowIndex(row.index, limit, currentPage, lng),
      },
      {
        accessorKey: "serialNumber",
        header: t("asset.serial_number"),
        cell: ({ row }) => <TableTruncatedCell value={row.original.serialNumber} />,
      },
      {
        accessorKey: "name",
        header: t("asset.name"),
        cell: ({ row }) => <TableTruncatedCell value={row.original.name} />,
      },
      {
        accessorKey: "category",
        header: t("asset.category"),
        cell: ({ row }) => categoryLabel(t, row.original.category, row.original.categoryName),
      },
      {
        accessorKey: "status",
        header: t("asset.status"),
        cell: ({ row }) => (
          <Badge variant={statusBadgeVariant(row.original.status)}>{statusLabel(t, row.original.status)}</Badge>
        ),
      },
      {
        accessorKey: "condition",
        header: t("asset.condition"),
        cell: ({ row }) => conditionLabel(t, row.original.condition),
      },
      {
        accessorKey: "currentHolder",
        header: t("asset.current_holder"),
        cell: ({ row }) => (
          <TableTruncatedCell
            value={
              row.original.currentGuardName ||
              row.original.currentSupervisorName ||
              row.original.currentSiteName ||
              t("asset.company_pool")
            }
          />
        ),
      },
      {
        accessorKey: "currentSiteName",
        header: t("asset.site"),
        cell: ({ row }) => <TableTruncatedCell value={row.original.currentSiteName || "-"} />,
      },
      {
        accessorKey: "isActive",
        header: t("common.status"),
        cell: ({ row }) => {
          const data = row.original;
          const badge = (
            <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
              {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
            </Badge>
          );
          return canToggleStatus && data.status === AssetStatus.AVAILABLE ? (
            <button type="button" onClick={() => handleChangeStatus(data)} className="btn btn-link">
              {badge}
            </button>
          ) : (
            badge
          );
        },
      },
      {
        id: "actions",
        header: t("general_module.action"),
        cell: ({ row }) => {
          const asset = row.original;
          return (
            <div className="flex flex-nowrap items-center justify-end gap-1 min-w-max">
              {canView && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button size="icon-sm" variant="lightSecondary" onClick={() => navigateTo(`assets/details?id=${asset._id}`)}>
                        <Eye className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t("asset.view_details")}</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button size="icon-sm" variant="lightPrimary" onClick={() => setHistoryAsset(asset)}>
                        <History className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t("asset.history")}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              <AssetActionButtons
                asset={asset}
                t={t}
                userType={userType}
                iconOnly
                showStatusToggle={false}
                canUpdate={canUpdate}
                canAssign={canAssign}
                canToggleStatus={canToggleStatus}
                canDelete={canDelete}
                canReassign={canReassign}
                onEdit={() => {
                  setEditData(asset);
                  setFormOpen(true);
                }}
                onAssign={() => {
                  setAssignAsset(asset);
                  setAssignOpen(true);
                }}
                onReassign={() => {
                  setReassignAsset(asset);
                  setReassignOpen(true);
                }}
                onReturn={() => {
                  setReturnAsset(asset);
                  setReturnOpen(true);
                }}
                onSuccess={refresh}
              />
            </div>
          );
        },
      },
    ];
    if (userType === UserType.SITE_MANAGEMENT) {
      return cols.filter((col) => (col as any).accessorKey !== "currentSiteName");
    }
    return cols;
  }, [t, lng, limit, currentPage, canView, canUpdate, canAssign, canReassign, canToggleStatus, canDelete, userType, navigateTo, handleChangeStatus]);

  return (
    <>
      <DataTable
        columns={columns}
        data={listData?.data || []}
        searchKey="name"
        searchPlaceholder={t("common.search")}
        onSearch={(val) => {
          setSearchText(val);
          setCurrentPage(1);
        }}
        totalCount={listData?.meta?.total ?? 0}
        currentPage={currentPage}
        limit={limit}
        totalPages={Math.ceil((listData?.meta?.total ?? 0) / limit)}
        onPageChange={setCurrentPage}
        handleLimitChange={(value) => {
          setLimit(value);
          setCurrentPage(1);
        }}
        showCheckbox={false}
        showPagination
        isLoading={isListLoading}
        headerActions={
          <div className="flex items-center gap-2">
            {canAssign && (
              <Button
                variant="outline"
                onClick={() => {
                  setAssignAsset(null);
                  setAssignOpen(true);
                }}
              >
                <UserPlus className="size-4 me-1" />
                {isSiteActor ? t("asset.assign_to_employee") : t("asset.assign_asset")}
              </Button>
            )}
            {canAdd && (
              <Button
                onClick={() => {
                  setEditData(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="size-4 me-1" />
                {t("asset.add_asset")}
              </Button>
            )}
          </div>
        }
        headerFilters={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setCurrentPage(1); }}>
              <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                <SelectValue placeholder={t("asset.all_statuses")} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">{t("asset.all_statuses")}</SelectItem>
                  {!isSiteViewer && !isSiteActor && (
                    <SelectItem value={String(AssetStatus.AVAILABLE)}>
                      {t("asset.status_available")}
                    </SelectItem>
                  )}
                  <SelectItem value={String(AssetStatus.WITH_SITE)}>
                    {t("asset.status_with_site")}
                  </SelectItem>
                  <SelectItem value={String(AssetStatus.WITH_GUARD)}>
                    {t("asset.status_with_guard")}
                  </SelectItem>
                </SelectGroup>
              </SelectContent> 
            </Select>
            <Select value={categoryFilter} onValueChange={(value) => { setCategoryFilter(value); setCurrentPage(1); }}>
              <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                <SelectValue placeholder={t("asset.all_categories")} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">{t("asset.all_categories")}</SelectItem>
                  {categories.map((item) => (
                    <SelectItem key={item._id} value={item._id}>{item.title}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select value={conditionFilter} onValueChange={(value) => { setConditionFilter(value); setCurrentPage(1); }}>
              <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                <SelectValue placeholder={t("asset.all_conditions")} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">{t("asset.all_conditions")}</SelectItem>
                  <SelectItem value={String(AssetCondition.GOOD)}>{t("asset.condition_good")}</SelectItem>
                  <SelectItem value={String(AssetCondition.FAIR)}>{t("asset.condition_fair")}</SelectItem>
                  <SelectItem value={String(AssetCondition.DAMAGED)}>{t("asset.condition_damaged")}</SelectItem>
                  <SelectItem value={String(AssetCondition.LOST)}>{t("asset.condition_lost")}</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            {canFilterBySite && (
              <Select
                value={siteId || "ALL"}
                onValueChange={(value) => {
                  setSiteId(value === "ALL" ? "" : value);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                  <SelectValue placeholder={t("asset.site")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="ALL">{t("common.all")}</SelectItem>
                    {(sitesRes?.data || []).map((site: any) => (
                      <SelectItem key={site._id} value={site._id}>{site.name}</SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
          </div>
        }
      />

      <AssetFormModal
        open={formOpen}
        close={() => {
          setFormOpen(false);
          setEditData(null);
        }}
        t={t}
        editData={editData}
        onSuccess={refresh}
      />
      <AssignAssetsModal
        open={assignOpen}
        close={() => {
          setAssignOpen(false);
          setAssignAsset(null);
        }}
        t={t}
        defaultAsset={assignAsset}
        isSiteActor={isSiteActor}
        onSuccess={refresh}
      />
      <ReassignGuardModal
        open={reassignOpen}
        close={() => {
          setReassignOpen(false);
          setReassignAsset(null);
        }}
        t={t}
        asset={reassignAsset}
        onSuccess={refresh}
      />
      <ReturnAssetModal
        open={returnOpen}
        close={() => {
          setReturnOpen(false);
          setReturnAsset(null);
        }}
        t={t}
        asset={returnAsset}
        userType={userType}
        onSuccess={refresh}
      />
      {historyAsset && (
        <AssetHistoryModal
          open
          close={() => setHistoryAsset(null)}
          assetId={historyAsset._id}
          assetName={historyAsset.name || ""}
          t={t}
        />
      )}
    </>
  );
};

export default AssetsList;
