import { ComplainHistoryAction, type ComplainHistoryEntry } from "./complainHistoryTypes";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

type Props = {
   entry: ComplainHistoryEntry;
   isLast: boolean;
   t: TranslationFunction;
   getStatusLabel: (status: number | null, action?: string) => string;
   getActionLabel: (action: string) => string;
};

const dotColor = (action: string): string => {
   switch (action) {
      case ComplainHistoryAction.COMPLAINT_CREATED:
         return "border-green-600 bg-green-100 dark:bg-green-700/30";
      case ComplainHistoryAction.COMPLAINT_UPDATED:
      case ComplainHistoryAction.REPLY_ADDED:
         return "border-primary bg-primary/10";
      case ComplainHistoryAction.STATUS_CHANGED:
      case ComplainHistoryAction.REPLY_AND_STATUS_CHANGED:
         return "border-yellow-500 bg-yellow-100 dark:bg-yellow-700/30";
      case ComplainHistoryAction.COMPLAINT_DELETED:
         return "border-red-600 bg-red-100 dark:bg-red-700/30";
      case ComplainHistoryAction.AUTO_ESCALATED_TO_COMPANY:
         return "border-orange-600 bg-orange-100 dark:bg-orange-700/30";
      case ComplainHistoryAction.APPROVED:
      case ComplainHistoryAction.ASSIGNED:
      case ComplainHistoryAction.REASSIGNED:
         return "border-blue-500 bg-blue-100 dark:bg-blue-700/30";
      case ComplainHistoryAction.ESCALATED:
         return "border-orange-600 bg-orange-100 dark:bg-orange-700/30";
      case ComplainHistoryAction.CLOSED:
         return "border-green-600 bg-green-100 dark:bg-green-700/30";
      default:
         return "border-secondary bg-secondary/10";
   }
};

const buildSentence = (
   entry: ComplainHistoryEntry,
   t: TranslationFunction,
   getStatusLabel: (status: number | null, action?: string) => string
): string => {
   const placeholder = t("complain.history_placeholder");

   const fromLabel = entry.fromStatus != null ? getStatusLabel(entry.fromStatus, entry.action) : placeholder;
   const toLabel = entry.toStatus != null ? getStatusLabel(entry.toStatus, entry.action) : placeholder;

   switch (entry.action) {
      case ComplainHistoryAction.COMPLAINT_CREATED: {
         if (entry.actionAssign?.name) {
            return t("complain.history_sentence.complaint_created_with_assignee", {
               name: entry.actionAssign.name,
            });
         }
         return t("complain.history_sentence.complaint_created");
      }
      case ComplainHistoryAction.COMPLAINT_UPDATED:
         return t("complain.history_sentence.complaint_updated");
      case ComplainHistoryAction.COMPLAINT_DELETED:
         return t("complain.history_sentence.complaint_deleted");
      case ComplainHistoryAction.STATUS_CHANGED: {
         if (
            entry.fromStatus != null &&
            entry.toStatus != null &&
            entry.fromStatus === entry.toStatus &&
            entry.actionAssign?.name
         ) {
            return t("complain.history_sentence.reassigned", { name: entry.actionAssign.name });
         }
         return t("complain.history_sentence.status_changed", { from: fromLabel, to: toLabel });
      }
      case ComplainHistoryAction.REPLY_ADDED:
         return t("complain.history_sentence.reply_added");
      case ComplainHistoryAction.REPLY_AND_STATUS_CHANGED: {
         if (
            entry.fromStatus != null &&
            entry.toStatus != null &&
            entry.fromStatus !== entry.toStatus
         ) {
            return t("complain.history_sentence.reply_and_status_changed", {
               from: fromLabel,
               to: toLabel,
            });
         }
         return t("complain.history_sentence.reply_added");
      }
      case ComplainHistoryAction.AUTO_ESCALATED_TO_COMPANY:
         return t("complain.history_sentence.auto_escalated_to_company");
      case ComplainHistoryAction.APPROVED:
         return entry.actionAssign?.name
            ? t("complain.history_sentence.approved_with_assignee", { name: entry.actionAssign.name })
            : t("complain.history_sentence.approved");
      case ComplainHistoryAction.ASSIGNED:
      case ComplainHistoryAction.REASSIGNED:
         return entry.actionAssign?.name
            ? t("complain.history_sentence.reassigned", { name: entry.actionAssign.name })
            : t("complain.history_sentence.assigned");
      case ComplainHistoryAction.ESCALATED:
         return entry.actionAssign?.name
            ? t("complain.history_sentence.escalated_to", { name: entry.actionAssign.name })
            : t("complain.history_sentence.escalated");
      case ComplainHistoryAction.CLOSED:
         return t("complain.history_sentence.closed");
      default:
         return "";
   }
};

const ComplainHistoryTimelineItem = ({ entry, isLast, t, getStatusLabel, getActionLabel }: Props) => {
   const useStore = useAuthStore();
   const { adminData } = useStore();
   const companyTimezone = adminData?.attendanceTimezone;

   const formattedTime = formatDateInTimezone(entry.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A");

   const sentence = buildSentence(entry, t, getStatusLabel);
   const actorName = entry.actionBy?.name ?? t("complain.history_placeholder");

   return (
      <div className="relative flex gap-3 pb-5 last:pb-0">
         {!isLast && (
            <span className="absolute start-[7px] top-4 bottom-0 w-px bg-border" aria-hidden />
         )}
         <div
            className={`relative z-[1] mt-1.5 size-3.5 shrink-0 rounded-full border-2 ${dotColor(entry.action)}`}
            aria-hidden
         />
         <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">{getActionLabel(entry.action)}</p>
            {sentence ? (
               <p className="mt-1 text-sm text-muted-foreground">{sentence}</p>
            ) : null}
            {entry.assignmentNotes?.trim() ? (
               <div className="mt-2 text-sm bg-muted/10 border-l-2 border-primary/50 pl-3 py-1.5 rounded-r-md text-foreground whitespace-pre-wrap">
                  <span className="font-semibold text-xs uppercase text-muted-foreground mb-1 block">
                     {t("complain.assignment_notes") !== "complain.assignment_notes" ? t("complain.assignment_notes") : "Assignment Notes"}
                  </span>
                  {entry.assignmentNotes.trim()}
               </div>
            ) : null}
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
               <span className="font-medium text-foreground/80">{actorName}</span>
               <span className="text-border" aria-hidden>
                  |
               </span>
               <span>{formattedTime}</span>
            </p>
         </div>
      </div>
   );
};

export default ComplainHistoryTimelineItem;
