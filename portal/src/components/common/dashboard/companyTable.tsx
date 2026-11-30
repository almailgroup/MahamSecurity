"use client";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getCompany } from "@/actions/authAction";
import Loading from "../loader";
import Image from "next/image";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { handleApiError } from "@/lib/validation";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { cn } from "@/lib/utils";

type Company = {
    _id: string;
    profileImage?: string;
    name: string;
    email: string;
    tableClass?: any;
};

type CompanyTableProps = {
    t: (key: string) => string;
    tableClass?: string;
    lng: string;
};

const CompanyTable = ({ t, tableClass, lng }: CompanyTableProps) => {
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("");

    // Create query key for react-query
    const { data: companyData, isLoading: isListLoading } = useQuery(
        useMemo(() => ["companyList", currentPage, limit], [currentPage, limit]),
        async () => {
            const isPermission = true;
            const params: any = {
                page: currentPage,
                limit: limit,
                isPermission: isPermission,
            };

            const response = await getCompany(params);
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    // Handle image preview
    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    // Handle image modal close
    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    // Define table columns
    const columns: ColumnDef<Company>[] = [
        {
            accessorKey: "id",
            header: t("company_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "profileImage",
            header: t("company_module.profile_image"),
            cell: ({ row }) => (
                <div>
                    <Image
                        src={
                            row.original.profileImage
                                ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${row.original.profileImage}`
                                : "/assets/images/user-dummy.jpg"
                        }
                        width={200}
                        height={200}
                        className="size-11 object-contain rounded-full cursor-pointer"
                        alt=""
                        onClick={() =>
                            handleClickImage(
                                row.original.profileImage
                                    ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${row.original.profileImage}`
                                    : "/assets/images/user-dummy.jpg"
                            )
                        }
                    />
                </div>
            ),
        },
        {
            accessorKey: "name",
            header: t("company_module.company_name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.name} />,
        },
        {
            accessorKey: "email",
            header: t("company_module.company_email"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.email} />,
        },
        {
            accessorKey: "isActive",
            header: t("company_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                return (
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {data?.isActive == 1 ? t("common.active") : t("common.inactive")}
                    </Badge>
                );
            },
        },
    ];

    return (
        <>
            <DataTable
                tableClass={cn(DATA_TABLE_TRUNCATABLE_CLASS, tableClass)}
                title={t("company_module.company_list")}
                columns={columns}
                data={companyData || []}
                showCheckbox={false}
                showPagination={false}
                isLoading={isListLoading}
                loadingComponent={<Loading />}
            />

            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )}
        </>
    );
};

export default CompanyTable;
