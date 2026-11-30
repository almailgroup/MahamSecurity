export const SIDEBAR_PENDING_COUNTS_QUERY_KEY = "sidebar-pending-counts";

export const MANUAL_ENTRY_TAB_PENDING_COUNTS_QUERY_KEY =
    "manual-entry-tabs-pending-counts";

export const formatSidebarBadgeCount = (count?: number): string | null => {
    if (!count || count <= 0) return null;
    return count > 99 ? "99+" : String(count);
};
