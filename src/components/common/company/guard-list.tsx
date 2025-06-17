"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Edit, Trash2, Plus, EyeIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Input } from "@/components/ui/input";
import { SearchText } from "@/Constant";
import { getGuardDetailsList } from "@/actions/authAction";
import PaginationCard from "../PaginationCard";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import TaskDetailsModal from "@/modals/TaskDetailsModal";
import Swal from "sweetalert2";
import { useMutation } from 'react-query';
import Image from "next/image";
import ImagePreviewModal from "../ImagePreviewModal";
import { t } from "i18next";
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import moment from "moment"
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, ChevronRight, Loader, Mail, X, ArrowLeft } from "lucide-react";

type Props = {};

type Guard = {
    _id: string
    profileImage?: string
    name: string
    email: string
    isActive: boolean
    joinDate: string
    guardType: string
}

const GuardDetailsList = ({ t }: { t: (key: string) => string }) => {
    const [searchText, setSearchText] = useState("");
    const [taskDetailsModal, setTaskDetailsModal] = useState(false);
    const [editData, setEditData] = useState(null);
    const [viewMode, setViewMode] = useState(false);
    const [viewData, setViewData] = useState<Guard | null>(null);

    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [listData, setListData] = useState([]);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [isInstructionModalOpen, setIsInstructionModalOpen] = useState(false);
    const router = useRouter();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const companyId: any = searchParams.get("id");

    const STATUS_LABELS: Record<number, string> = {
        1: "Pending",
        2: "In Progress",
        3: "Completed",
        4: "Canceled",
    } as const;

    const STATUS_BADGE_VARIANTS: Record<number, "lightWarning" | "lightPrimary" | "lightSuccess" | "lightDestructive"> = {
        1: "lightWarning",     // Pending
        2: "lightPrimary",     // In Progress
        3: "lightSuccess",     // Completed
        4: "lightDestructive", // Canceled
    };

    const {
        data: guardDetailsData,
        isFetching,
        isLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["taskdetails-list", companyId, searchText, currentPage, limit, statusFilter],
            [companyId, searchText, currentPage, limit, statusFilter]
        ),
        async () => {
            const response = await getGuardDetailsList(companyId);
            setTotal(response.meta.total);
            return response;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleSearch = (value: string) => {
        setSearchText(value)
        setCurrentPage(1) // Reset to first page when searching
    }

    const handleModalClose = () => {
        setTaskDetailsModal(false);
        setEditData(null);
        setViewMode(false);
    };

    const handleViewData = (data: Guard) => {
        // setViewData(data)
        router.push(`guard/view?id=${data?._id}`);
    }

    const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit]);

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (limit: number) => {
        setLimit(limit);
    };

    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };


    const columns: ColumnDef<Guard>[] = [
        {
            accessorKey: "id",
            header: t("guard_module.id"),
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
        },
        {
            accessorKey: "name",
            header: t("guard_module.name"),
        },
        {
            accessorKey: "email",
            header: t("guard_module.email"),
        },
        {
            accessorKey: "guardType.title",
            header: t("guard_module.guard_type"),
        },
        {
            accessorKey: "guard.joinDate",
            header: t("guard_module.join_date"),
            cell: ({ getValue }) => {
                const value = getValue();
                return value ? moment(value).format("DD-MM-YYYY") : "-";
            },
        },
           {
               accessorKey: "isActive",
               header: t("guard_module.status"),
               cell: ({ row }) => {
                   const data: any = row.original;
                   return (
                       <button className="btn btn-link">
                           <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                               {data?.isActive === 1 ? "Active" : "Inactive"}
                           </Badge>
                       </button>
                   );
               },
           },
        {
            id: "actions",
            header: t("guard_module.actions"),
            cell: ({ row }) => {
                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightSecondary" onClick={() => handleViewData(row.original)}>
                                        <EyeIcon size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("guard_module.view")}</p>
                                </TooltipContent>
                            </Tooltip>
                        </div>
                    </TooltipProvider>
                )
            },
        },
    ]

    return (
        <>
            <DataTable
                columns={columns}
                data={guardDetailsData?.data || []}
                searchKey="guard.name"
                searchPlaceholder="Search"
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
                headerActions={
                    <Button className={"ps-2"} size={"sm"} onClick={() => router.back()}>
                        <ArrowLeft className="me-1" /> {t("general_module.back")}
                    </Button>
                }
            />

            {/* Add the TaskModal component here - this was missing! */}
            {taskDetailsModal && (
                <TaskDetailsModal
                    open={taskDetailsModal}
                    close={handleModalClose}
                    editData={editData}
                    t={t}
                    viewMode={viewMode}
                />
            )}

            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )}
        </>
    )
};

export default GuardDetailsList;