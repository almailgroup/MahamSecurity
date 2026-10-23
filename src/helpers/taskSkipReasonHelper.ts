import { TaskSkipReason } from "@/actions/clientCommon";

export function getTaskSkipReasonLabel(
  t: (key: string, fallback?: any) => string,
  skipReason?: number | null
): string | null {
  const reason = Number(skipReason);
  if (reason === TaskSkipReason.LEAVE) return t("task.skip_on_leave", "On leave");
  if (reason === TaskSkipReason.HOLIDAY) return t("task.skip_holiday", "Holiday");
  if (reason === TaskSkipReason.WEEK_OFF) return t("task.skip_week_off", "Week-off");
  return null;
}

export function getRescheduledFromLabel(
  t: (key: string, extra?: any) => string,
  formattedDate: string | null | undefined,
  skipReason?: number | null
): string | null {
  if (!formattedDate || formattedDate === "-") return null;
  const reason = getTaskSkipReasonLabel(t, skipReason);
  if (reason) {
    return t("task.rescheduled_from_with_reason", { date: formattedDate, reason });
  }
  return t("task.rescheduled_from", { date: formattedDate });
}

export function getTaskSkipReasonBadgeVariant(
  skipReason?: number | null
): "lightWarning" | "lightSecondary" | "lightPrimary" | null {
  const reason = Number(skipReason);
  if (reason === TaskSkipReason.LEAVE) return "lightWarning";
  if (reason === TaskSkipReason.HOLIDAY) return "lightSecondary";
  if (reason === TaskSkipReason.WEEK_OFF) return "lightPrimary";
  return null;
}
