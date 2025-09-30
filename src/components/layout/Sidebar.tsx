"use client"
import Link from "next/link";
import { PanelsTopLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/layout/Menu";
import { useState } from "react";
import SidebarToggle from "@/components/layout/sidebarToggle";
import { useGlobalContext } from "@/providers/GlobalContextProvider";
import Loading from "@/components/common/loader";
import MainLogo from "../icons/mainLogo";
import LogoIcon from "../icons/logoIcon";
import { useParams } from "next/navigation";

interface SidebarProps {
}

export default function Sidebar({ }: SidebarProps) {
  const { state: { sidebarToogleFlag, loading } } = useGlobalContext()
  const params = useParams() as { lng: string, webUser: string };
  const { lng, webUser } = params;

  return (
    <>
      {/* {
        loading ? <Loading /> : ( */}
          <aside
            className={cn(
              "fixed top-0 start-0 z-20 h-screen -translate-x-full lg:translate-x-0 max-lg:rtl:translate-x-0 transition-[width] ease-in-out duration-300 bg-sidebar",
              !sidebarToogleFlag ? "w-[90px]" : "w-72",
              "max-lg:rtl:start-auto max-lg:rtl:end-0 max-lg:rtl:-translate-x-full",
            )}
          >
            <SidebarToggle />
            <div className="relative h-full flex flex-col px-3 py-4 overflow-y-auto shadow-md dark:shadow-zinc-800">
              <Button
                className={cn(
                  "transition-transform flex ease-in-out duration-300 mb-1 text-white",
                  // !sidebarToogleFlag ? "translate-x-0" : "translate-x-0"
                )}
                variant="link"
                asChild
              >
                <Link href={`/${lng}/${webUser}/dashboard`} className="">
                  {
                    sidebarToogleFlag ?
                      <MainLogo className="w-44 text-[#d3d9d4]" />
                      : <LogoIcon className="size-12 flex-shrink-0" />
                  }
                </Link>
              </Button>
              <Menu />
            </div>
          </aside>
        {/* )
      } */}
    </>
  );
}
