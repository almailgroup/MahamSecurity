"use client";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Badge } from "@/components/ui/badge";
import { useRouter, useSearchParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import Error404Container from "@/components/Other/Error/Error404";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import SwiperSupportImagePreviewModal from "../SwiperImagePreviewModal";
import Loading2 from "../loader2";
import { complainDetails } from "@/actions/complainAction";
import type { ComplainPayload } from "@/actions/complainTypes";
import ComplainReplayModal from "@/modals/ComplainReplayModal";
import IconPdf from "@/components/icons/IconPdf";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import permissionProvider from "@/context/PermissionProvider";
import { useAppNavigation } from "@/hooks/useAppNavigation";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

// Add these helper functions after the BASE_URL declaration
const isImage = (filePath: string) => /\.(jpg|jpeg|png|gif|webp)$/i.test(filePath);
const isVideo = (filePath: string) => /\.(mp4|webm|ogg)$/i.test(filePath);
const isPdf = (filePath: string) => /\.(pdf)$/i.test(filePath);

const ComplainDetails = ({ t }: { t: TranslationFunction }) => {
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { navigateTo } = useAppNavigation();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const complainId: any = searchParams.get("id");
    const [showError404, setShowError404] = useState(false);
    const [mediaPreviewModal, setMediaPreviewModal] = useState(false);
    const [mediaItems, setMediaItems] = useState<string[]>([]);
    const [initialMediaIndex, setInitialMediaIndex] = useState(0);
    const [openReplyModal, setOpenReplyModal] = useState(false);
    const [editReplyData, setEditReplyData] = useState<ComplainPayload | null>(null);
    const { permissions } = permissionProvider();

    useEffect(() => {
        if (!complainId) {
            router.push("/complain");
        }
    }, [complainId, router]);

    // Get complain details
    const {
        data: complainData,
        isFetching: complainFetching,
        refetch,
    } = useQuery(
        useMemo(() => ["get-complain-details", complainId], [complainId]),
        async () => {
            const response = await complainDetails(complainId);
            console.log(response, "response");

            if (response?.status == 2) {
                handleApiError(response);
            }
            if (response?.errorCode == 400 || response?.errorCode == 404 || response?.errorCode == 500) {
                setShowError404(true);
            }

            return response?.data;
        },
        {
            enabled: !!complainId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleMediaClick = (mediaArray: any[], clickedIndex: number) => {
        const mediaUrls = mediaArray.map((item) => item.fileUrl);
        setMediaItems(mediaUrls);
        setInitialMediaIndex(clickedIndex);
        setMediaPreviewModal(true);
    };

    const handleMediaModalClose = () => {
        setMediaItems([]);
        setInitialMediaIndex(0);
        setMediaPreviewModal(false);
    };

    const handleEditReplyData = (data: ComplainPayload) => {
        setEditReplyData(data);
        setOpenReplyModal(true);
    };

    const handleReplayModalClose = () => {
        setOpenReplyModal(false);
        setEditReplyData(null);
    };

    if (showError404 || (!complainId && !complainFetching)) {
        return <Error404Container />;
    }

    const statusMap: Record<number, { label: string; variant: any }> = {
        1: { label: t("complain.pending"), variant: "lightWarning" },
        2: { label: t("complain.in_progress"), variant: "lightPrimary" },
        3: { label: t("complain.resolved"), variant: "lightSuccess" },
        4: { label: t("complain.escalated"), variant: "lightDanger" },
    };

    return complainFetching ? (
        <Loading2 />
    ) : (
        <>
            <div className="grid grid-cols-1  gap-4 xl:gap-6">
                <Card className="md:col-span-2 xl:col-span-2">
                    <div className="flex justify-between items-center gap-2 p-4 border-b border-border">
                        <div className="flex gap-2">
                            {([UserType.COMPANY].includes(adminData.userType) ||
                                ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                    permissions.includes("complaint_reply"))) && (
                                    <Button size="sm" variant="lightPrimary" onClick={() => handleEditReplyData(complainData)}>
                                        {t("complain.reply")}
                                    </Button>
                                )}
                        </div>
                        <Button
                            variant="lightPrimary"
                            size="sm"
                            onClick={() => navigateTo("complain")}
                            className="flex items-center gap-2"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            {t("general_module.back")}
                        </Button>
                    </div>

                    <CardContent>
                        <div className="mb-8">
                            <div className="grid xl:grid-cols-3 sm:grid-cols-2 grid-cols-1 gap-2.5">
                                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                                    <p className="text-muted-foreground font-medium whitespace-nowrap">{t("site.site_name")} :</p>
                                    <p className="">{complainData?.user?.name ?? "-"}</p>
                                </div>
                                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                                    <p className="text-muted-foreground font-medium whitespace-nowrap">{t("ticket.subject")} :</p>
                                    <p className="">{complainData?.subject ?? "-"}</p>
                                </div>
                                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm">
                                    <p className="text-muted-foreground font-medium whitespace-nowrap">{t("general_module.status")} :</p>
                                    <Badge variant={statusMap[complainData.status]?.variant}>
                                        {statusMap[complainData.status]?.label ?? "-"}
                                    </Badge>
                                </div>

                                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm col-span-full">
                                    <p className="text-muted-foreground font-medium whitespace-nowrap">{t("shifting.description")} :</p>
                                    <p className="">{complainData?.description ?? "-"}</p>
                                </div>

                                <div className="flex items-start gap-1.5 border border-border p-4 rounded-sm col-span-full">
                                    <p className="text-muted-foreground font-medium whitespace-nowrap">{t("complain.reply")} :</p>
                                    <p className="">{complainData?.reply ?? "-"}</p>
                                </div>

                                {complainData?.documents?.length > 0 && (
                                    <div className="col-span-full flex flex-col xl:flex-row items-center border border-border p-4 rounded-sm gap-4">
                                        <p className="text-muted-foreground font-medium whitespace-nowrap">{t("complain.document")} :</p>
                                        <div className="grid grid-cols-1 xsm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 xxl:grid-cols-6 gap-2">
                                            {complainData?.documents.map((attachment: any, idx: number) => {
                                                const imageTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
                                                const videoTypes = [
                                                    "video/mp4",
                                                    "video/mov",
                                                    "video/avi",
                                                    "video/mkv",
                                                    "video/webm",
                                                    "video/quicktime",
                                                    "video/x-msvideo",
                                                ];
                                                const isImageFile = imageTypes.includes(attachment.fileType);
                                                const isVideoFile = videoTypes.includes(attachment.fileType);

                                                return (
                                                    <div
                                                        key={idx}
                                                        className="border border-border p-5 rounded-lg bg-background flex items-center justify-center max-h-[200px]"
                                                    >
                                                        {isImageFile ? (
                                                            <Image
                                                                onClick={() => handleMediaClick(complainData.documents, idx)}
                                                                src={`${BASE_URL}/${attachment.fileUrl}`}
                                                                alt="media"
                                                                height={180}
                                                                width={180}
                                                                className="object-cover cursor-pointer max-h-[180px]"
                                                            />
                                                        ) : isVideoFile ? (
                                                            <video
                                                                onClick={() => handleMediaClick(complainData.documents, idx)}
                                                                className="object-cover w-full h-full rounded-md cursor-pointer"
                                                                controls
                                                            >
                                                                <source src={`${BASE_URL}/${attachment.fileUrl}`} />
                                                            </video>
                                                        ) : (
                                                            <div
                                                                className="w-full h-[140px] flex flex-col items-center justify-center cursor-pointer"
                                                                onClick={() => handleMediaClick(complainData.documents, idx)}
                                                            >
                                                                <IconPdf className="w-[40%]" />
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {complainData?.replyDocuments?.length > 0 && (
                                    <div className="flex flex-col xl:flex-row items-center gap-4 border border-border p-4 rounded-sm col-span-full">
                                        <p className="text-muted-foreground font-medium whitespace-nowrap">
                                            {t("complain.reply_document")} :
                                        </p>
                                        <div className="grid grid-cols-1 xsm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 xxl:grid-cols-6 gap-2">
                                            {complainData?.replyDocuments.map((attachment: any, idx: number) => {
                                                const imageTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
                                                const videoTypes = [
                                                    "video/mp4",
                                                    "video/mov",
                                                    "video/avi",
                                                    "video/mkv",
                                                    "video/webm",
                                                    "video/quicktime",
                                                    "video/x-msvideo",
                                                ];
                                                const isImageFile = imageTypes.includes(attachment.fileType);
                                                const isVideoFile = videoTypes.includes(attachment.fileType);

                                                return (
                                                    <div
                                                        key={idx}
                                                        className="border border-border p-3 rounded-lg bg-background flex items-center justify-center max-h-[200px]"
                                                    >
                                                        {isImageFile ? (
                                                            <Image
                                                                onClick={() => handleMediaClick(complainData.replyDocuments, idx)}
                                                                src={`${BASE_URL}/${attachment.fileUrl}`}
                                                                alt="media"
                                                                height={180}
                                                                width={180}
                                                                className="object-cover cursor-pointer max-h-[180px]"
                                                            />
                                                        ) : isVideoFile ? (
                                                            <div className="rounded-md size-full">
                                                                <video
                                                                    onClick={() => handleMediaClick(complainData.replyDocuments, idx)}
                                                                    className="object-cover w-full h-full cursor-pointer"
                                                                    controls
                                                                >
                                                                    <source src={`${BASE_URL}/${attachment.fileUrl}`} />
                                                                </video>
                                                            </div>
                                                        ) : (
                                                            <div
                                                                className="w-full h-[140px] flex flex-col items-center justify-center cursor-pointer"
                                                                onClick={() => handleMediaClick(complainData.replyDocuments, idx)}
                                                            >
                                                                <IconPdf className="w-[40%]" />
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>
                {mediaPreviewModal && (
                    <SwiperSupportImagePreviewModal
                        modalOpen={mediaPreviewModal}
                        modelClose={handleMediaModalClose}
                        mediaItems={mediaItems}
                        initialIndex={initialMediaIndex}
                    />
                )}
                {openReplyModal && (
                    <ComplainReplayModal
                        open={openReplyModal}
                        close={handleReplayModalClose}
                        editData={editReplyData}
                        t={t}
                    />
                )}
            </div>
        </>
    );
};

export default ComplainDetails;
