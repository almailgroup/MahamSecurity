"use client";

type Props = {
    name?: string | null;
    email?: string | null;
};

/** Name + email row for employee SelectItem options (narrow filter triggers stay readable). */
export function EmployeeSelectOption({ name, email }: Props) {
    return (
        <div className="flex w-full min-w-0 max-w-full items-center justify-between gap-2 overflow-hidden">
            <span className="min-w-0 truncate">{name || "-"}</span>
            {email ? (
                <span className="min-w-0 shrink truncate text-xs text-muted-foreground max-w-[11rem]">
                    ({email})
                </span>
            ) : null}
        </div>
    );
}
