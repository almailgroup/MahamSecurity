"use client";

type Props = {
    name?: string | null;
    email?: string | null;
    /** Optional secondary label (e.g. Site Management name). Takes priority over email. */
    detail?: string | null;
};

/** Name + secondary detail/email row for employee SelectItem options. */
export function EmployeeSelectOption({ name, email, detail }: Props) {
    const secondary = detail?.trim() || (email ? `(${email})` : "");
    return (
        <div className="flex w-full min-w-0 max-w-full items-center justify-between gap-2 overflow-hidden">
            <span className="min-w-0 truncate">{name || "-"}</span>
            {secondary ? (
                <span className="min-w-0 shrink truncate text-xs text-muted-foreground max-w-[11rem]">
                    {secondary}
                </span>
            ) : null}
        </div>
    );
}
