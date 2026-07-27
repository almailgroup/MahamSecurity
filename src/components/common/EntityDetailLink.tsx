"use client";

import { cn } from "@/lib/utils";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { UserType } from "@/actions/clientCommon";

export const ENTITY_DETAIL_LINK_CLASS =
    "block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none";

export function resolveEntityId(value: unknown): string {
    if (!value) return "";
    if (typeof value === "object" && value !== null && "_id" in value) {
        return String((value as { _id?: string })._id || "");
    }
    return String(value);
}

export function resolveCompanyIdForDetailLink(
    adminData?: { _id?: string; userType?: number; companyId?: string } | null,
    rowCompanyId?: unknown
): string | undefined {
    const fromRow = resolveEntityId(rowCompanyId);
    if (fromRow) return fromRow;
    if (adminData?.companyId) return String(adminData.companyId);
    if (adminData?.userType === UserType.COMPANY && adminData?._id) {
        return String(adminData._id);
    }
    return undefined;
}

type EntityDetailLinkProps = {
    name?: string | null;
    entityId?: string | null;
    kind: "guard" | "site";
    lng: string;
    webUser: string;
    companyId?: string;
    className?: string;
    fallback?: string;
};

/**
 * Truncated name that opens guard/site detail in a new tab when an id is available.
 */
export function EntityDetailLink({
    name,
    entityId,
    kind,
    lng,
    webUser,
    companyId,
    className,
    fallback = "-",
}: EntityDetailLinkProps) {
    const label = name?.trim() || "";
    const id = resolveEntityId(entityId);
    const href =
        id && webUser && label && label !== "-" && label !== "—"
            ? `/${lng}/${webUser}/${kind === "guard" ? "guard" : "site"}/view?id=${id}${
                  companyId ? `&companyId=${companyId}` : ""
              }`
            : null;

    if (!href) {
        return (
            <TableTruncatedCell
                value={label || undefined}
                fallback={fallback}
                className={className}
            />
        );
    }

    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            data-table-truncate="true"
            className={cn(ENTITY_DETAIL_LINK_CLASS, className)}
            title={label}
        >
            {label}
        </a>
    );
}
