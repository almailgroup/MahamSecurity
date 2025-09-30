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
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
    TooltipProvider,
} from "@/components/ui/tooltip";

const languages = [
    { code: "en", title: "English", flag: "/public/assets/images/flags/en-flag.svg" },
    { code: "ar", title: "Arabic", flag: "/flags/ar.svg" },
];

export function SwitchLanguage() {
    const router = useRouter();
    const pathname = usePathname();
    const { i18n, t } = useTranslation();
    const [currentLang, setCurrentLang] = React.useState<string>(i18n.language || "en");

    const handleLanguageChange = async (langCode: string) => {
        if (langCode === currentLang) return;

        try {
            // Change language in i18next (immediate update)
            await i18n.changeLanguage(langCode);
            setCurrentLang(langCode);

            // Update HTML attributes
            document.documentElement.lang = langCode;
            document.documentElement.dir = i18n.dir(langCode);

            // Save preference
            document.cookie = `i18next=${langCode}; path=/; max-age=31536000`;
            localStorage.setItem('i18nextLng', langCode);

            // Extract current language from pathname
            const pathParts = pathname?.split('/').filter(Boolean) || [];
            const currentLangInPath = languages.find(lang => lang.code === pathParts[0]);
            
            // Build new path
            let newPath = pathname || '/';
            if (currentLangInPath) {
                // Replace the language in the URL
                pathParts[0] = langCode;
                newPath = '/' + pathParts.join('/');
            } else {
                // Add language to the URL
                newPath = `/${langCode}${pathname}`;
            }

            // Preserve query parameters
            const query = window.location.search;
            if (query) {
                newPath += query;
            }

            // Update URL without page refresh (soft navigation)
            window.history.pushState({}, '', newPath);
            
            // Optional: Use router.replace for Next.js routing if needed
            // router.replace(newPath, { scroll: false });

        } catch (error) {
            console.error("Language change failed:", error);
        }
    };

    // Sync state with i18n language changes
    React.useEffect(() => {
        const handleLanguageChanged = (lng: string) => {
            setCurrentLang(lng);
        };

        i18n.on('languageChanged', handleLanguageChanged);
        
        return () => {
            i18n.off('languageChanged', handleLanguageChanged);
        };
    }, [i18n]);

    const getCurrentLanguage = () => 
        languages.find((lang) => lang.code === currentLang) || languages[0];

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
                    <TooltipContent side="bottom">
                        {t("common.switch_language")}
                    </TooltipContent>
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