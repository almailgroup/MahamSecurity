import { ModeSwitch } from "@/components/common/moodSwitch";
import UserMenu from "@/components/layout/userMenu";
import SheetMenu from "@/components/layout/SheetMenu";
import { SwitchLanguage } from "../common/SwitchLanguage";

interface NavbarProps {
  title: string;
}

export function Navbar({ title }: NavbarProps) {
  return (
    <header className="sticky top-0 z-10 w-full bg-white dark:bg-sidebar">
      <div className="mx-4 sm:mx-8 flex h-14 items-center">
        <div className="flex items-center space-x-4 lg:space-x-0">
          <SheetMenu />
          <h1 className="font-bold">{title}</h1>
        </div>
        <div className="flex flex-1 items-center space-x-2 justify-end">
          <SwitchLanguage />
          {/* <ModeSwitch /> */}
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
