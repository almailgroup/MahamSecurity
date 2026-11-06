"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon, Plus } from "lucide-react";
import { listDeliveries, listDeliveryTypes } from "@/actions/deliveryAction";
import { sitesList } from "@/actions/siteAction";
import { DeliveryOrigin, DeliveryRecord, DeliveryStatus } from "@/actions/deliveryTypes";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { DataTable } from "@/components/common/tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import DatePickerRange from "@/components/ui/DatePicker";
import { SearchInput } from "@/components/ui/search-input";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { getLocalizedText } from "@/utils/multiLangUtils";
import DeliveryFormModal from "./DeliveryFormModal";
import DeliveryDetailModal from "./DeliveryDetailModal";
import { deliveryTypeTitle, personName } from "./deliveryLabels";

const statusVariant = (status: number) => {
    if (status === DeliveryStatus.COMPLETED) return "lightSuccess" as const;
    if (status === DeliveryStatus.APPROVED) return "lightSecondary" as const;
    if (status === DeliveryStatus.RECEIVED) return "lightOrange" as const;
    if (status === DeliveryStatus.EXPECTED) return "lightPrimary" as const;
    return "lightWarning" as const;
};

export default function DeliveryList({ t, lng }: { t: (key: string) => string; lng: string }) {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const userType = Number(adminData?.userType);
    const { permissions } = permissionProvider();
    const canViewDetails =
        userType !== UserType.COMPANY_ROLE || permissions.includes("delivery_view");
    const companyTimezone = adminData?.attendanceTimezone || "UTC";
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [searchInputValue, setSearchInputValue] = useState("");
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("all");
    const [deliveryType, setDeliveryType] = useState("all");
    const [siteId, setSiteId] = useState("all");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [formOpen, setFormOpen] = useState(false);
    const [selected, setSelected] = useState<DeliveryRecord | null>(null);

    const canCreate = userType === UserType.SITE_MANAGEMENT;
    const showSiteFilter =
        userType === UserType.COMPANY ||
        userType === UserType.COMPANY_ROLE ||
        userType === UserType.SITE_SUPERVISOR;
    const fromDate = startDate
        ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD")
        : undefined;
    const toDate = endDate
        ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD")
        : undefined;

    const { data: typeResponse } = useQuery(
        ["deliveryTypesFilter"],
        async () => listDeliveryTypes({ isActive: 1, limit: 200 }),
        { refetchOnWindowFocus: false }
    );
    const types = useMemo(
        () =>
            (typeResponse?.status === 2 ? [] : typeResponse?.data || []) as {
                _id: string;
                title: unknown;
            }[],
        [typeResponse]
    );

    const { data: siteResponse } = useQuery(
        ["deliverySitesFilter", showSiteFilter],
        async () => sitesList({ page: 1, limit: 500, isActive: "1" }),
        { enabled: showSiteFilter, refetchOnWindowFocus: false }
    );
    const sites = useMemo(
        () =>
            (siteResponse?.status === 2 ? [] : siteResponse?.data || []) as {
                _id: string;
                name?: string;
            }[],
        [siteResponse]
    );

    const { data, isLoading, refetch } = useQuery(
        ["deliveries", page, limit, search, status, deliveryType, siteId, fromDate, toDate],
        async () => {
            const response = await listDeliveries({
                page,
                limit,
                search,
                status: status === "all" ? undefined : status,
                deliveryType: deliveryType === "all" ? undefined : deliveryType,
                siteManagementId: siteId === "all" ? undefined : siteId,
                fromDate: fromDate && fromDate !== "-" ? fromDate : undefined,
                toDate: toDate && toDate !== "-" ? toDate : undefined,
            });
            if (response?.status === 2) return { rows: [], total: 0 };
            return {
                rows: (response?.data || []) as DeliveryRecord[],
                total: Number(response?.meta?.total || 0),
            };
        },
        { keepPreviousData: true }
    );

    const statusText = (value: number) => {
        const labels: Record<number, string> = {
            [DeliveryStatus.WAITING_FOR_GUARD]: t("delivery.status_waiting"),
            [DeliveryStatus.EXPECTED]: t("delivery.status_expected"),
            [DeliveryStatus.RECEIVED]: t("delivery.status_received"),
            [DeliveryStatus.APPROVED]: t("delivery.status_approved"),
            [DeliveryStatus.COMPLETED]: t("delivery.status_closed"),
        };
        return labels[value] || String(value);
    };

    const columns = useMemo<ColumnDef<DeliveryRecord>[]>(() => {
        const cols: ColumnDef<DeliveryRecord>[] = [
            {
                accessorKey: "origin",
                header: t("delivery.origin"),
                cell: ({ row }) =>
                    row.original.origin === DeliveryOrigin.WALK_IN
                        ? t("delivery.walk_in")
                        : t("delivery.expected"),
            },
        ];

        if (showSiteFilter) {
            cols.push({
                id: "site",
                header: t("delivery.site"),
                cell: ({ row }) => personName(row.original.siteManagementId) || "—",
            });
        }

        cols.push(
            {
                accessorKey: "deliveryType",
                header: t("delivery.kind"),
                cell: ({ row }) =>
                    deliveryTypeTitle(row.original.deliveryType, lng) || "—",
            },
            {
                accessorKey: "status",
                header: t("delivery.status"),
                cell: ({ row }) => (
                    <Badge variant={statusVariant(row.original.status)}>
                        {statusText(row.original.status)}
                    </Badge>
                ),
            },
            {
                accessorKey: "comment",
                header: t("delivery.comment"),
                cell: ({ row }) => (
                    <span className="line-clamp-2 max-w-[240px]">{row.original.comment || "—"}</span>
                ),
            },
            {
                id: "guard",
                header: t("delivery.guard"),
                cell: ({ row }) => personName(row.original.guardId) || "—",
            }
        );

        if (!showSiteFilter) {
            cols.push({
                id: "site",
                header: t("delivery.site"),
                cell: ({ row }) => personName(row.original.siteManagementId) || "—",
            });
        }

        if (canViewDetails) {
            cols.push({
                id: "actions",
                header: t("delivery.actions"),
                cell: ({ row }) => (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSelected(row.original)}
                    >
                        <EyeIcon className="size-4" />
                    </Button>
                ),
            });
        }

        return cols;
    }, [t, lng, showSiteFilter, canViewDetails]);

    const rows = data?.rows || [];
    const total = data?.total || 0;

    return (
        <>
            <DataTable
                columns={columns}
                data={rows}
                isLoading={isLoading}
                totalCount={total}
                currentPage={page}
                limit={limit}
                totalPages={Math.max(Math.ceil(total / limit), 1)}
                onPageChange={setPage}
                handleLimitChange={(next) => {
                    setLimit(next);
                    setPage(1);
                }}
                headerDatePicker={
                    <SearchInput
                        placeholder={t("delivery.search")}
                        value={searchInputValue}
                        onChange={setSearchInputValue}
                        onSearch={() => {
                            setSearch(searchInputValue.trim());
                            setPage(1);
                        }}
                        onClear={() => {
                            setSearchInputValue("");
                            setSearch("");
                            setPage(1);
                        }}
                        className="w-[260px]"
                    />
                }
                headerFilters={
                    <div className="flex flex-wrap items-center gap-2">
                        {showSiteFilter ? (
                            <Select
                                value={siteId}
                                onValueChange={(value) => {
                                    setSiteId(value);
                                    setPage(1);
                                }}
                            >
                                <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                                    <SelectValue
                                        placeholder={t("delivery.select_site") || t("delivery.site")}
                                    />
                                </SelectTrigger>
                                <SelectContent
                                    showSearch={true}
                                    searchPlaceholder={t("delivery.search_site") || "Search site"}
                                >
                                    <SelectGroup>
                                        <SelectItem value="all">
                                            {t("delivery.all_sites") || t("attendance.all_sites") || "All"}
                                        </SelectItem>
                                        {sites.map((site) => (
                                            <SelectItem key={site._id} value={site._id}>
                                                {site.name || site._id}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        ) : null}
                        <Select
                            value={deliveryType}
                            onValueChange={(value) => {
                                setDeliveryType(value);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                                <SelectValue placeholder={t("delivery.kind")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">{t("delivery.all_types")}</SelectItem>
                                {types.map((type) => (
                                    <SelectItem key={type._id} value={type._id}>
                                        {getLocalizedText(type.title, lng)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select
                            value={status}
                            onValueChange={(value) => {
                                setStatus(value);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                                <SelectValue placeholder={t("delivery.status")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">{t("delivery.all_statuses")}</SelectItem>
                                <SelectItem value={String(DeliveryStatus.WAITING_FOR_GUARD)}>
                                    {t("delivery.status_waiting")}
                                </SelectItem>
                                <SelectItem value={String(DeliveryStatus.EXPECTED)}>
                                    {t("delivery.status_expected")}
                                </SelectItem>
                                <SelectItem value={String(DeliveryStatus.RECEIVED)}>
                                    {t("delivery.status_received")}
                                </SelectItem>
                                <SelectItem value={String(DeliveryStatus.APPROVED)}>
                                    {t("delivery.status_approved")}
                                </SelectItem>
                                <SelectItem value={String(DeliveryStatus.COMPLETED)}>
                                    {t("delivery.status_closed")}
                                </SelectItem>
                            </SelectContent>
                        </Select>
                        <div className="w-[220px] shrink-0">
                            <DatePickerRange
                                className="!px-0 w-full"
                                noMaxDate={true}
                                startDate={startDate}
                                endDate={endDate}
                                setStartDate={(date) => {
                                    setStartDate(date);
                                    setPage(1);
                                }}
                                setEndDate={(date) => {
                                    setEndDate(date);
                                    setPage(1);
                                }}
                                timezone={companyTimezone}
                            />
                        </div>
                    </div>
                }
                headerActions={
                    canCreate ? (
                        <Button type="button" className="gap-2" onClick={() => setFormOpen(true)}>
                            <Plus className="size-4" />
                            {t("delivery.expect")}
                        </Button>
                    ) : null
                }
            />
            <DeliveryFormModal
                open={formOpen}
                onOpenChange={setFormOpen}
                t={t}
                lng={lng}
                showExpectedTime
                companyTimezone={companyTimezone}
                onSaved={() => refetch()}
            />
            <DeliveryDetailModal
                open={Boolean(selected)}
                delivery={selected}
                userType={userType}
                companyTimezone={companyTimezone}
                lng={lng}
                t={t}
                onOpenChange={(open) => {
                    if (!open) setSelected(null);
                }}
                onChanged={() => refetch()}
            />
        </>
    );
}
