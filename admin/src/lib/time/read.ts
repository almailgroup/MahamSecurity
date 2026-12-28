/** Small, forgiving readers for the backend's answers (missing or odd values become empty). */

export type Raw = Record<string, unknown>;

export const obj = (value: unknown): Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Raw) : {};

export const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export const str = (value: unknown): string =>
  typeof value === "string" ? value : typeof value === "number" && Number.isFinite(value) ? String(value) : "";

/** A number, or null for empty and odd values. */
export function num(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/** An id from `"abc"` or `{ _id: "abc" }`. */
export function idOf(value: unknown): string {
  if (typeof value === "string") return value;
  const record = obj(value);
  return str(record._id ?? record.id);
}

/** An instant as an ISO string, or "" (the backend sends ISO strings; Date objects pass too). */
export function instant(value: unknown): string {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  if (typeof value !== "string" || !value.trim()) return "";
  return Number.isNaN(Date.parse(value)) ? "" : value;
}

/** A person or site reference `{ _id, name }`, or null when there is none. */
export function ref(value: unknown): { id: string; name: string } | null {
  const record = obj(value);
  const id = idOf(record);
  const name = str(record.name);
  return id || name ? { id, name } : null;
}

/** "HH:mm" clock text as the backend stores it ("22:00"), or "" when it is not one. */
export function clock(value: unknown): string {
  const text = str(value).trim();
  const match = /^(\d{1,2}):(\d{2})/.exec(text);
  if (!match) return "";
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return "";
  return `${String(hours).padStart(2, "0")}:${match[2]}`;
}
