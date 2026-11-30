"use client";

import { cn } from "@/lib/utils";
import { usePageTitle } from "@/providers/PageTitleProvider";
import { useEffect } from "react";

interface ContentLayoutProps {
    title: string;
    children?: React.ReactNode;
    className?: string;
}

/** Sets the shared layout navbar title; navbar itself lives in AppShell. */
export function ContentLayout({ title, className, children }: ContentLayoutProps) {
    const { setTitle } = usePageTitle();

    useEffect(() => {
        // Keep previous title during transition; next page overwrites on mount.
        setTitle(title);
    }, [title, setTitle]);

    return (
        <div className={cn("pt-6 pb-6 px-4 lg:p-6 xxl:p-8", className)}>{children}</div>
    );
}
