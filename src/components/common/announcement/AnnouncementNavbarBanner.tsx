"use client";

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { getAnnouncementList } from "@/actions/announcementAction";
import { AnnouncementViewModal } from "@/modals/AnnouncementViewModal";
import { SocketContext } from "@/context/SocketProvider";
import { useAuthStore } from "@/hooks/useAuthStore";

// ── localStorage seen-once helpers ───────────────────────────────────────────
function getSeenKey(userId: string) {
    return `seen_announcement_${userId}`;
}
function getSeenId(userId: string): string | null {
    try { return localStorage.getItem(getSeenKey(userId)); } catch { return null; }
}
function markSeen(userId: string, id: string) {
    try { localStorage.setItem(getSeenKey(userId), id); } catch { /* ignore */ }
}

// ── Localized title helper ────────────────────────────────────────────────────
function getTitle(announcement: any, lng: string): string {
    const raw = announcement?.title;
    if (!raw) return "Announcement";
    if (typeof raw === "string") return raw;
    if (typeof raw === "object") {
        return raw[lng] || raw.en || raw.hi || raw.ar || raw.ur || "Announcement";
    }
    return "Announcement";
}

interface AnnouncementNavbarBannerProps {
    t: (key: string) => string;
    lng: string;
}

const AnnouncementNavbarBanner = ({ t, lng }: AnnouncementNavbarBannerProps) => {
    const [announcement, setAnnouncement] = useState<any | null>(null);
    const [visible, setVisible] = useState(false);
    const [openModal, setOpenModal] = useState(false);
    const prevAnnouncementDataRef = useRef<any>(null);

    // ── Auth — ALL hooks must be called before any conditional return ─────────
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const userId: string = adminData?._id || adminData?.id || "";
    const { announcementData, connected } = useContext(SocketContext);

    // All users (including admin/company/supervisor) see their "assigned" list
    // so that announcements assigned to them appear in the banner
    const listType = "assigned";

    // ── Initial fetch from API ────────────────────────────────────────────────
    const fetchLatest = useCallback(async () => {
        if (!userId) return;
        try {
            const res = await getAnnouncementList({ page: 1, limit: 1, type: listType });
            if (res?.status === 2 || !res?.data?.length) {
                setAnnouncement(null);
                setVisible(false);
                return;
            }
            const latest = res.data[0];
            if (getSeenId(userId) !== latest._id) {
                setAnnouncement(latest);
                setVisible(true);
            } else {
                setAnnouncement(null);
                setVisible(false);
            }
        } catch {
            setVisible(false);
        }
    }, [userId, listType]);

    // Run once on mount
    useEffect(() => {
        if (userId) fetchLatest();
    }, [userId, fetchLatest]);

    // ── React to socket announcementUpdate ────────────────────────────────────
    // Backend fires: { action: "created"|"updated"|"deleted", data: { _id, title, ... } }
    // Same pattern as NotificationList reacts to notificationData
    useEffect(() => {
        if (!connected || !announcementData) return;
        if (announcementData === prevAnnouncementDataRef.current) return;
        prevAnnouncementDataRef.current = announcementData;

        const action = announcementData?.action as string | undefined;
        const data = announcementData?.data ?? announcementData; // support both shapes

        if (action === "deleted") {
            setAnnouncement((prev: any) => {
                if (prev && data?._id && prev._id === data._id) {
                    setVisible(false);
                    return null;
                }
                return prev;
            });
            return;
        }

        // "created" or "updated" — set directly from socket payload, no API call
        if (data?._id) {
            if (getSeenId(userId) !== data._id) {
                setAnnouncement(data);
                setVisible(true);
            }
        } else {
            // fallback: payload has no data, re-fetch
            fetchLatest();
        }
    }, [announcementData, connected, userId, fetchLatest]);

    // ── Handlers ─────────────────────────────────────────────────────────────
    const handleClick = () => {
        if (!announcement || !userId) return;
        setOpenModal(true);
    };

    const handleModalClose = () => {
        if (announcement && userId) markSeen(userId, announcement._id);
        setOpenModal(false);
        setVisible(false);
    };

    const handleDismiss = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (announcement && userId) markSeen(userId, announcement._id);
        setVisible(false);
    };

    // ── Render — ALL hooks above, conditional render below ───────────────────
    if (!visible || !announcement) return null;

    return (
        <>
            {/* ── Banner pill ─────────────────────────────────────────────── */}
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
                        {getTitle(announcement, lng)}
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

            <AnnouncementViewModal
                open={openModal}
                close={handleModalClose}
                announcement={announcement}
                t={t}
            />
        </>
    );
};

export default AnnouncementNavbarBanner;
