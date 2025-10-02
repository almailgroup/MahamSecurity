"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useParams, usePathname, useRouter } from "next/navigation";
import { changeLanguage } from "i18next";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
    TooltipProvider,
} from "@/components/ui/tooltip";

const languages = [
    { code: "en", title: "English", flag: "/public/assets/images/flags/en-flag.svg" },
    // { code: "de", title: "German", flag: "/flags/de.svg" },
    { code: "ar", title: "Arabic", flag: "/flags/ar.svg" },
];

export function SwitchLanguage({ t }: { t: TranslationFunction }) {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const router = useRouter();
    const pathname = usePathname();
    const [currentLang, setCurrentLang] = React.useState<string>(
        (params?.lng as string) || "en"
    );
    const handleLanguageChange = (langCode: string) => {
        setCurrentLang(langCode);
        changeLanguage(langCode).catch((e) => console.error(e));
        // document.cookie = `preferred_language=${langCode}; path=/; max-age=31536000`; // 1 year
        document.cookie = `${webUser}-i18next=${langCode}; path=/; max-age=31536000`; // 1 year
        const query = new URLSearchParams(window.location.search);
        let newPath = pathname?.replace(`/${params?.lng}`, `/${langCode}`) || `/${langCode}`;
        if (query) {
            // If there are query parameters, append them to the new path
            newPath += `?${query.toString()}`;
        }
        console.log("New Path:", newPath);
        console.log(query.toString(), "query string");

        router.push(newPath);
    };

    const getCurrentLanguage = () => languages.find((lang) => lang.code === currentLang) || languages[0];
    React.useEffect(() => {
        // Get the actual language from cookie on client side
        const preferredLang = document.cookie
            .split('; ')
            // .find(row => row.startsWith('preferred_language='))
            .find(row => row.startsWith(`${webUser}-i18next=`))
            ?.split('=')[1];

        const lang = preferredLang || currentLang;
        document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
        document.documentElement.setAttribute('lang', lang);
    }, [currentLang]);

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
                                <span className="text-sm font-semibold text-primary">
                                    {getCurrentLanguage().code.toUpperCase()}
                                </span>
                            </Button>
                        </DropdownMenuTrigger>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">{t("common.switch_language")}</TooltipContent>
                </Tooltip>
            </TooltipProvider>

            <DropdownMenuContent
                className="w-56 border-0 shadow-100 bg-card"
                align={currentLang === "ar" ? "start" : "end"}
                forceMount
            >
                <DropdownMenuGroup>
                    {languages.map((language) => (
                        <DropdownMenuItem
                            key={language.code}
                            onClick={() => handleLanguageChange(language.code)}
                            className="hover:cursor-pointer focus:bg-primary"
                        >
                            <div className="flex items-center justify-between gap-3 rtl:flex-row-reverse w-full">
                                <span>{language.title}</span>
                                {language.code === currentLang && (
                                    <span className="text-primary">✓</span>
                                )}
                            </div>
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}