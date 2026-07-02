/**
 * Normalize week-off day numbers: unique integers 0–6 only, sorted ascending.
 * 0 = Sunday … 6 = Saturday (moment.js convention). Stored on Guard.weekOffDays.
 */
export function normalizeWeekOffDays(input: unknown): number[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const seen = new Set<number>();
  const result: number[] = [];

  for (const value of input) {
    const day = Number(value);
    if (!Number.isInteger(day) || day < 0 || day > 6 || seen.has(day)) {
      continue;
    }
    seen.add(day);
    result.push(day);
    if (result.length >= 7) {
      break;
    }
  }

  return result.sort((a, b) => a - b);
}

export function areWeekOffDaysEqual(first: unknown, second: unknown): boolean {
  const left = normalizeWeekOffDays(first);
  const right = normalizeWeekOffDays(second);
  return left.length === right.length && left.every((day, index) => day === right[index]);
}
