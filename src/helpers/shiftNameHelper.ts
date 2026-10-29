import { localizeDigitString } from "@/utils/numeralUtils";

/** Custom shifts store times in the name, e.g. `Custom 23:45-00:00`. */
export function isCustomShiftName(name?: string | null): boolean {
  return /^Custom\b/i.test(String(name || "").trim());
}

/** Named shifts first; Custom shifts last (stable within each group). */
export function sortShiftsCustomLast<T extends { shiftName?: string | null }>(
  shifts: T[] | null | undefined
): T[] {
  if (!shifts?.length) return [];
  return [...shifts].sort((a, b) => {
    const aCustom = isCustomShiftName(a.shiftName) ? 1 : 0;
    const bCustom = isCustomShiftName(b.shiftName) ? 1 : 0;
    return aCustom - bCustom;
  });
}

/**
 * Display label for a shift.
 * Standard: `Morning (09:00 - 18:00)`
 * Custom: `Custom 23:45-00:00` only (do not append start/end again).
 */
export function formatShiftLabelWithTimes(
  shift: { shiftName?: string; startTime?: string; endTime?: string } | null | undefined
): string {
  if (!shift) return "-";

  const name = shift.shiftName?.trim() || "";
  const start = shift.startTime?.trim() || "";
  const end = shift.endTime?.trim() || "";
  const times = start && end ? `${start} - ${end}` : start || end;

  if (isCustomShiftName(name)) {
    return name || times || "-";
  }

  if (name && times) return `${name} (${times})`;
  return name || times || "-";
}

/** Keep stored shift name as-is; localize time digits for the active locale. */
export function formatLocalizedShiftLabel(
  shift: { shiftName?: string; startTime?: string; endTime?: string } | null | undefined,
  lng?: string | null
): string {
  if (!shift?.shiftName) return "-";
  const name = String(shift.shiftName).trim();

  // Custom name already includes times — only localize digits in the name.
  if (isCustomShiftName(name)) {
    return localizeDigitString(name, lng);
  }

  if (shift.startTime && shift.endTime) {
    const timeRange = localizeDigitString(
      `${shift.startTime} - ${shift.endTime}`,
      lng
    );
    return `${name} (${timeRange})`;
  }
  return name;
}
