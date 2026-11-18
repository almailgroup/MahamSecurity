"use client";

import { getProfile } from "@/actions/authAction";
import { Navbar } from "@/components/layout/Navbar";
import { useAuthStore } from "@/hooks/useAuthStore";
import { PageTitleProvider, usePageTitle } from "@/providers/PageTitleProvider";
import { ReactNode, useEffect } from "react";
import { useQuery } from "react-query";

function LayoutNavbar() {
    const { title } = usePageTitle();
    return <Navbar title={title} />;
}

/** Company role login does not carry the company timezone until profile is loaded. */
function CompanyTimezoneSync() {
    const useStore = useAuthStore();
    const { adminData, isAuthenticated, updateAdminData } = useStore();
    const hasTimezone = Boolean(adminData?.attendanceTimezone);

    const { data: attendanceTimezone } = useQuery(
        ["company-attendance-timezone", adminData?._id],
        async () => {
            const response = await getProfile({ isPermission: true });
            return (
                response?.data?.attendanceTimezone ||
                response?.data?.companyDetails?.attendanceTimezone ||
                ""
            );
        },
        {
            enabled: Boolean(isAuthenticated && adminData?._id && !hasTimezone),
            refetchOnWindowFocus: false,
        }
    );

    useEffect(() => {
        if (!attendanceTimezone || adminData?.attendanceTimezone === attendanceTimezone) return;
        updateAdminData({ ...adminData, attendanceTimezone });
    }, [adminData, attendanceTimezone, updateAdminData]);

    return null;
}

/** Shared shell so Navbar stays mounted across module navigations. */
export function AppShell({ children }: { children: ReactNode }) {
    return (
        <PageTitleProvider>
            <CompanyTimezoneSync />
            <LayoutNavbar />
            {children}
        </PageTitleProvider>
    );
}
