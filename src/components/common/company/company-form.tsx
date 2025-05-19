"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Edit, Trash2, TrashIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Input } from "@/components/ui/input";
import { SearchText } from "@/Constant";
import { getCompany } from "@/actions/authAction";
import PaginationCard from "../PaginationCard";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import CompanyModal from "@/models/CompanyModal";
import Swal from "sweetalert2";
import { useMutation } from 'react-query';
import { deleteCompanyApi } from "@/actions/authAction";
import Image from "next/image";
import ImagePreviewModal from "../ImagePreviewModal";
import { t } from "i18next";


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

const AppointmentSetting = ({ }: Props) => {
    const [searchText, setSearchText] = useState("");
    const debouncedSearchText = useDebounce(searchText, 1000);
    const [companyModal, setCompanyModal] = useState(false);
    const [editDeviceData, setEditDeviceData] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [listData, setListData] = useState([]);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");

    const queryKey = useMemo(
        () => ["companyList", debouncedSearchText, currentPage, limit],
        [debouncedSearchText, currentPage, limit]
    );

    const { data: companyData, isFetching: isLoading, refetch } = useQuery(
        ["companyList", debouncedSearchText, currentPage, limit],
        () =>
            getCompany({
                search: debouncedSearchText,
                page: currentPage,
                limit,
            }),
        {
            enabled: true,
            refetchOnWindowFocus: false,
            onSuccess: (data) => {
                setListData(data.data);
                setTotal(data.meta.total);
            },
        }
    );

    const handleSearch = () => {
        setCurrentPage(1);
    };

    const handleModalClose = () => {
        setCompanyModal(false);
        setEditDeviceData(null);
    };

    const handleEditData = (data: any) => {
        setCompanyModal(true);
        setEditDeviceData(data);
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


    const handleDelete = async (data: any) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Do you want to delete "${data.name}" company?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    await deleteCompanyApi(data._id);
                    Swal.fire(
                        "Success",
                        `${data.name} company deleted successfully`,
                        "success"
                    );
                    // refetch(); // Make sure `refetch` is in scope
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete company", "error");
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
            // No further logic needed here as it's handled in preConfirm
        }
    };


    return (
        <Card className="mb-6">
            <CardHeader className="flex-row justify-between items-center space-y-0 flex-wrap gap-4">
                <CardTitle>{t("company_module.company_list")}</CardTitle>
                <Button onClick={() => setCompanyModal(true)}>{t("company_module.add_company")}</Button>
            </CardHeader>
            <div className="flex justify-between gap-2 px-4 xl:px-6 mb-4">
                <div className="flex items-center gap-2">
                    <Input
                        placeholder={SearchText}
                        onKeyDown={(ev: any) => {
                            if (ev.keyCode == 13) {
                                handleSearch();
                            }
                        }}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            setSearchText(e.target.value)
                        }
                        type="search"
                        value={searchText}
                        className="rounded-end-0"
                    />
                </div>
            </div>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="w-full">
                    <div className="mb-4">
                        {isLoading ? (
                            <Loading />
                        ) : (
                            <Table>
                                <THead>
                                    <TR>
                                        <TH>{t("company_module.id")}</TH>
                                        <TH>{t("company_module.profile_image")}</TH>
                                        <TH>{t("company_module.company_name")}</TH>
                                        <TH>{t("company_module.company_email")}</TH>
                                        <TH>{t("company_module.actions")}</TH>
                                    </TR>
                                </THead>
                                <TBody>
                                    {companyData?.data?.length > 0 ? (
                                        companyData.data.map((data: any, index: number) => (
                                            <TR key={data.id}>
                                                <TD>{index + 1 + limit * (currentPage - 1)}</TD>
                                                <TD>
                                                    <div>
                                                        <Image
                                                            src={
                                                                data.profileImage
                                                                    ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${data.profileImage}`
                                                                    : "/assets/images/user-dummy.jpg"
                                                            }
                                                            width={200}
                                                            height={200}
                                                            className="size-11 object-contain rounded-full"
                                                            alt=""
                                                            onClick={() =>
                                                                handleClickImage(
                                                                    data.profileImage
                                                                        ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${data.profileImage}`
                                                                        : "/assets/images/user-dummy.jpg"
                                                                )
                                                            }
                                                        />
                                                    </div>
                                                </TD>
                                                <TD>{data.name}</TD>
                                                <TD>{data.email}</TD>
                                                <TD>
                                                    <TooltipProvider>
                                                        <div className="flex items-center gap-2">
                                                            <Tooltip>
                                                                <TooltipTrigger>
                                                                    <Button
                                                                        size="icon-sm"
                                                                        variant="lightPrimary"
                                                                        onClick={() => handleEditData(data)}
                                                                    >
                                                                        <Edit size={20} />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>
                                                                    <p>{t("company_module.edit")}</p>
                                                                </TooltipContent>
                                                            </Tooltip>

                                                            <Tooltip>
                                                                <TooltipTrigger>
                                                                    <Button
                                                                        size="icon-sm"
                                                                        variant="lightPrimary"
                                                                        onClick={() => handleDelete(data)}
                                                                    >
                                                                        <Trash2 size={20} />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>
                                                                    <p>{t("company_module.delete")}</p>
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </div>
                                                    </TooltipProvider>
                                                </TD>
                                            </TR>
                                        ))
                                    ) : (
                                        <TR>
                                            <TD colSpan={5} className="text-center py-4">
                                                No data found
                                            </TD>
                                        </TR>
                                    )}
                                </TBody>

                            </Table>
                        )}

                        {companyData?.data?.length > 0 && (
                            <div className="flex items-center justify-between px-4 py-2">
                                <div className="flex items-center gap-2">
                                    <span>Rows per page:</span>
                                    <select
                                        value={limit}
                                        onChange={(e) => handleLimitChange(Number(e.target.value))}
                                        className="border p-1 rounded"
                                    >
                                        <option value={10}>10</option>
                                        <option value={20}>20</option>
                                        <option value={30}>30</option>
                                        <option value={40}>40</option>
                                        <option value={50}>50</option>
                                    </select>
                                </div>
                                <PaginationCard
                                    totalCount={total}
                                    currentPage={currentPage}
                                    totalPages={totalPages}
                                    onPageChange={handlePageChange}
                                />
                            </div>
                        )}

                        {companyModal && (
                            <CompanyModal
                                open={companyModal}
                                close={handleModalClose}
                                editDeviceData={editDeviceData}
                            />
                        )}
                        {imagePreviewModal && (
                            <ImagePreviewModal
                                modalOpen={imagePreviewModal}
                                modelClose={handleImageModalClose}
                                imagePreview={imagePreviewLink}
                            />
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};

export default AppointmentSetting;
