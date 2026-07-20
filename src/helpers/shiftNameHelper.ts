import { localizeDigitString } from "@/utils/numeralUtils";

/** Keep stored shift name as-is; localize time digits for the active locale. */
export function formatLocalizedShiftLabel(
  shift: { shiftName?: string; startTime?: string; endTime?: string } | null | undefined,
  lng?: string | null
): string {
  if (!shift?.shiftName) return "-";
  const name = String(shift.shiftName).trim();
  if (shift.startTime && shift.endTime) {
    const timeRange = localizeDigitString(
      `${shift.startTime} - ${shift.endTime}`,
      lng
    );
    return `${name} (${timeRange})`;
  }
  return name;
}
