"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon, PlusCircle } from "lucide-react";
import { listDeliveries } from "@/actions/deliveryAction";
import { DeliveryOrigin, DeliveryRecord, DeliveryStatus } from "@/actions/deliveryTypes";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { DataTable } from "@/components/common/tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import DeliveryFormModal from "./DeliveryFormModal";
import DeliveryDetailModal from "./DeliveryDetailModal";
import { deliveryTypeTitle, personName } from "./deliveryLabels";

const statusVariant = (status: number) => {
    if (status === DeliveryStatus.APPROVED || status === DeliveryStatus.CLOSED) return "lightSuccess" as const;
    if (status === DeliveryStatus.RECEIVED) return "lightOrange" as const;
    if (status === DeliveryStatus.EXPECTED) return "lightPrimary" as const;
    return "lightWarning" as const;
};

export default function DeliveryList({ t, lng }: { t: (key: string) => string; lng: string }) {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const userType = Number(adminData?.userType);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("all");
    const [formOpen, setFormOpen] = useState(false);
    const [selected, setSelected] = useState<DeliveryRecord | null>(null);

    const canCreate = userType === UserType.SITE_MANAGEMENT;

    const { data, isLoading, refetch } = useQuery(
        ["deliveries", page, limit, search, status],
        async () => {
            const response = await listDeliveries({
                page,
                limit,
                search,
                status: status === "all" ? undefined : status,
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
            [DeliveryStatus.CLOSED]: t("delivery.status_closed"),
        };
        return labels[value] || String(value);
    };

    const columns = useMemo<ColumnDef<DeliveryRecord>[]>(
        () => [
            {
                accessorKey: "origin",
                header: t("delivery.origin"),
                cell: ({ row }) =>
                    row.original.origin === DeliveryOrigin.WALK_IN
                        ? t("delivery.walk_in")
                        : t("delivery.expected"),
            },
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
                    <Badge variant={statusVariant(row.original.status)}>{statusText(row.original.status)}</Badge>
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
            },
            {
                id: "site",
                header: t("delivery.site"),
                cell: ({ row }) => personName(row.original.siteManagementId) || "—",
            },
            {
                id: "actions",
                header: t("delivery.actions"),
                cell: ({ row }) => (
                    <Button type="button" size="sm" variant="outline" onClick={() => setSelected(row.original)}>
                        <EyeIcon className="size-4" />
                    </Button>
                ),
            },
        ],
        [t]
    );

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
                searchKey="comment"
                onSearch={(value) => {
                    setSearch(value);
                    setPage(1);
                }}
                searchPlaceholder={t("delivery.search")}
                headerFilters={
                    <Select
                        value={status}
                        onValueChange={(value) => {
                            setStatus(value);
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-[180px]">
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
                            <SelectItem value={String(DeliveryStatus.CLOSED)}>
                                {t("delivery.status_closed")}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                }
                headerActions={
                    canCreate ? (
                        <Button
                            type="button"
                            onClick={() => setFormOpen(true)}
                        >
                            <PlusCircle className="size-4" />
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
                companyTimezone={adminData?.attendanceTimezone || "UTC"}
                onSaved={() => refetch()}
            />
            <DeliveryDetailModal
                open={Boolean(selected)}
                delivery={selected}
                userType={userType}
                companyTimezone={adminData?.attendanceTimezone || "UTC"}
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
