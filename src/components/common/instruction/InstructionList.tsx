"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Edit, Trash2, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Input } from "@/components/ui/input";
import { SearchText } from "@/Constant";
import { getInstructionList, addInstructionApi, editInstructionApi, deleteInstructionApi } from "@/actions/instruction";
import PaginationCard from "../PaginationCard";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import InstructionModal from "@/modals/InstructionModal";
import Swal from "sweetalert2";
import { useMutation } from 'react-query';
import Image from "next/image";
import ImagePreviewModal from "../ImagePreviewModal";
import { t } from "i18next";
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";




export function useDebounce<T>(value: T, delay: number = 1000): T {
    const [debouncedValue, setDebouncedValue] = useState<T>(value);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);

    return debouncedValue;
}

type Props = {};

type guardType = {
    _id: string
    title: string
    isActive: boolean
}

const InstructionList = ({ t }: { t: (key: string) => string }) => {
    const [searchText, setSearchText] = useState("");
    const debouncedSearchText = useDebounce(searchText, 1000);
    const [instructionModal, setInstructionModal] = useState(false);
    const [editInstructionData, setInstructionData] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [listData, setListData] = useState([]);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [isInstructionModalOpen, setIsInstructionModalOpen] = useState(false);


    // 👇 Memoize the query key

    const {
        data: instructionData,
        isFetching,
        isLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["instruction-list", debouncedSearchText, currentPage, limit, statusFilter],
            [debouncedSearchText, currentPage, limit, statusFilter]
        ),
        async () => {
            let isActive;
            if (statusFilter === "active") isActive = 1;
            else if (statusFilter === "inactive") isActive = 2;

            const params = {
                search: debouncedSearchText,
                page: currentPage,
                limit,
                isActive: statusFilter,

            };

            const response = await getInstructionList(params);
            setTotal(response.meta.total);
            return response;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    console.log(instructionData, "instructionData");




    const handleSearch = (value: string) => {
        setSearchText(value)
        setCurrentPage(1) // Reset to first page when searching
    }

    const handleModalClose = () => {
        setInstructionModal(false);
        setInstructionData(null);
    };

    const handleEditData = (data: any) => {
        setInstructionModal(true);
        setInstructionData(data);
    };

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


    // const handleChangeStatus = async (data: UpdateGuardTypeStatusPayload) => {

    //     console.log("data", data);

    //     const confirmed = await Swal.fire({
    //         title: "Are you sure?",
    //         text: `Are you sure, you want to ${data.isActive == 1 ? "Inactive" : "Active"
    //             } ${data.title} ?`,
    //         icon: "warning",
    //         showCancelButton: true,
    //         confirmButtonColor: "#3085d6",
    //         cancelButtonColor: "#d33",
    //         confirmButtonText: "Yes",
    //     });

    //     if (confirmed.isConfirmed) {
    //         try {
    //             await updateGuardTypeStatusApi({ _id: data._id, title: data.title, isActive: data.isActive });

    //             Swal.fire(
    //                 "Success",
    //                 `${data.title} ${data.isActive == 1 ? "inactive" : "active"
    //                 } successfully`,
    //                 "success"
    //             );
    //             refetch()
    //         } catch (error: any) {
    //             Swal.fire("Error", error.message || "Failed to update status", "error");
    //         }
    //     }
    // };

    // const handleDelete = async (data: DeleteGuardTypePayload) => {
    //     console.log("delete", data);

    //     const confirmed = await Swal.fire({
    //         title: "Are you sure?",
    //         text: `Do you want to delete "${data.title}" Guard Type?`,
    //         icon: "warning",
    //         showCancelButton: true,
    //         confirmButtonColor: "#3085d6",
    //         cancelButtonColor: "#d33",
    //         confirmButtonText: "Yes",
    //         cancelButtonText: "Cancel",
    //         showLoaderOnConfirm: true,
    //         preConfirm: async () => {
    //             try {
    //                 const response = await deleteGuardTypeApi(data);
    //                 console.log("response", response.error);

    //                 if (response.status == 2) {
    //                     Swal.fire("Error", `${response.error.error}` || "Failed to delete guard type", "error");
    //                 } else {
    //                     Swal.fire(
    //                         "Success",
    //                         `${data.title} Guard type deleted successfully`,
    //                         "success"
    //                     );
    //                     return true
    //                 }
    //             } catch (error: any) {
    //                 console.log("111111111111111111111111111111111", error);
    //                 Swal.fire("Error", error.message || "Failed to delete guard", "error")
    //                 return false
    //             }
    //         },
    //         allowOutsideClick: () => !Swal.isLoading(),
    //     });

    //     if (confirmed.isConfirmed) {
    //         refetch();
    //         // No further logic needed here as it's handled in preConfirm
    //     }
    // };


    const columns: ColumnDef<guardType>[] = [
        {
            accessorKey: "id",
            header: t("instruction.id"),
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
        },
        {
            accessorKey: "site.name",
            header: t("instruction.site"),
        },
        {
            accessorKey: "title",
            header: t("instruction.title"),
        },
        {
            accessorKey: "isActive",
            header: t("instruction.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                return (
                    <button onClick={() => handleChangeStatus(data)} className="btn btn-link">
                        <Badge variant={data?.isActive == 1 ? "lightSuccess" : "lightDanger"}>
                            {data?.isActive == 1 ? "Active" : "Inactive"}
                        </Badge>
                    </button>
                );
            },
        },
        // {
        //     id: "actions",
        //     header: t("instruction.actions"),
        //     cell: ({ row }) => {
        //         return (
        //             <TooltipProvider>
        //                 <div className="flex items-center gap-2">
        //                     <Tooltip>
        //                         <TooltipTrigger asChild>
        //                             <Button size="icon-sm" variant="lightPrimary" onClick={() => handleEditData({ guardTypeId: String(row.original._id), title: row.original.title, isActive: row.original.isActive })}>
        //                                 <Edit size={20} />
        //                             </Button>
        //                         </TooltipTrigger>
        //                         <TooltipContent>
        //                             <p>{t("instruction.edit")}</p>
        //                         </TooltipContent>
        //                     </Tooltip>

        //                     <Tooltip>
        //                         <TooltipTrigger asChild>
        //                             <Button size="icon-sm" variant="lightPrimary" onClick={() => handleDelete({ _id: String(row.original._id), title: row.original.title })}>
        //                                 <Trash2 size={20} />
        //                             </Button>
        //                         </TooltipTrigger>
        //                         <TooltipContent>
        //                             <p>{t("instruction.delete")}</p>
        //                         </TooltipContent>
        //                     </Tooltip>
        //                 </div>
        //             </TooltipProvider>
        //         )
        //     },
        // },
    ]

    return (
        <>
            <DataTable
                // title={t("instruction.guard_type_list")}
                columns={columns}
                data={instructionData?.data || []}
                searchKey="title"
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
                headerFilters={
                    < Select
                        value={statusFilter}
                        onValueChange={(value) => {
                            setStatusFilter(value.trim());
                            setCurrentPage(1);
                        }}
                    >
                        <SelectTrigger className="input-class text-muted w-[150px]">
                            <SelectValue placeholder="Select Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value=" ">All</SelectItem>
                                <SelectItem value="1">Active</SelectItem>
                                <SelectItem value="2">Inactive</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                }
                headerActions={
                    <Button type="button" onClick={() => setInstructionModal(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        {t("instruction.add_instruction")}
                    </Button>
                }
            />

            {instructionModal && (
                <InstructionModal
                    open={instructionModal}
                    close={handleModalClose}
                    editInstructionData={editInstructionData}
                    t={t}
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

export default InstructionList;
