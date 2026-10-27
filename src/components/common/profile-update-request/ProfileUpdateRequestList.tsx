"use client";

import { useEffect, useMemo, useRef, useState, FC } from "react";
import { useQuery } from "react-query";
import { EyeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { DATA_TABLE_TRUNCATABLE_CLASS } from "@/components/common/tables/TableTruncatedCell";
import {
    EntityDetailLink,
    resolveCompanyIdForDetailLink,
    resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { TapFriendlyTooltip } from "@/components/common/TapFriendlyTooltip";
import Loading from "../loader";
import { handleApiError } from "@/lib/validation";
import { getProfileUpdateRequestsApi, ProfileUpdateRequestPayload } from "@/actions/profileUpdateRequestAction";
import { sitesList } from "@/actions/siteAction";
import ProfileUpdateRequestModal from "@/modals/ProfileUpdateRequestModal";
import moment from "moment";
import { useParams, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import DatePickerRange from "@/components/ui/DatePicker";
import {
    getProfileUpdateCompanyActionTooltip,
    getProfileUpdateSiteActionTooltip,
} from "@/helpers/profileUpdateRequestStatusHelper";

interface Props {
  t: (key: string, options?: Record<string, string>) => string;
  lng: string;
}

const ProfileUpdateRequestList: FC<Props> = ({ t, lng }) => {
  const tr = (key: string, fallback: string) => {
    const val = t(key);
    return val && val !== key ? val : fallback;
  };

  const searchParams = useSearchParams();
  const siteStatusFromUrl = searchParams?.get("siteStatus")?.trim();
  const companyStatusFromUrl = searchParams?.get("companyStatus")?.trim();
  const urlFiltersApplied = useRef(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [filterSiteStatus, setFilterSiteStatus] = useState<string>("");
  const [filterCompanyStatus, setFilterCompanyStatus] = useState<string>("");
  const [filterSiteId, setFilterSiteId] = useState<string>("");
  const [searchText, setSearchText] = useState<string>("");
  const [createdStartDate, setCreatedStartDate] = useState<Date | null>(null);
  const [createdEndDate, setCreatedEndDate] = useState<Date | null>(null);
  const [openModal, setOpenModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<ProfileUpdateRequestPayload | null>(null);

  const handleSetCreatedStartDate = (date: Date | null) => {
    setCreatedStartDate(date);
    setCurrentPage(1);
  };

  const handleSetCreatedEndDate = (date: Date | null) => {
    setCreatedEndDate(date);
    setCurrentPage(1);
  };

  const useStore = useAuthStore();
  const { adminData } = useStore();
  const userType = adminData?.userType;
  const companyId = adminData?.companyId;
  const params = useParams() as { webUser?: string };
  const webUser = params?.webUser || "";

  const showSiteFilter = userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

  useEffect(() => {
    if (urlFiltersApplied.current) return;
    if (!siteStatusFromUrl && !companyStatusFromUrl) return;
    urlFiltersApplied.current = true;
    if (siteStatusFromUrl) setFilterSiteStatus(siteStatusFromUrl);
    if (companyStatusFromUrl) setFilterCompanyStatus(companyStatusFromUrl);
  }, [siteStatusFromUrl, companyStatusFromUrl]);

  // Load Site Management options for filter
  const { data: siteManagementOptions = [], isLoading: isSiteManagementOptionsLoading } = useQuery(
    useMemo(
      () => ["siteManagementForProfileUpdateRequestFilter", companyId, userType],
      [companyId, userType]
    ),
    async () => {
      const response = await sitesList({ isActive: "1", isPermission: true, page: 1, limit: 500 });
      if (response?.status === 2) {
        handleApiError(response);
        return [];
      }
      return Array.isArray(response?.data)
        ? (response.data as { _id: string; name: string }[])
        : [];
    },
    {
      enabled: !!showSiteFilter,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    }
  );

  // Load profile requests
  const { data: listData, isLoading: isListLoading } = useQuery(
    useMemo(
      () => [
        "profile-update-requests",
        currentPage,
        limit,
        searchText,
        filterSiteStatus,
        filterCompanyStatus,
        filterSiteId,
        createdStartDate,
        createdEndDate,
      ],
      [
        currentPage,
        limit,
        searchText,
        filterSiteStatus,
        filterCompanyStatus,
        filterSiteId,
        createdStartDate,
        createdEndDate,
      ]
    ),
    async () => {
      const response = await getProfileUpdateRequestsApi({
        page: currentPage,
        limit: limit,
        search: searchText || undefined,
        siteStatus: filterSiteStatus || undefined,
        companyStatus: filterCompanyStatus || undefined,
        siteId: filterSiteId || undefined,
        startDate: createdStartDate ? moment(createdStartDate).format("YYYY-MM-DD") : undefined,
        endDate: createdEndDate ? moment(createdEndDate).format("YYYY-MM-DD") : undefined,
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

  const handleSearch = (value: string) => {
    setSearchText(value);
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
          <EntityDetailLink
            kind="guard"
            name={row.original.guardId?.name}
            entityId={resolveEntityId(row.original.guardId)}
            lng={lng}
            webUser={webUser}
            companyId={resolveCompanyIdForDetailLink(adminData, row.original.companyId)}
            fallback={t("general_module.na")}
            className="font-semibold text-foreground"
          />
        ),
      },
      ...(showSiteFilter ? [{
        accessorKey: "siteManagementId.name",
        header: tr("profile_request.site_management", tr("site.site_management", "Site Management")),
        cell: ({ row }: any) => {
          const siteRef = row.original.siteManagementId;
          return (
            <EntityDetailLink
              kind="site"
              name={siteRef?.name}
              entityId={resolveEntityId(siteRef)}
              lng={lng}
              webUser={webUser}
              companyId={resolveCompanyIdForDetailLink(adminData, row.original.companyId)}
              fallback={t("general_module.na")}
            />
          );
        },
      }] : []),
      {
        accessorKey: "siteStatus",
        header: tr("profile_request.site_status", tr("leave.filter_site_supervisor_status", "Site Supervisor Status")),
        cell: ({ row }) => {
          const status = row.original.siteStatus;
          const variant =
            status === 0 ? "lightWarning" :
              status === 1 ? "lightSuccess" :
                status === 2 ? "lightDanger" :
                  "lightPrimary";
          const badge = (
            <Badge variant={variant}>
              {status === 0 ? t("profile_request.pending") :
                status === 1 ? t("profile_request.approved") :
                  status === 2 ? t("profile_request.rejected") :
                    t("profile_request.escalated")}
            </Badge>
          );
          return (
            <TapFriendlyTooltip content={getProfileUpdateSiteActionTooltip(row.original, t)}>
              {badge}
            </TapFriendlyTooltip>
          );
        },
      },
      {
        accessorKey: "companyStatus",
        header: t("profile_request.company_status"),
        cell: ({ row }) => {
          const status = row.original.companyStatus;
          const variant =
            status === 0 ? "lightWarning" :
              status === 1 ? "lightSuccess" :
                "lightDanger";
          const badge = (
            <Badge variant={variant}>
              {status === 0 ? t("profile_request.pending") :
                status === 1 ? t("profile_request.approved") :
                  t("profile_request.rejected")}
            </Badge>
          );
          return (
            <TapFriendlyTooltip content={getProfileUpdateCompanyActionTooltip(row.original, t)}>
              {badge}
            </TapFriendlyTooltip>
          );
        },
      },
      {
        accessorKey: "createdAt",
        header: t("profile_request.requested_at") || "Requested At",
        cell: ({ row }) => (
          <span className="whitespace-nowrap">
            {row.original.createdAt ? moment(row.original.createdAt).format("DD/MM/YYYY") : t("general_module.na")}
          </span>
        ),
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
  }, [t, lng, webUser, adminData, showSiteFilter]);

  const tableData = listData?.data || [];

  const tableContent = (
    <DataTable
      tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
      columns={columns}
      data={tableData}
      searchKey="guardId.name"
      searchPlaceholder={t("general_module.search") || "Search..."}
      onSearch={handleSearch}
      totalCount={total}
      currentPage={currentPage}
      limit={limit}
      totalPages={Math.ceil(total / limit)}
      onPageChange={handlePageChange}
      handleLimitChange={handleLimitChange}
      showCheckbox={false}
      showPagination={true}
      isLoading={isListLoading}
      loadingComponent={<Loading />}
      inlineHeaderFilters
      headerDatePicker={
        <DatePickerRange
          className="!px-0 w-full"
          noMaxDate
          startDate={createdStartDate}
          endDate={createdEndDate}
          setStartDate={handleSetCreatedStartDate}
          setEndDate={handleSetCreatedEndDate}
        />
      }
      headerFilters={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filterSiteStatus}
            onValueChange={(val) => {
              setFilterSiteStatus(val.trim());
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="input-class text-muted w-[230px]">
              <SelectValue placeholder={tr("profile_request.select_site_status", tr("leave.filter_site_supervisor_status", "Select Site Supervisor Status"))} />
            </SelectTrigger>
            <SelectContent showSearch={false}>
              <SelectGroup>
                <SelectItem value=" ">{t("common.all") || "All"}</SelectItem>
                {!(userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) && (
                  <SelectItem value="0">{t("profile_request.pending")}</SelectItem>
                )}
                <SelectItem value="1">{t("profile_request.approved")}</SelectItem>
                {!(userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) && (
                  <SelectItem value="2">{t("profile_request.rejected")}</SelectItem>
                )}
                <SelectItem value="3">{t("profile_request.escalated")}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            value={filterCompanyStatus}
            onValueChange={(val) => {
              setFilterCompanyStatus(val.trim());
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="input-class text-muted w-[200px]">
              <SelectValue placeholder={t("profile_request.select_company_status") || "Select Company Status"} />
            </SelectTrigger>
            <SelectContent showSearch={false}>
              <SelectGroup>
                <SelectItem value=" ">{t("common.all") || "All"}</SelectItem>
                <SelectItem value="0">{t("profile_request.pending")}</SelectItem>
                <SelectItem value="1">{t("profile_request.approved")}</SelectItem>
                <SelectItem value="2">{t("profile_request.rejected")}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          {showSiteFilter && (
            <Select
              value={filterSiteId}
              onValueChange={(val) => {
                setFilterSiteId(val === " " ? "" : val);
                setCurrentPage(1);
              }}
              disabled={isSiteManagementOptionsLoading}
            >
              <SelectTrigger className="input-class text-muted w-[220px] min-w-[200px]">
                <SelectValue placeholder={tr("site.select_site", tr("site.site_management", "Select Site Management"))} />
              </SelectTrigger>
              <SelectContent
                showSearch={true}
                searchPlaceholder={tr("site.search_site", tr("site.site_management", "Search Site Management..."))}
              >
                <SelectGroup>
                  <SelectItem value=" ">{t("common.all") || "All"}</SelectItem>
                  {(siteManagementOptions || []).map((site: any) => (
                    <SelectItem key={site._id} value={site._id}>
                      {site.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
        </div>
      }
    />
  );

  return (
    <>
      {tableContent}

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
