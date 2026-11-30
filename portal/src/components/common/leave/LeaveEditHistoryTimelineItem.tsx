import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { buildLeaveEditChangeLines } from "@/helpers/leaveEditHistoryHelper";
import { getActorStatusLabel } from "@/helpers/leaveApprovalStatusHelper";
import type { LeaveEditHistoryEntry } from "./leaveEditHistoryTypes";

type Props = {
    entry: LeaveEditHistoryEntry;
    isLast: boolean;
    t: TranslationFunction;
};

const LeaveEditHistoryTimelineItem = ({ entry, isLast, t }: Props) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;

    const formattedTime = formatDateInTimezone(entry.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A");
    const actorName = entry.actionBy?.name ?? t("leave.edit_history.unknown_user");
    const changeLines = buildLeaveEditChangeLines(entry.before, entry.after, t, companyTimezone);

    return (
        <div className="relative flex gap-3 pb-5 last:pb-0">
            {!isLast && (
                <span className="absolute start-[7px] top-4 bottom-0 w-px bg-border" aria-hidden />
            )}
            <div
                className="relative z-[1] mt-1.5 size-3.5 shrink-0 rounded-full border-2 border-primary bg-primary/10"
                aria-hidden
            />
            <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">{t("leave.edit_history.action.edited")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t("leave.edit_history.edited_by", { name: actorName })}</p>

                {changeLines.length > 0 ? (
                    <div className="mt-3 space-y-2 rounded-lg border bg-muted/10 px-3 py-2.5">
                        {changeLines.map((line) => (
                            <div key={line.key} className="text-sm">
                                <p className="font-medium text-foreground">{line.label}</p>
                                <p className="text-muted-foreground">
                                    <span className="text-muted-foreground/60">{line.before}</span>
                                    <span className="mx-2 text-foreground" aria-hidden>
                                        →
                                    </span>
                                    <span className="text-foreground">{line.after}</span>
                                </p>
                            </div>
                        ))}
                    </div>
                ) : null}

                {entry.resetCompanyApproval ? (
                    <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                        {t("leave.edit_history.company_reset", {
                            from: getActorStatusLabel(entry.before.companyStatus ?? 0, t),
                            to: getActorStatusLabel(entry.after.companyStatus ?? 0, t),
                        })}
                    </p>
                ) : null}

                <p className="mt-2 text-xs text-muted-foreground">{formattedTime}</p>
            </div>
        </div>
    );
};

export default LeaveEditHistoryTimelineItem;
