"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { handleApiError } from "@/lib/validation";
import { Clock, ShieldAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import moment from "moment";
import NotificationListSkeleton from "../notification/NotificationListSkeleton";
import { sosHistoryList, addSosResponse } from "@/actions/sosAction";
import { toast } from "react-toastify";
import { MessageCircle, Send } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

const formatTime = (date: Date) => {
    return moment(date).format("hh:mm A");
};

const getRoleString = (type: number) => {
    switch (type) {
        case UserType.ADMIN: return "Admin";
        case UserType.SUB_ADMIN: return "Sub Admin";
        case UserType.COMPANY: return "Company";
        case UserType.SUPERVISOR: return "Supervisor";
        case UserType.GUARD: return "Employee";
        case UserType.PATROLLING: return "Patrolling";
        case UserType.MAINTENANCE: return "Maintenance";
        case UserType.SITES: return "Site";
        default: return "";
    }
};

const getUserDisplayRole = (user: any) => {
    if (user?.roleName) {
        return user.roleName;
    }
    if (user?.userType === UserType.GUARD && user?.guardTypeTitle) {
        return user.guardTypeTitle;
    }
    return getRoleString(user?.userType);
};

const SosList = ({ t }: { t: (key: string) => string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(50);
    const [totalSos, setTotalSos] = useState<number>(0);
    const [clickNextPage, setClickNextPage] = useState(true);
    const [sosAllData, setSosAllData] = useState<any[]>([]);
    const [replyText, setReplyText] = useState<Record<string, string>>({});
    const [isSubmitting, setIsSubmitting] = useState<Record<string, boolean>>({});
    const queryClient = useQueryClient();

    const { data: sosAlerts, isFetching: isSosLoading } = useQuery(
        ["sos-history-list", currentPage, limit],
        async () => {
            const response = await sosHistoryList({ page: currentPage, limit });
            if (response?.status == 2) handleApiError(response);
            setSosAllData((prev) => {
                if (currentPage === 1) return response?.data || [];
                const mergedArray = [...prev, ...(response?.data || [])];
                const uniqueSos = Array.from(
                    new Map(mergedArray.map((item) => [item._id.toString(), item])).values()
                );
                return uniqueSos;
            });
            setTotalSos(response?.meta?.total || 0);
            setClickNextPage(false);
            return response?.data || [];
        },
        { enabled: true, refetchOnWindowFocus: false }
    );

    const groupedSos = useMemo(() => {
        const groups: Record<string, any[]> = {};
        sosAllData?.forEach((sosAlert: any) => {
            const groupKey = moment(sosAlert.createdAt).calendar(null, {
                sameDay: `[${t("sos.group.today")}]`,
                nextDay: `[${t("sos.group.tomorrow")}]`,
                lastDay: `[${t("sos.group.yesterday")}]`,
                lastWeek: `[${t("sos.group.last_week")}]`,
                sameElse: "MMMM D, YYYY",
            });
            if (!groups[groupKey]) {
                groups[groupKey] = [];
            }
            groups[groupKey].push(sosAlert);
        });
        return groups;
    }, [sosAllData, t]);

    const handleNext = () => {
        setClickNextPage(true);
        setCurrentPage(currentPage + 1);
    };

    const handleReplyChange = (sosId: string, text: string) => {
        setReplyText(prev => ({ ...prev, [sosId]: text }));
    };

    const handleReplySubmit = async (sosId: string) => {
        const text = replyText[sosId]?.trim();
        if (!text) return;

        setIsSubmitting(prev => ({ ...prev, [sosId]: true }));
        try {
            const response = await addSosResponse({ sosId, message: text });
            if (response.status === 2) {
                handleApiError(response);
            } else {
                toast.success(t("sos.response_added") || "Response added successfully");
                setReplyText(prev => ({ ...prev, [sosId]: "" }));
                queryClient.invalidateQueries("sos-history-list");

                // Optimistically update
                setSosAllData(prev => prev.map(s => {
                    if (s._id === sosId) {
                        return {
                            ...s,
                            responses: [...(s.responses || []), {
                                message: text,
                                createdAt: new Date(),
                                user: { name: t("sos.you") || "You" } // Simple optimistic placeholder
                            }]
                        };
                    }
                    return s;
                }));
            }
        } catch (error) {
            console.error(error);
            toast.error("Failed to add response");
        } finally {
            setIsSubmitting(prev => ({ ...prev, [sosId]: false }));
        }
    };

    return (
        <>
            <Card className="min-h-[calc(100vh-140px)]">
                {sosAllData.length === 0 && !isSosLoading ? (
                    <div className="h-[calc(85vh-50px)] flex items-center justify-center p-4">
                        <div className="flex items-center justify-center flex-col gap-4">
                            <ShieldAlert className="w-12 h-12 text-red-500 mb-4" />
                            <h3 className="text-xl font-semibold">{t("sos.no_sos_found")}</h3>
                        </div>
                    </div>
                ) : (
                    <CardContent className="grid grid-cols-1 gap-x-6 gap-y-4 pt-4">
                        {Object.entries(groupedSos).map(([groupLabel, alerts]) => (
                            <div key={groupLabel} className="space-y-2">
                                <p className="text-sm font-semibold text-primary">{groupLabel}</p>
                                <div className="grid md:grid-cols-2 gap-x-6 gap-y-3">
                                    {alerts.map((sos: any, index: number) => (
                                        <Card
                                            key={index}
                                            className="bg-red-500/10 border-red-500/20 dark:border-red-500/20 p-3"
                                        >
                                            <CardContent className="p-0 xl:p-0">
                                                <div className="flex items-start justify-between gap-4 w-full">
                                                    <div className="flex items-start gap-4 w-full">
                                                        <Avatar className="w-10 h-10 border border-red-500 shrink-0">
                                                            <AvatarImage
                                                                src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${sos?.sender?.profileImage}`}
                                                                alt={`${sos?.sender?.name}`}
                                                            />
                                                            <AvatarFallback className="bg-red-500/20 text-red-700 font-semibold">
                                                                {sos?.sender?.name?.charAt(0).toUpperCase()}
                                                                {sos?.sender?.name?.charAt(1).toUpperCase()}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                                                            <p className="font-semibold text-lg flex items-center gap-2 text-red-600 truncate">
                                                                {adminData?._id === sos?.sender?._id ? (
                                                                    `${sos?.sender?.name} (${t("sos.you") || "You"})`
                                                                ) : (
                                                                    `${sos?.sender?.name} ${sos?.sender?.userType ? `(${getUserDisplayRole(sos.sender)})` : ""}`
                                                                )}
                                                            </p>
                                                            <p className="line-clamp-2 text-secondary/90 dark:text-white/90 break-words">
                                                                {sos?.message || "Emergency SOS triggered!"}
                                                            </p>
                                                            {sos?.address?.fullAddress && (
                                                                <p className="text-sm font-medium mt-1 break-words">
                                                                    <span className="font-semibold">Address:</span> {sos.address.fullAddress}
                                                                </p>
                                                            )}
                                                            {sos?.location?.coordinates && sos.location.coordinates.length === 2 && (
                                                                <p className="text-xs font-medium text-red-500/80">
                                                                    Location Coordinates: [{sos.location.coordinates[1]}, {sos.location.coordinates[0]}]
                                                                </p>
                                                            )}
                                                            <p className="text-sm flex items-center gap-2 mt-1">
                                                                <Clock size={16} className="text-secondary/60 dark:text-primary/60" />
                                                                {formatTime(sos?.createdAt)}{" "}
                                                                <span className="text-secondary/50 dark:text-primary/50">
                                                                    {moment(sos?.createdAt).format("MMMM D, YYYY")}
                                                                </span>
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Responses Section */}
                                                <div className="mt-4 border-t border-red-500/20 pt-4">
                                                    {sos?.responses && sos.responses.length > 0 && (
                                                        <div className="space-y-3 mb-4 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                                                            {[...sos.responses].sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((reply: any, rIdx: number) => (
                                                                <div key={rIdx} className="flex items-start gap-3 bg-background/50 dark:bg-background/20 p-2.5 rounded-md">
                                                                    <Avatar className="w-8 h-8 shrink-0">
                                                                        {reply.user?.profileImage && (
                                                                            <AvatarImage
                                                                                src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${reply.user.profileImage}`}
                                                                                alt={`${reply.user.name}`}
                                                                            />
                                                                        )}
                                                                        <AvatarFallback className="text-xs bg-secondary/10">
                                                                            {reply.user?.name?.charAt(0).toUpperCase()}
                                                                        </AvatarFallback>
                                                                    </Avatar>
                                                                    <div className="flex-1 min-w-0">
                                                                        <div className="flex items-baseline justify-between gap-2">
                                                                            <p className="text-sm font-semibold truncate">
                                                                                {adminData?._id === reply.user?._id ? (
                                                                                    `${reply.user?.name} (${t("sos.you") || "You"})`
                                                                                ) : (
                                                                                    `${reply.user?.name} ${reply.user?.userType ? `(${getUserDisplayRole(reply.user)})` : ""}`
                                                                                )}
                                                                            </p>
                                                                            <p className="text-xs text-muted-foreground whitespace-nowrap">
                                                                                {moment(reply.createdAt).fromNow()}
                                                                            </p>
                                                                        </div>
                                                                        <p className="text-sm mt-0.5 text-secondary/90 dark:text-white/90 break-words">
                                                                            {reply.message}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* Response Input */}
                                                    <div className="flex items-center gap-2">
                                                        <Input
                                                            placeholder={t("sos.type_response") || "Type a response..."}
                                                            value={replyText[sos._id] || ""}
                                                            onChange={(e) => handleReplyChange(sos._id, e.target.value)}
                                                            className="w-full h-11 bg-background/50"
                                                            groupClassName="flex-1 w-full"
                                                            maxLength={255}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter' && replyText[sos._id]?.trim().length >= 2) handleReplySubmit(sos._id);
                                                            }}
                                                        />
                                                        <Button
                                                            size="sm"
                                                            onClick={() => handleReplySubmit(sos._id)}
                                                            disabled={!replyText[sos._id]?.trim() || replyText[sos._id].trim().length < 2 || isSubmitting[sos._id]}
                                                            className="h-11 px-4 shrink-0"
                                                        >
                                                            {isSubmitting[sos._id] ? (
                                                                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></span>
                                                            ) : (
                                                                <Send className="w-4 h-4" />
                                                            )}
                                                        </Button>
                                                    </div>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </CardContent>
                )}
                {isSosLoading && clickNextPage ? (
                    <div className="p-4 space-y-3">
                        <NotificationListSkeleton />
                        <NotificationListSkeleton />
                        <NotificationListSkeleton />
                    </div>
                ) : (
                    sosAllData?.length > 0 &&
                    sosAllData?.length < totalSos && (
                        <div className="flex items-center justify-end space-x-2 py-4">
                            <Button size="sm" variant="link" className="flex mx-auto mt-1 mb-2 text-xs" onClick={handleNext}>
                                {t("sos.view_more")}
                            </Button>
                        </div>
                    )
                )}
            </Card>
        </>
    );
};

export default SosList;
