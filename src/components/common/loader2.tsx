import { cn } from "@/lib/utils";

type loaderProps = { className?: string };

export const ModalLoader = ({ className }: loaderProps) => (
    <div className={cn("flex min-h-[220px] w-full items-center justify-center py-10", className)}>
        <div className="relative">
            <div className="h-16 w-16 rounded-full border-t-8 border-b-8 border-gray-200 dark:border-card" />
            <div className="absolute top-0 left-0 h-16 w-16 rounded-full border-t-8 border-b-8 border-primary animate-spin" />
        </div>
    </div>
);

const Loading2 = ({ className }: loaderProps) => {
    return (
        <div className={cn("flex items-center justify-center size-full min-h-[480px]", className)}>
            <div className="relative">
                <div className="h-24 w-24 rounded-full border-t-8 border-b-8 border-gray-200 dark:border-card" />
                <div className="absolute top-0 left-0 h-24 w-24 rounded-full border-t-8 border-b-8 border-primary animate-spin"></div>
            </div>
        </div>
    );
};

export default Loading2;
