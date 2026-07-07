"use client";

import { Button } from "@/components/ui/button";
import { Edit, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getNewsList } from "@/actions/newsAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import NewsModal from "@/modals/NewsModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { handleApiError } from "@/lib/validation";

type NewsItem = {
    _id: string;
    title: string;
    description: string;
};

const NewsList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [newsModal, setNewsModal] = useState(false);
    const [editData, setEditData] = useState<NewsItem | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    const {
        data: newsData,
        isFetching,
    } = useQuery(
        useMemo(
            () => ["news-list", searchText, currentPage, limit],
            [searchText, currentPage, limit]
        ),
        async () => {
            const params = {
                search: searchText,
                page: currentPage,
                limit,
            };

            const response = await getNewsList(params);
            if (response?.status == 2) {
                handleApiError(response);
            }
            setTotal(response.meta?.total ?? 0);
            return response;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1);
    };

    const handleModalClose = () => {
        setNewsModal(false);
        setEditData(null);
    };

    const handleEditData = (data: NewsItem) => {
        setNewsModal(true);
        setEditData(data);
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
    };

    const canAddNews =
        [UserType.ADMIN].includes(adminData.userType) ||
        ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_news_add")) ||
        [UserType.COMPANY].includes(adminData.userType) ||
        ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("news_add"));

    const canEditNews =
        [UserType.ADMIN].includes(adminData.userType) ||
        ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_news_update")) ||
        [UserType.COMPANY].includes(adminData.userType) ||
        ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("news_update"));

    const columns: ColumnDef<NewsItem>[] = [
        {
            accessorKey: "id",
            header: t("news.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "title",
            header: t("news.title"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.title} />,
        },
        {
            accessorKey: "description",
            header: t("news.description"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.description} />,
        },
    ];

    if (canEditNews) {
        columns.push({
            id: "actions",
            header: t("news.actions"),
            cell: ({ row }) => (
                <TooltipProvider>
                    <div className="flex items-center gap-2">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    size="icon-sm"
                                    variant="lightPrimary"
                                    onClick={() => handleEditData(row.original)}
                                >
                                    <Edit size={20} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>{t("news.edit")}</p>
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
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={newsData?.data || []}
                searchKey="title description"
                searchPlaceholder={t("common.search")}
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
                    canAddNews ? (
                        <Button type="button" onClick={() => setNewsModal(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t("news.add_news")}
                        </Button>
                    ) : null
                }
            />

            {newsModal && (
                <NewsModal open={newsModal} close={handleModalClose} editData={editData} t={t} />
            )}
        </>
    );
};

export default NewsList;
