"use client";
import {
    deleteAllNotification,
    deleteNotification,
    notificationList,
    readAllNotification,
    readNotification,
} from "@/actions/notificationAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { handleApiError } from "@/lib/validation";
import { BellOff, Clock, Trash2 } from "lucide-react";
import { useContext, useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import NotificationDescription from "../NotificationDescription";
import { formatTime } from "../NotificationDropdown";
import moment from "moment";
import NotificationViewModal from "@/modals/notificationViewModal";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import NotificationListSkeleton from "./NotificationListSkeleton";
import { SocketContext } from "@/context/SocketProvider";
import { useAuthStore } from "@/hooks/useAuthStore";

const NotificationList = ({ t }: { t: (key: string) => string }) => {
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(50);
    const [totalNotifications, setTotalNotifications] = useState<number>(0);
    const [openViewModal, setOpenViewModal] = useState(false);
    const [selectedNotification, setSelectedNotification] = useState<any | null>({});
    const [clickNextPage, setClickNextPage] = useState(true);
    const [notificationAllData, setNotificationAllData] = useState<any[]>([]);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { setNotificationCount, notificationData, connected } = useContext(SocketContext);

    useEffect(() => {
        if (!connected) return;
        if (notificationData?.type) {
            setNotificationAllData((prev) => {
                const safePrev = Array.isArray(prev) ? prev : [];
                const { type, data } = notificationData;
                let updated = [...safePrev];
                switch (type) {
                    case "new":
                        if (!updated.some((n) => n._id === data._id)) {
                            updated = [data, ...updated];
                            // setNotificationCount((count: number) => count + 1);
                        }
                        break;
                    case "read":
                        updated = updated.map((n) => {
                            if (n._id === data._id && !n.isRead) {
                                return { ...n, isRead: true };
                            }
                            return n;
                        });
                        break;
                    case "readAll":
                        updated = updated.map((n) => ({ ...n, isRead: true }));
                        break;
                    case "delete":
                        updated = updated.filter((n) => n._id !== data._id);
                        break;
                    case "deleteAll":
                        updated = [];
                        break;
                }

                return updated;
            });
        }
    }, [notificationData, connected]);

    const handleViewModalClose = () => {
        setOpenViewModal(false);
    };

    const handleNotificationClick = (notification: (typeof notifications)[0]) => {
        setOpenViewModal(true);
        setSelectedNotification(notification);
        !notification.isRead && markNotificationAsRead(notification?._id);
    };

    const markNotificationAsRead = async (notificationId: string) => {
        try {
            await readNotification(notificationId);
            setNotificationAllData((prev) => prev.map((n) => (n._id === notificationId ? { ...n, isRead: true } : n)));

            if (!connected) setNotificationCount((count: number) => Math.max(0, count - 1));
        } catch (error) {
            toast.error(t("notification.mark_read_failed"));
        }
    };

    const { data: notifications, isFetching: isNotificationsLoading } = useQuery(
        ["notification-list", currentPage, limit],
        async () => {
            const response = await notificationList({ page: currentPage, limit });
            if (response?.status == 2) handleApiError(response);
            const pageData = Array.isArray(response?.data) ? response.data : [];
            setNotificationAllData((prev) => {
                const safePrev = Array.isArray(prev) ? prev : [];
                if (currentPage === 1) return pageData;
                const mergedArray = [...safePrev, ...pageData];
                const uniqueNotifications = Array.from(
                    new Map(mergedArray.map((item) => [item._id.toString(), item])).values()
                );
                return uniqueNotifications;
            });
            setTotalNotifications(response?.meta?.total ?? 0);
            return pageData;
        },
        { enabled: true, refetchOnWindowFocus: false }
    );

    const groupedNotifications = useMemo(() => {
        const groups: Record<string, any[]> = {};
        (notificationAllData ?? []).forEach((notification: any) => {
            const groupKey = moment(notification.createdAt).calendar(null, {
                sameDay: `[${t("notification.group.today")}]`,
                nextDay: `[${t("notification.group.tomorrow")}]`,
                lastDay: `[${t("notification.group.yesterday")}]`,
                lastWeek: `[${t("notification.group.last_week")}]`,
                sameElse: "MMMM D, YYYY",
            });
            if (!groups[groupKey]) {
                groups[groupKey] = [];
            }
            groups[groupKey].push(notification);
        });
        return groups;
    }, [notificationAllData, t]);

    const handleDelete = async (data: any) => {
        const confirmed = await Swal.fire({
            title: t("notification.delete_confirm_title"),
            text: t("notification.delete_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteNotification(data._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error.error || t("notification.delete_failed"), "error");
                    } else {
                        Swal.fire(t("common.success"), t("notification.delete_success"), "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("notification.delete_failed"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            setNotificationAllData((prev) =>
                prev.filter((n) => {
                    if (n._id === data._id && !n.isRead) {
                        if (!connected) setNotificationCount((count: number) => Math.max(0, count - 1));
                    }
                    return n._id !== data._id;
                })
            );
            setTotalNotifications((prev) => prev - 1);
        }
    };

    const handleDeleteAll = async () => {
        const confirmed = await Swal.fire({
            title: t("notification.delete_all_confirm_title"),
            text: t("notification.delete_all_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteAllNotification();
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error.error || t("notification.delete_all_failed"), "error");
                    } else {
                        Swal.fire(t("common.success"), t("notification.delete_all_success"), "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("notification.delete_all_failed"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            setNotificationAllData([]);
            setTotalNotifications(0);
            if (!connected) setNotificationCount(0);
        }
    };

    const handleReadAll = async () => {
        const confirmed = await Swal.fire({
            title: t("notification.read_all_confirm_title"),
            text: t("notification.read_all_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await readAllNotification();
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error.error || t("notification.read_all_failed"), "error");
                    } else {
                        Swal.fire(t("common.success"), t("notification.read_all_success"), "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("notification.read_all_failed"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            setNotificationAllData((prev) => prev.map((n) => ({ ...n, isRead: true })));
            if (!connected) setNotificationCount(0);
        }
    };

    const handleNext = () => {
        setClickNextPage(true);
        setCurrentPage(currentPage + 1);
    };

    return (
        <>
            <Card>
                {notificationAllData?.length > 0 && (
                    <CardHeader className="flex-row items-center justify-end pb-2 xl:pb-2 gap-3">
                        <Button size="sm" variant="lightPrimary" onClick={handleReadAll}>
                            {t("notification.read_all")}
                        </Button>
                        <Button size="sm" variant="lightDanger" onClick={handleDeleteAll}>
                            {t("notification.delete_all")}
                        </Button>
                    </CardHeader>
                )}
                {notificationAllData?.length === 0 && !isNotificationsLoading ? (
                    <div className="h-[calc(85vh-50px)] flex items-center justify-center p-4">
                        <div className="flex items-center justify-center flex-col gap-4">
                            <BellOff className="w-10 h-10 text-gray-500 mb-4" />
                            <h3 className="text-xl font-semibold">{t("notification.no_notifications")}</h3>
                        </div>
                    </div>
                ) : (
                    <CardContent className="grid grid-cols-1 gap-x-6 gap-y-4">
                        {Object.entries(groupedNotifications).map(([groupLabel, notifications]) => (
                            <div key={groupLabel} className="space-y-2">
                                <p className="text-sm font-semibold text-primary">{groupLabel}</p>
                                <div className="grid md:grid-cols-2 gap-x-6 gap-y-3">
                                    {notifications.map((notification: any, index: number) => (
                                        <Card
                                            key={index}
                                            className={`${!notification.isRead ? "bg-primary/10" : ""
                                                } dark:border-white/10 p-3 cursor-pointer min-w-0 overflow-hidden`}
                                            onClick={() => handleNotificationClick(notification)}
                                        >
                                            <CardContent className="p-0 xl:p-0 min-w-0 overflow-hidden">
                                                <div className="flex min-w-0 items-start justify-between gap-4">
                                                    <div className="flex min-w-0 flex-1 items-start gap-4 overflow-hidden">
                                                        <Avatar className="w-8 h-8 shrink-0">
                                                            <AvatarImage
                                                                src={notification?.sender 
                                                                    ? (notification.sender.profileImage ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${notification.sender.profileImage}` : undefined)
                                                                    : '/assets/images/maham-logo.png'}
                                                                alt={`${notification?.sender?.name || 'MAHAM'}`}
                                                            />
                                                            <AvatarFallback className="bg-card border border-primary/20">
                                                                {(notification?.sender?.name || 'M').charAt(0).toUpperCase()}
                                                                {(notification?.sender?.name || 'A').charAt(1).toUpperCase()}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="flex min-w-0 flex-1 flex-col gap-1.5 overflow-hidden">
                                                            <TableTruncatedCell
                                                                value={notification?.sender?.name || "MAHAM"}
                                                                className="font-medium text-base"
                                                            />
                                                            <p className="min-w-0 truncate text-secondary/80 dark:text-white/70 [overflow-wrap:anywhere]">
                                                                <NotificationDescription
                                                                    notification={notification}
                                                                    userType={adminData?.userType}
                                                                />
                                                            </p>
                                                            <p className="text-sm flex items-center gap-2 min-w-0">
                                                                <Clock size={17} className="shrink-0 text-secondary/50 dark:text-primary/50" />
                                                                {formatTime(notification.createdAt)}{" "}
                                                                <span className="text-secondary/50 dark:text-primary/50 truncate">
                                                                    {moment(notification.createdAt).format("MMMM D, YYYY")}
                                                                </span>
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="shrink-0">
                                                        <Button
                                                            className="p-0 size-8 hover:bg-red-600/90 hover:text-white"
                                                            variant="lightDanger"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleDelete(notification);
                                                            }}
                                                        >
                                                            <Trash2 size={20} />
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
                {isNotificationsLoading && clickNextPage ? (
                    <>
                        <NotificationListSkeleton />
                        <NotificationListSkeleton />
                        <NotificationListSkeleton />
                        <NotificationListSkeleton />
                        <NotificationListSkeleton />
                    </>
                ) : (
                    notificationAllData?.length > 0 &&
                    notificationAllData?.length < totalNotifications && (
                        <div className="flex items-center justify-end space-x-2 py-4">
                            <Button size="sm" variant="link" className="flex mx-auto mt-1 mb-2 text-xs" onClick={handleNext}>
                                {t("common.view_more")}
                            </Button>
                        </div>
                    )
                )}
            </Card>
            <NotificationViewModal
                open={openViewModal}
                close={handleViewModalClose}
                notificationData={selectedNotification}
                t={t}
            />
        </>
    );
};

export default NotificationList;
