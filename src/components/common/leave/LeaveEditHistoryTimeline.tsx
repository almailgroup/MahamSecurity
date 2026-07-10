import type { LeaveEditHistoryEntry } from "./leaveEditHistoryTypes";
import LeaveEditHistoryTimelineItem from "./LeaveEditHistoryTimelineItem";

type Props = {
    entries: LeaveEditHistoryEntry[];
    t: TranslationFunction;
};

const LeaveEditHistoryTimeline = ({ entries, t }: Props) => {
    if (!entries.length) {
        return (
            <p className="py-8 text-center text-sm text-muted-foreground">
                {t("leave.edit_history.empty")}
            </p>
        );
    }

    const sorted = [...entries].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return (
        <div className="max-h-[min(480px,60vh)] overflow-y-auto pe-1">
            {sorted.map((entry, index) => (
                <LeaveEditHistoryTimelineItem
                    key={`${entry.action}-${entry.createdAt}-${index}`}
                    entry={entry}
                    isLast={index === sorted.length - 1}
                    t={t}
                />
            ))}
        </div>
    );
};

export default LeaveEditHistoryTimeline;
