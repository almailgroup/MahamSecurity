/** The `sosAlert` socket event, as the old dashboard reads it. */

export type Alert = { id: string; name: string; message: string; at: number };

export const TEN_MINUTES = 10 * 60 * 1000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** `{ type: "new", data: { _id, message, createdAt, sender: { name } } }` → an alert, or null. */
export function toAlert(payload: unknown): Alert | null {
  if (!isRecord(payload) || payload.type !== "new" || !isRecord(payload.data)) return null;
  const data = payload.data;
  const id = typeof data._id === "string" ? data._id : "";
  if (!id) return null;
  const at = new Date(
    typeof data.createdAt === "string" || typeof data.createdAt === "number" ? data.createdAt : Date.now(),
  );
  const sender = isRecord(data.sender) ? data.sender : {};
  return {
    id,
    name: typeof sender.name === "string" ? sender.name : "",
    message: typeof data.message === "string" ? data.message.trim() : "",
    at: Number.isNaN(at.getTime()) ? Date.now() : at.getTime(),
  };
}
