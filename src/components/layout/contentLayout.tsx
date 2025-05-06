import { Navbar } from "@/components/layout/Navbar";
import { cn } from "@/lib/utils";

interface ContentLayoutProps {
    title: string;
    children?: React.ReactNode;
    className?: string;
}

export function ContentLayout({ title, className, children }: ContentLayoutProps) {
    return (
        <>
            <Navbar title={title} />
            <div className={cn("pt-6 pb-6 px-4 lg:p-6 xxl:p-8", className)}>{children}</div>
        </>
    );
}
