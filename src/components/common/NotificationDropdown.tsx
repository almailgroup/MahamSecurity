"use client";

import { useContext, useEffect, useMemo, useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { NotificationSkeleton } from "./NotificationDropdownSkeleton";
import { useQuery, useQueryClient } from "react-query";
import { notificationList, readNotification } from "@/actions/notificationAction";
import { handleApiError } from "@/lib/validation";
import moment from "moment";
import NotificationDescription from "./NotificationDescription";
import NotificationViewModal from "@/modals/notificationViewModal";
import { toast } from "react-toastify";
import { useRouter } from "next/navigation";
import { SocketContext } from "@/context/SocketProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatLocalizedNumber } from "@/utils/numeralUtils";
import { isRtlLanguage } from "@/i18n/settings";

export function formatTime(dateString: string) {
  const date = new Date(dateString);
  return moment(date).format("h:mm A");
}

const NotificationDropdown = ({ t, lng, webUser }: { t: TranslationFunction; webUser: string; lng: string }) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [openViewModal, setOpenViewModal] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<any | null>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const useStore = useAuthStore();
  const { adminData } = useStore();

  const { notificationCount, connected } = useContext(SocketContext);
  const queryClient = useQueryClient();
  const router = useRouter();

  const {
    data: notifications,
    isFetching: isNotificationsLoading,
    refetch,
  } = useQuery(
    ["notifications", currentPage, limit, isDropdownOpen],
    async () => {
      const response = await notificationList({ page: currentPage, limit });
      if (response?.status === 2) {
        handleApiError(response);
      }
      setTotal(response.meta.total);
      return response.data || [];
    },
    {
      enabled: isDropdownOpen,
      refetchOnWindowFocus: false,
    }
  );

  const markNotificationAsRead = async (notificationId: string) => {
    try {
      await readNotification(notificationId);
      // queryClient.invalidateQueries(["notifications"])
    } catch (error) {
      toast.error(t("notification.mark_read_failed"));
    }
  };

  const groupedNotifications = useMemo(() => {
    const groups: Record<string, any[]> = {};
    notifications?.forEach((notification: any) => {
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
  }, [notifications, t]);

  const handleNotificationClick = (notification: (typeof notifications)[0]) => {
    setIsDropdownOpen(false);
    setOpenViewModal(true);
    setSelectedNotification(notification);
    markNotificationAsRead(notification?._id);
  };

  const handleViewAll = () => {
    setIsDropdownOpen(false);
    router.push(`/${lng}/${webUser}/notification`);
  };

  const handleViewModalClose = () => {
    setOpenViewModal(false);
    setSelectedNotification(null);
  };

  useEffect(() => {
    if (isDropdownOpen && connected) {
      refetch();
    }
  }, [isDropdownOpen, notificationCount, connected]);

  return (
    <>
      <DropdownMenu open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
        <DropdownMenuTrigger asChild>
          <Button variant="lightSecondary" className="relative flex-shrink-0 size-8 border-border rounded-full p-0">
            <Bell className="size-[18px]" />
            {connected && notificationCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] size-4 font-bold rounded-full flex items-center justify-center px-0.5">
                {notificationCount > 99
                  ? `${formatLocalizedNumber(99, lng)}${lng === "ar" ? "＋" : "+"}`
                  : formatLocalizedNumber(notificationCount ?? 0, lng)}
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-[320px] dark:border dark:border-gray-500 dark:shadow-lg dark:shadow-black/50" align={isRtlLanguage(lng) ? "start" : "end"}>
          <DropdownMenuLabel>{t("notification.title")}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {isNotificationsLoading ? (
            <NotificationSkeleton />
          ) : (
            <>
              <DropdownMenuGroup className="p-2 space-y-4 max-h-[360px] overflow-y-auto theme-scrollbar">
                {Object.entries(groupedNotifications).map(([group, groupNotifications]) => (
                  <div key={group} className="mb-4">
                    <h4 className="text-xs mb-3 font-medium rtl:text-right">{group}</h4>
                    <ul className="space-y-2">
                      {groupNotifications.map((notification) => (
                        <li
                          key={notification._id}
                          onClick={() => handleNotificationClick(notification)}
                          className="cursor-pointer"
                        >
                          <div
                            className={`flex items-start gap-2 rtl:flex-row-reverse ${!notification.isRead ? "bg-black/5 dark:bg-white/5" : ""
                              } p-2 rounded-lg border overflow-hidden hover:bg-muted/50 dark:hover:bg-muted/20 transition-colors`}
                          >
                            <Avatar className="w-8 h-8">
                              <AvatarImage
                                src={notification.sender
                                  ? (notification.sender.profileImage ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${notification.sender.profileImage}` : undefined)
                                  : '/assets/images/maham-logo.png'}
                                alt={`${notification.sender?.name || "MAHAM"}`}
                              />
                              <AvatarFallback className="bg-card border border-primary/20">
                                {notification.sender?.name?.charAt(0).toUpperCase() || "M"}
                                {notification.sender?.name?.charAt(1).toUpperCase() || "A"}
                              </AvatarFallback>
                            </Avatar>
                            <div className="overflow-hidden flex-1">
                              <h5
                                className="text-xs mb-1 leading-[1.6] truncate rtl:!text-right"
                                dir={isRtlLanguage(lng) ? "rtl" : "ltr"}
                              >
                                <NotificationDescription
                                  notification={notification}
                                  userType={adminData?.userType}
                                />
                              </h5>
                              <h6 className="text-[10px] text-muted-foreground rtl:text-end">
                                {formatTime(notification.createdAt)}
                              </h6>
                            </div>
                            {!notification.isRead && (
                              <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0 mt-1" />
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </DropdownMenuGroup>
              {notifications?.length > 0 ? (
                <Button
                  size="sm"
                  variant="link"
                  className="flex mx-auto mt-1 mb-2 text-xs dark:text-white/80"
                  onClick={handleViewAll}
                >
                  {t("notification.view_all")}
                </Button>
              ) : (
                <div className="flex items-center justify-center h-32 text-muted-foreground">
                  {t("notification.no_data")}
                </div>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <NotificationViewModal
        open={openViewModal}
        close={handleViewModalClose}
        notificationData={selectedNotification}
        t={t}
      />
    </>
  );
};

export default NotificationDropdown;
