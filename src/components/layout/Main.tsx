"use client";
import { cn } from "@/lib/utils";
import { useGlobalContext } from "@/providers/GlobalContextProvider";
import { ReactNode } from "react";

type mainProps = {
    children: ReactNode;
    className?: string;
};

const Main = ({ className, children }: mainProps) => {
    const {
        state: { sidebarToogleFlag },
    } = useGlobalContext();

    return (
        <main
            className={cn(
                "min-h-[calc(100vh_-_56px)] bg-background transition-[margin-left] ease-in-out duration-300",
                sidebarToogleFlag === false ? "lg:ms-[90px]" : "lg:ms-72",
                className
            )}
        >
            {children}
        </main>
    );
};

export default Main;
