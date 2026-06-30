import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import H2 from "@/components/ui/h2";
import H6 from "@/components/ui/h6";
import { cn } from "@/lib/utils";
import React, { ReactNode } from "react";

type projectInfoCardProps = {
    className?: string;
    countClassName?: string;
    iconClassName?: string;
    icon?: ReactNode;
    title?: string;
    count?: number | string;
    badgeCount?: number | string;
    badgeVariant?: any;
    text?: string;
    href?: string;
    onClick?: () => void;
};

export default function ProjectInfoCard({
    className,
    countClassName,
    iconClassName,
    icon,
    title,
    count,
    badgeCount,
    badgeVariant,
    text,
    href,
    onClick,
}: projectInfoCardProps) {
    const hasBadgeCount = badgeCount !== null && badgeCount !== undefined && String(badgeCount).trim() !== "";
    const hasText = text !== null && text !== undefined && String(text).trim() !== "";

    const body = (
        <div className="flex justify-between items-start gap-2">
            <div className="content">
                <H6>{title}</H6>
                <H2 className={cn(countClassName)} data-count={count}>
                    {count}
                </H2>
                {hasBadgeCount || hasText ? (
                    <div className="flex flex-col items-start gap-1.5 mt-2">
                        {hasBadgeCount ? (
                            <Badge variant={badgeVariant} className="flex-shrink-0">
                                {badgeCount}
                            </Badge>
                        ) : null}
                        {hasText ? <p className="text-sm text-muted w-full break-words">{text}</p> : null}
                    </div>
                ) : null}
            </div>
            <div
                className={cn(
                    `icon flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center`,
                    iconClassName
                )}
            >
                {icon}
            </div>
        </div>
    );

    return (
        <Card className={cn(`border-s-4 border-s-solid`, onClick ? "cursor-pointer hover:bg-muted/30 transition-colors" : "", className)}>
            <CardContent className="card-body p-3 xxl:p-4">
                {href ? (
                    <a href={href} className="block w-full">
                        {body}
                    </a>
                ) : onClick ? (
                    <button type="button" onClick={onClick} className="block w-full text-left">
                        {body}
                    </button>
                ) : (
                    body
                )}
            </CardContent>
        </Card>
    );
}
