"use client";
import { deleteAllNotification, deleteNotification, notificationList, readAllNotification, readNotification } from "@/actions/notificationAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { handleApiError } from "@/lib/validation";
import { BellOff, Clock, MessageSquareMore, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import NotificationDescription from "../NotificationDescription";
import { formatTime } from "../NotificationDropdown";
import moment from "moment";
import NotificationViewModal from "@/modals/notificationViewModal";
import { toast } from "react-toastify";
import Swal from "sweetalert2";

const NotificationList = ({ t }: { t: (key: string) => string }) => {
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(50)
    const [totalNotifications, setTotalNotifications] = useState<number>(0);
    const [openViewModal, setOpenViewModal] = useState(false)
    const [selectedNotification, setSelectedNotification] = useState<any | null>({})
    const [clickNextPage, setClickNextPage] = useState(true);
    const [notificationAllData, setNotificationAllData] = useState<any[]>([]);
    const queryClient = useQueryClient();

    const handleViewModalClose = () => {
        setOpenViewModal(false)
        setTimeout(() => {
            setSelectedNotification(null)
        }, 1000)
    }

    const handleNotificationClick = (notification: (typeof notifications)[0]) => {
        setOpenViewModal(true)
        setSelectedNotification(notification)
        markNotificationAsRead(notification?._id)
    }

    const markNotificationAsRead = async (notificationId: string) => {
        try {
            const data = await readNotification(
                notificationId
            );
            queryClient.invalidateQueries(["notifications"]);
        } catch (error) {
            toast.error("Failed to mark notification as read");
        }
    };

    const {
        data: notifications,
        isFetching: isNotificationsLoading,
        refetch,
    } = useQuery(
        ["notifications", currentPage, limit],
        async () => {
            const response = await notificationList({
                page: currentPage,
                limit: limit,
            });
            if (response?.status == 2) {
                handleApiError(response)
            }
            setNotificationAllData((prev) => {
                if (currentPage === 1) {
                    return response?.data;
                }
                const mergedArray = [...prev, ...response?.data];
                const uniqueNotifications = Array.from(
                    new Map(
                        mergedArray.map((item) => [item._id.toString(), item])
                    ).values()
                );
                return uniqueNotifications;
            });
            setTotalNotifications(response.meta.total);
            return response.data || [];
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const groupedNotifications = useMemo(() => {
        const groups: Record<string, any[]> = {};
        notificationAllData?.forEach((notification: any) => {
            const groupKey = moment(notification.createdAt).calendar(null, {
                sameDay: "[Today]",
                nextDay: "[Tomorrow]",
                lastDay: "[Yesterday]",
                lastWeek: "[Last Week]",
                sameElse: "MMMM D, YYYY",
            });
            if (!groups[groupKey]) {
                groups[groupKey] = [];
            }
            groups[groupKey].push(notification);
        });
        return groups;
    }, [notificationAllData]);
    console.log({ groupedNotifications });

    const handleDelete = async (data: any) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Do you want to delete notification?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteNotification(data._id);
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to delete task", "error");
                    } else {
                        Swal.fire(
                            "Success",
                            `Notification deleted successfully`,
                            "success"
                        );
                        return true
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete task", "error")
                    return false
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    const handleDeleteAll = async () => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Do you want to delete all notification?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteAllNotification();
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to delete task", "error");
                    } else {
                        Swal.fire(
                            "Success",
                            `Notification deleted successfully`,
                            "success"
                        );
                        return true
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete task", "error")
                    return false
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    const handleReadAll = async () => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Do you want to read all notification?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await readAllNotification();
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to delete task", "error");
                    } else {
                        Swal.fire(
                            "Success",
                            `Notification deleted successfully`,
                            "success"
                        );
                        return true
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete task", "error")
                    return false
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    const handleNext = () => {
        setClickNextPage(true);
        setCurrentPage(currentPage + 1);
    };

    return (
        <>
                <Card>
            {notificationAllData?.length > 0 ? (
                <>
                    <CardHeader className="flex-row items-center justify-end pb-0 xl:pb-0 gap-3">
                        <Button size="sm" variant="lightPrimary" onClick={handleReadAll}>
                            Read All
                        </Button>
                        <Button size="sm" variant="lightDanger" onClick={handleDeleteAll}>
                            Delete All
                        </Button>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 gap-x-6 gap-y-4">
                        {Object.entries(groupedNotifications).map(([groupLabel, notifications]) => (
                            <div key={groupLabel} className="space-y-2">
                                <p className="text-sm font-semibold text-primary">{groupLabel}</p>
                                <div className="grid md:grid-cols-2 gap-x-6 gap-y-3">
                                    {notifications.map((notification: any, index: number) => (
                                        <Card
                                            key={index}
                                            className={`${!notification.isRead ? "bg-primary/10" : ""} dark:border-white/10 p-3 cursor-pointer`}
                                        >
                                            <CardContent className="p-0 xl:p-0">
                                                <div className="flex items-start justify-between gap-4">
                                                    <div
                                                        className="flex items-start gap-4"
                                                        onClick={() => handleNotificationClick(notification)}
                                                    >
                                                        <Avatar className="w-8 h-8">
                                                            <AvatarImage
                                                                src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${notification.sender.profileImage}`}
                                                                alt={`${notification.sender.name}`}
                                                            />
                                                            <AvatarFallback className="bg-card border border-primary/20">
                                                                {notification.sender.name?.charAt(0).toUpperCase()}
                                                                {notification.sender.name?.charAt(1).toUpperCase()}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="flex flex-col gap-1.5">
                                                            <p className="font-medium text-base">{notification.sender.name}</p>
                                                            <p className="flex items-center gap-2 text-secondary/80 dark:text-white/70">
                                                                <MessageSquareMore size={18} className="text-primary" />{" "}
                                                                <NotificationDescription notification={notification} />
                                                            </p>
                                                            <p className="text-sm flex items-center gap-2">
                                                                <Clock
                                                                    size={17}
                                                                    className="text-secondary/50 dark:text-primary/50"
                                                                />
                                                                {formatTime(notification.createdAt)}{" "}
                                                                <span className="text-secondary/50 dark:text-primary/50">
                                                                    {moment(notification.createdAt).format("MMMM D, YYYY")}
                                                                </span>
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <Button
                                                            className="p-0 size-8 hover:bg-red-600/90 hover:text-white"
                                                            variant="lightDanger"
                                                            onClick={() => handleDelete(notification)}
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
                    {notificationAllData?.length < totalNotifications && (
                        <div className="flex items-center justify-end space-x-2 py-4">
                            <Button
                                size="sm"
                                variant="link"
                                className="flex mx-auto mt-1 mb-2 text-xs"
                                onClick={handleNext}
                            >
                                View More
                            </Button>
                        </div>
                    )}
                    </>
                ) : !isNotificationsLoading ? (
                    <div className="h-[calc(85vh-50px)] flex items-center justify-center p-4">
                        <div className="flex items-center justify-center flex-col gap-4">
                            <BellOff className="w-10 h-10 text-gray-500 mb-4" />
                            <h3 className="text-xl font-semibold">No notifications available.</h3>
                        </div>
                    </div>
                ) : null}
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
