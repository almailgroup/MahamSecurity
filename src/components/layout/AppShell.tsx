"use client";

import { Navbar } from "@/components/layout/Navbar";
import { PageTitleProvider, usePageTitle } from "@/providers/PageTitleProvider";
import { ReactNode } from "react";

function LayoutNavbar() {
    const { title } = usePageTitle();
    return <Navbar title={title} />;
}

/** Shared shell so Navbar stays mounted across module navigations. */
export function AppShell({ children }: { children: ReactNode }) {
    return (
        <PageTitleProvider>
            <LayoutNavbar />
            {children}
        </PageTitleProvider>
    );
}
