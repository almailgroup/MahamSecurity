"use client";

import Link from "next/link";
import { ChevronDown, Dot } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { DropdownMenuArrow } from "@radix-ui/react-dropdown-menu";
import { isRtlLanguage } from "@/i18n/settings";
import { formatSidebarBadgeCount } from "@/hooks/useSidebarPendingCounts";

type Submenu = {
  href: string;
  label: string;
  active: boolean;
  badgeCount?: number;
  nestedSubMenu?: Submenu[];
};

interface CollapseMenuButtonProps {
  icon?: any;
  label: string;
  active: boolean;
  badgeCount?: number;
  submenus: Submenu[];
  isOpen: boolean | undefined;
  handleCollapse: (value: string) => void;
  activeCollapseValue?: string | null;
  activeInnerCollapseValue?: string | null;
  setActiveInnerCollaseValue?: any;
  isNestedMenu?: boolean | undefined;
  lang?: string;
}

const MenuBadge = ({ count, active }: { count?: number; active?: boolean }) => {
  const label = formatSidebarBadgeCount(count);
  if (!label) return null;
  return (
    <span
      className={cn(
        "ms-auto inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
        active ? "bg-white/20 text-white" : "bg-red-500 text-white"
      )}
    >
      {label}
    </span>
  );
};

export function CollapseMenuButton({
  icon,
  label,
  active,
  badgeCount,
  submenus,
  isOpen,
  handleCollapse,
  activeCollapseValue,
  activeInnerCollapseValue,
  setActiveInnerCollaseValue,
  isNestedMenu,
  lang,
}: CollapseMenuButtonProps) {
  const handleInnerCollapse = (value: string) => {
    if (value !== activeInnerCollapseValue) {
      setActiveInnerCollaseValue(value);
    } else {
      setActiveInnerCollaseValue(null);
    }
  };
  const parentBadge = formatSidebarBadgeCount(badgeCount);

  return isOpen ? (
    <Collapsible
      open={label === activeCollapseValue}
      onOpenChange={() => handleCollapse(label)}
      className={`w-full ${isNestedMenu ? "ps-4" : ""}`}
    >
      <CollapsibleTrigger className="[&[data-state=open]>div>div>svg]:rotate-180 mb-1" asChild>
        <Button
          variant={active ? "white" : "ghost"}
          className={cn(
            "w-full justify-start h-10",
            active ? "text-white bg-primary hover:bg-primary" : "text-gray-600 dark:text-white/80 hover:text-gray-900 bg-transparent hover:bg-gray-100 dark:bg-opacity-30 dark:hover:text-white dark:hover:bg-primary/30"
          )}
        >
          <div className={cn("w-full items-center flex justify-between gap-2", isRtlLanguage(lang) ? "flex-row-reverse" : "")}>
            <div className={cn("flex items-center gap-3 min-w-0", isRtlLanguage(lang) ? "flex-row-reverse" : "")}>
              {icon && <span className="">{icon}</span>}
              <p
                className={cn(
                  "max-w-[150px] truncate",
                  isOpen ? "translate-x-0 opacity-100" : "-translate-x-96 opacity-0"
                )}
              >
                {label}
              </p>
            </div>
            <div
              className={cn(
                "flex items-center gap-1 whitespace-nowrap",
                isOpen ? "translate-x-0 opacity-100" : "-translate-x-96 opacity-0"
              )}
            >
              <MenuBadge count={badgeCount} active={active} />
              <ChevronDown size={18} className="transition-transform duration-200" />
            </div>
          </div>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        {submenus.map(({ href, label, active, badgeCount: itemBadgeCount, nestedSubMenu }, index) => (
          <div key={index}>
            {!nestedSubMenu && (
              <Button
                variant={active ? "white" : "ghost"}
                className={cn(
                  "w-full justify-start h-10 mb-1",
                  active ? "text-white bg-primary hover:bg-primary" : "text-gray-600 dark:text-white/80 hover:text-gray-900 hover:bg-gray-100 dark:bg-opacity-30 dark:hover:text-white dark:hover:bg-primary/30",
                  isRtlLanguage(lang) ? "flex-row-reverse" : ""
                )}
                asChild
              >
                <Link href={href} className="w-full flex items-center gap-3">
                  <span className="">
                    <Dot size={18} />
                  </span>
                  <p
                    className={cn(
                      "max-w-[140px] truncate",
                      isOpen ? "translate-x-0 opacity-100" : "-translate-x-96 opacity-0"
                    )}
                  >
                    {label}
                  </p>
                  <MenuBadge count={itemBadgeCount} active={active} />
                </Link>
              </Button>
            )}
            {nestedSubMenu && nestedSubMenu.length > 0 && (
              <CollapseMenuButton
                label={label}
                active={active}
                badgeCount={itemBadgeCount}
                submenus={nestedSubMenu}
                isOpen={isOpen}
                handleCollapse={handleInnerCollapse}
                activeCollapseValue={activeInnerCollapseValue}
                isNestedMenu={true}
                lang={lang}
              />
            )}
          </div>
        ))}
      </CollapsibleContent>
    </Collapsible>
  ) : (
    <DropdownMenu>
      <TooltipProvider disableHoverableContent>
        <Tooltip delayDuration={100}>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant={active ? "white" : "ghost"}
                className={cn(
                  "relative w-full justify-start h-10 mb-1",
                  active ? "text-white bg-primary hover:bg-primary dark:bg-primary" : "text-gray-600 dark:text-white hover:text-gray-900 hover:bg-gray-100 dark:bg-opacity-20 dark:hover:text-white dark:hover:bg-white/20"
                )}
              >
                <div className="w-full items-center flex justify-between">
                  <div className="flex items-center">
                    <span className={cn("relative", isOpen === false ? "" : "me-4")}>
                      {icon}
                      {parentBadge && (
                        <span className="absolute -top-1.5 -end-1.5 inline-flex min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-semibold leading-none text-white">
                          {parentBadge}
                        </span>
                      )}
                    </span>
                    <p
                      className={cn(
                        "max-w-[200px] truncate",
                        isOpen === false ? "opacity-0" : "opacity-100"
                      )}
                    >
                      {label}
                    </p>
                  </div>
                </div>
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="right" align="start" alignOffset={2}>
            {label}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <DropdownMenuContent side="right" sideOffset={25} align="start">
        <DropdownMenuLabel className={cn("max-w-[190px] truncate", isRtlLanguage(lang) ? "text-right" : "text-left")}>
          {label}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {submenus.map(({ href, label, badgeCount: itemBadgeCount }, index) => (
          <DropdownMenuItem key={index} asChild>
            <Link className="cursor-pointer flex w-full items-center justify-between gap-2" href={href}>
              <p className="max-w-[180px] truncate">{label}</p>
              <MenuBadge count={itemBadgeCount} />
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuArrow className="fill-border" />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
