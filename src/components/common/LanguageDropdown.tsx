"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { isRtlLanguage } from "@/i18n/settings";
import { ModeSwitch } from "@/components/common/moodSwitch";

export const languages = [
    { code: "en", title: "English", flag: "/public/assets/images/flags/en-flag.svg" },
    { code: "ar", title: "Arabic", flag: "/flags/ar.svg" },
    { code: "hi", title: "Hindi", flag: "/flags/in.svg" },
    { code: "ur", title: "Urdu", flag: "/flags/pk.svg" },
    // { code: "ne", title: "Nepali", flag: "/flags/in.svg" }, // temporarily disabled
    // { code: "ta", title: "Tamil", flag: "/flags/in.svg" }, // temporarily disabled
];

interface LanguageDropdownProps {
    currentLang: string;
    onLanguageChange: (langCode: string) => void;
}

const LanguageDropdown = ({ currentLang, onLanguageChange }: LanguageDropdownProps) => {
    const params = useParams() as { lng: string; webUser: string };
    const { lng, webUser } = params;
    const { t } = useTranslation(lng, "validations");
    return (
        <div className={`absolute top-5 ${isRtlLanguage(currentLang) ? "left-5" : "right-5"} flex items-center gap-2`}>
            <ModeSwitch t={t as any} />
            <DropdownMenu>
                <TooltipProvider disableHoverableContent>
                    <Tooltip delayDuration={100}>
                        <TooltipTrigger asChild>
                            <DropdownMenuTrigger asChild>
                                <Button variant="lightSecondary" className="h-8 w-8 rounded-full text-xs" size="icon-sm">
                                    {currentLang.toUpperCase()}
                                </Button>
                            </DropdownMenuTrigger>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">{t("common.switch_language")}</TooltipContent>
                    </Tooltip>
                </TooltipProvider>

                <DropdownMenuContent
                    className="w-44 border-0 shadow-lg bg-card rounded-lg p-2"
                    align={isRtlLanguage(currentLang) ? "start" : "end"}
                    forceMount
                >
                    <DropdownMenuGroup>
                        {languages.map((language) => (
                            <DropdownMenuItem
                                key={language.code}
                                onClick={() => onLanguageChange(language.code)}
                                className="hover:cursor-pointer focus:bg-primary"
                            >
                                <div className="flex items-center justify-between gap-3 rtl:flex-row-reverse w-full">
                                    <span>{language.title}</span>
                                    {language.code === currentLang && <span className="text-primary">✓</span>}
                                </div>
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuGroup>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
};

export default LanguageDropdown;
