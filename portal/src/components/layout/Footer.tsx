"use client";
import { cn } from "@/lib/utils";
import { useGlobalContext } from "@/providers/GlobalContextProvider";
import Link from "next/link";

type FooterProps = {
  className?: string;
};

const Footer = ({ className }: FooterProps) => {
  const {
    state: { sidebarToogleFlag },
  } = useGlobalContext();
  return (
    <footer
      className={cn(
        "transition-[margin-left] ease-in-out duration-300 bg-white dark:bg-sidebar shadow-footer",
        sidebarToogleFlag === false ? "lg:ms-[90px]" : "lg:ms-72",
        className
      )}
    >
      <div className="z-20 w-full">
        <div className="mx-4 md:mx-8 flex h-14 items-center rtl:flex-row-reverse">
          <p className="text-xs md:text-sm font-medium text-muted font-poppins">
            Copyright 2025 ©{" "}
            <Link className="text-primary" href={"#"}>
              Elaunch Solution Pvt. Ltd
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
