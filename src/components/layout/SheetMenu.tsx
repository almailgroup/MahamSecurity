import { MenuIcon, PanelsTopLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTrigger } from "@/components/ui/sheet";
import Link from "next/link";
import { Menu } from "@/components/layout/Menu";
import MainLogo from "../icons/mainLogo";
import { useParams } from "next/navigation";
import { useGlobalContext } from "@/providers/GlobalContextProvider";
import { isRtlLanguage } from "@/i18n/settings";

type SheetMenuProps = {};

const SheetMenu = ({ }: SheetMenuProps) => {
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const {
    state: { sidebarToogleFlag, loading },
  } = useGlobalContext();

  return (
    <Sheet>
      <SheetTrigger className="lg:hidden" asChild>
        <Button className="h-8" variant="outline" size="icon-sm">
          <MenuIcon size={20} />
        </Button>
      </SheetTrigger>
      <SheetContent
        className="sm:w-72 px-3 h-full flex flex-col bg-sidebar dark:bg-card text-white"
        side={isRtlLanguage(lng) ? "right" : "left"}
      >
        <SheetHeader>
          <Button className="flex justify-center items-center pb-2 pt-1" variant="link" asChild>
            <Link href={`/${lng}/${webUser}/dashboard`} className="flex items-center gap-2">
              <MainLogo className="h-10" />
            </Link>
          </Button>
        </SheetHeader>
        <Menu isOpen={sidebarToogleFlag} />
      </SheetContent>
    </Sheet>
  );
};

export default SheetMenu;
