import type { ComplainHistoryEntry } from "./complainHistoryTypes";
import ComplainHistoryTimelineItem from "./ComplainHistoryTimelineItem";

type Props = {
   entries: ComplainHistoryEntry[];
   t: TranslationFunction;
   getStatusLabel: (status: number | null, action?: string) => string;
   getActionLabel: (action: string) => string;
};

const ComplainHistoryTimeline = ({ entries, t, getStatusLabel, getActionLabel }: Props) => {
   if (!entries.length) {
      return (
         <p className="py-8 text-center text-sm text-muted-foreground">{t("complain.history_empty")}</p>
      );
   }

   const sorted = [...entries].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
   );

   return (
      <div className="max-h-[min(420px,60vh)] overflow-y-auto pe-1">
         {sorted.map((entry, index) => (
            <ComplainHistoryTimelineItem
               key={`${entry.action}-${entry.createdAt}-${index}`}
               entry={entry}
               isLast={index === sorted.length - 1}
               t={t}
               getStatusLabel={getStatusLabel}
               getActionLabel={getActionLabel}
            />
         ))}
      </div>
   );
};

export default ComplainHistoryTimeline;
