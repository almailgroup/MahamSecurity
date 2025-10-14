import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useGlobalContext } from "@/providers/GlobalContextProvider";
import { ChevronLeft } from "lucide-react";

type sidebarToggleProps = {};

const SidebarToggle = ({ }: sidebarToggleProps) => {
    const {
        state: { sidebarToogleFlag },
        handleSidebarToogle,
    } = useGlobalContext();

    return (
        <div className="invisible lg:visible absolute top-[12px] -end-[16px] z-20">
            <Button
                onClick={handleSidebarToogle}
                className="rounded-md w-8 h-8 bg-white dark:bg-secondary dark:text-white hover:bg-primary hover:text-white shadow-100"
                variant="white"
                size="icon-sm"
            >
                <ChevronLeft
                    className={cn(
                        "h-6 w-6 transition-transform ease-in-out duration-700",
                        !sidebarToogleFlag ? "rotate-180" : "rotate-0"
                    )}
                />
            </Button>
        </div>
    );
};

export default SidebarToggle;
