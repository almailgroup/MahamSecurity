"use client";

type Props = {
    name?: string | null;
    email?: string | null;
};

/** Name + email row for employee SelectItem options (narrow filter triggers stay readable). */
export function EmployeeSelectOption({ name, email }: Props) {
    return (
        <div className="flex w-full min-w-0 items-center justify-between gap-3 whitespace-nowrap">
            <span className="min-w-0 truncate">{name || "-"}</span>
            {email ? (
                <span className="shrink-0 text-xs text-muted-foreground truncate max-w-[11rem]">
                    ({email})
                </span>
            ) : null}
        </div>
    );
}
