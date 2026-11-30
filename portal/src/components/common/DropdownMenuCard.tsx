import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

interface dropdownMenuProps {
    itemName: string;
    href?: string;
    onClick?: any;
}

type dropdownMenuCardProps = {
    key: any;
    rowId: any;
    dropdownItems: dropdownMenuProps[];
    data?: any;
};

export default function DropdownMenuCard({ dropdownItems, key, rowId, data }: dropdownMenuCardProps) {
    const router = useRouter();

    const handleGo = (path: string) => {
        router.push(path);
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant={"link"} className="h-8 w-8 p-0">
                    <span className="sr-only">Open menu</span>
                    <MoreHorizontal className="h-4 w-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {dropdownItems &&
                    dropdownItems.map((item, index) => (
                        <DropdownMenuItem
                            className="pointer"
                            key={index}
                            onClick={() =>
                                item.href ? handleGo(`${item.href}?id=${rowId}`) : item.onClick ? item.onClick(data) : ""
                            }
                        >
                            {item.itemName}
                        </DropdownMenuItem>
                    ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
