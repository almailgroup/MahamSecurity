"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Image from "next/image";
import { useParams, usePathname, useRouter } from "next/navigation";
import i18next, { changeLanguage } from "i18next";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
    TooltipProvider,
} from "@/components/ui/tooltip";
import enFlag from "@/public/assets/images/flags/en-flag.svg";

const languages = [
    { code: "en", title: "English", flag: "/public/assets/images/flags/en-flag.svg" },
    { code: "de", title: "German", flag: "/flags/de.svg" },
];

export function SwitchLanguage() {
    const params = useParams();
    const router = useRouter();
    const pathname = usePathname();
    const [currentLang, setCurrentLang] = React.useState<string>(
        (params?.lng as string) || "en"
    );

    const handleLanguageChange = (langCode: string) => {
        setCurrentLang(langCode);
        changeLanguage(langCode).catch((e) => console.error(e));
        const newPath = pathname.replace(`/${params.lng}`, `/${langCode}`);
        router.push(newPath);
    };

    const getCurrentLanguage = () => languages.find((lang) => lang.code === currentLang) || languages[0];

    return (
        <DropdownMenu>
            <TooltipProvider disableHoverableContent>
                <Tooltip delayDuration={100}>
                    <TooltipTrigger asChild>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="lightSecondary"
                                className="relative h-8 w-8 rounded-full"
                            >
                                <Image
                                    src={getCurrentLanguage().flag}
                                    alt={getCurrentLanguage().title}
                                    width={20}
                                    height={20}
                                    className="rounded-sm"
                                />
                            </Button>
                        </DropdownMenuTrigger>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Switch Language</TooltipContent>
                </Tooltip>
            </TooltipProvider>

            <DropdownMenuContent
                className="w-56 border-0 shadow-100 bg-card"
                align="end"
                forceMount
            >
                <DropdownMenuGroup>
                    {languages.map((language) => (
                        <DropdownMenuItem
                            key={language.code}
                            onClick={() => handleLanguageChange(language.code)}
                            className="hover:cursor-pointer focus:bg-primary"
                        >
                            <div className="flex items-center gap-3">
                                <Image
                                    src={language.code}
                                    alt={language.code}
                                    width={20}
                                    height={20}
                                    className="rounded-sm"
                                />
                                <span>{language.title}</span>
                                {language.code === currentLang && (
                                    <span className="ml-auto text-primary">✓</span>
                                )}
                            </div>
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}