"use client";

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { notificationList, readNotification } from "@/actions/notificationAction";
import NotificationViewModal from "@/modals/notificationViewModal";
import { AnnouncementViewModal } from "@/modals/AnnouncementViewModal";
import { SocketContext } from "@/context/SocketProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import NotificationDescription from "@/components/common/NotificationDescription";

interface AnnouncementNavbarBannerProps {
    t: (key: string) => string;
    lng: string;
}

/** Returns true if a notification is announcement-related (unread) */
function isAnnouncementNotif(n: any): boolean {
    if (!n || n.isRead) return false;
    const msg = String(n.message ?? "").toLowerCase();
    // Match backend message pattern for announcements
    if (msg.includes("announcement") || msg.includes("posted a new")) return true;
    // Also match by notificationType if known
    const type = Number(n.notificationType ?? n.type ?? NaN);
    if (!isNaN(type) && type === 47) return true;
    return false;
}

const AnnouncementNavbarBanner = ({ t, lng }: AnnouncementNavbarBannerProps) => {
    const [notification, setNotification] = useState<any | null>(null);
    const [announcementObj, setAnnouncementObj] = useState<any | null>(null);
    const [visible, setVisible] = useState(false);
    const [openModal, setOpenModal] = useState(false);
    const [openAnnouncementModal, setOpenAnnouncementModal] = useState(false);
    const lastSeenIdRef = useRef<string | null>(null);
    const socketReceivedRef = useRef(false);

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const userId: string = adminData?._id || adminData?.id || "";
    const { notificationData, announcementData } = useContext(SocketContext);

    // ── Fallback: fetch latest notifications, pick first unread announcement ──
    const fetchLatest = useCallback(async () => {
        if (!userId) return;
        try {
            const res = await notificationList({ page: 1, limit: 20 });
            if (res?.status === 2 || !res?.data?.length) {
                setNotification(null);
                setVisible(false);
                return;
            }
            const unread = (res.data as any[]).find(isAnnouncementNotif);
            if (unread) {
                // Check if this announcement was already shown/processed via socket in a previous session
                const notifAnnId = unread.announcementId || unread.announcement?._id;
                if (notifAnnId) {
                    const sessionProcessed = sessionStorage.getItem(`processed_ann_${notifAnnId}`);
                    if (sessionProcessed) {
                        setVisible(false);
                        return;
                    }
                }

                lastSeenIdRef.current = unread._id;
                setNotification(unread);
                setAnnouncementObj(null);
                setVisible(true);
            } else {
                setNotification(null);
                setVisible(false);
            }
        } catch {
            setVisible(false);
        }
    }, [userId]);

    // On mount: wait 3s for socket; if nothing came, fall back to API
    useEffect(() => {
        if (!userId) return;
        const timer = setTimeout(() => {
            if (!socketReceivedRef.current) {
                fetchLatest();
            }
        }, 3000);
        return () => clearTimeout(timer);
    }, [userId, fetchLatest]);

    // ── Socket: notification arrives → check if announcement → show ───────────
    useEffect(() => {
        if (!notificationData?._id) return;
        if (lastSeenIdRef.current === notificationData._id) return;

        // Always mark socket as received so fallback timer does not fire
        socketReceivedRef.current = true;

        if (isAnnouncementNotif(notificationData)) {
            // Check if this announcement was already marked as processed
            const notifAnnId = notificationData.announcementId || notificationData.announcement?._id;
            if (notifAnnId) {
                const sessionProcessed = sessionStorage.getItem(`processed_ann_${notifAnnId}`);
                if (sessionProcessed) {
                    return;
                }
            }

            // If we are currently showing a real-time socket announcement, ignore duplicate notifications for announcements
            if (announcementObj) {
                if (notifAnnId && String(notifAnnId) === String(announcementObj._id)) {
                    return;
                }
            }

            lastSeenIdRef.current = notificationData._id;
            setNotification(notificationData);
            setAnnouncementObj(null);
            setVisible(true);
        }
        // Non-announcement socket: banner stays as-is (don't hide existing)
    }, [notificationData, announcementObj]);

    // ── Socket: announcementUpdate arrives ──────────────────────────────────
    useEffect(() => {
        if (!announcementData) return;
        socketReceivedRef.current = true;
        const { action, data } = announcementData;

        if (action === "created" || action === "updated") {
            // Check if already processed in this tab session
            if (data?._id && sessionStorage.getItem(`processed_ann_${data._id}`)) {
                return;
            }
            setAnnouncementObj(data);
            setNotification(null);
            setVisible(true);
        } else if (action === "deleted" || action === "statusChanged") {
            setVisible(false);
            setAnnouncementObj(null);
            setNotification(null);
            if (data?._id) {
                sessionStorage.removeItem(`processed_ann_${data._id}`);
            }
        }
    }, [announcementData]);

    // ── Handlers ──────────────────────────────────────────────────────────────
    const handleClick = () => {
        if (announcementObj) {
            if (announcementObj._id) {
                sessionStorage.setItem(`processed_ann_${announcementObj._id}`, "true");
            }
            setOpenAnnouncementModal(true);
        } else if (notification) {
            const notifAnnId = notification.announcementId || notification.announcement?._id;
            if (notifAnnId) {
                sessionStorage.setItem(`processed_ann_${notifAnnId}`, "true");
            }
            readNotification(notification._id).catch(() => {});
            setOpenModal(true);
        }
    };

    const handleModalClose = () => {
        setOpenModal(false);
        setVisible(false);
        setNotification(null);
    };

    const handleAnnouncementModalClose = () => {
        setOpenAnnouncementModal(false);
        setVisible(false);
        setAnnouncementObj(null);
    };

    const handleDismiss = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (announcementObj && announcementObj._id) {
            sessionStorage.setItem(`processed_ann_${announcementObj._id}`, "true");
        }
        if (notification) {
            const notifAnnId = notification.announcementId || notification.announcement?._id;
            if (notifAnnId) {
                sessionStorage.setItem(`processed_ann_${notifAnnId}`, "true");
            }
            if (notification._id) {
                readNotification(notification._id).catch(() => {});
            }
        }
        setVisible(false);
        setNotification(null);
        setAnnouncementObj(null);
    };

    if (!visible || (!notification && !announcementObj)) return null;

    const displayTitle = announcementObj 
        ? (announcementObj.title?.[lng] || announcementObj.title?.en || announcementObj.title || "")
        : "";

    return (
        <>
            <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-600/40 rounded-full px-3 h-8">
                <button
                    type="button"
                    onClick={handleClick}
                    className="flex items-center gap-1.5 max-w-[240px] sm:max-w-xs cursor-pointer hover:opacity-75 transition-opacity"
                >
                    <span className="text-sm font-semibold text-amber-700 dark:text-amber-300 shrink-0 leading-none">
                        📢 {t("announcement.announcement") || "Announcement"}:
                    </span>
                    <span className="text-sm text-amber-600 dark:text-amber-300/80 truncate leading-none">
                        {announcementObj ? (
                            displayTitle
                        ) : (
                            <NotificationDescription
                                notification={notification}
                                userType={adminData?.userType}
                            />
                        )}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={handleDismiss}
                    className="ml-1 shrink-0 flex items-center justify-center w-4 h-4 rounded-full text-amber-500 hover:bg-amber-200 dark:hover:bg-amber-700 transition-colors"
                    aria-label="Dismiss"
                >
                    <X className="w-3 h-3" />
                </button>
            </div>

            <NotificationViewModal
                open={openModal}
                close={handleModalClose}
                notificationData={notification}
                t={t}
            />

            {announcementObj && (
                <AnnouncementViewModal
                    open={openAnnouncementModal}
                    close={handleAnnouncementModalClose}
                    announcement={announcementObj}
                    t={t}
                />
            )}
        </>
    );
};

export default AnnouncementNavbarBanner;
