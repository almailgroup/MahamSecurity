/**
 * SOS alerts (inventory-admin-comms §11): rows of GET /sos/history and /sos/details/:id, the
 * `sosAlert` socket event, the date filter and the reply rules.
 */
import { z } from "zod";

import { first, readListParams, type SearchParams } from "@/lib/team/list-params";
import { isoDay } from "@/lib/team/dates";

export const REPLY_MIN = 2;
export const REPLY_MAX = 255;
/** The server sends alerts from the last 10 minutes on `getActiveSosAlerts`. */
export const ACTIVE_WINDOW_MS = 10 * 60 * 1000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const name = (value: unknown) => (isRecord(value) ? str(value.name).trim() : "");

export type SosResponse = { id: string; userId: string; name: string; message: string; createdAt: string };

export type Sos = {
  id: string;
  message: string;
  createdAt: string;
  sender: { id: string; name: string; photo: string; userType: number; roleName: string; guardType: string };
  company: string;
  site: string;
  supervisors: string[];
  address: string;
  latitude: number | null;
  longitude: number | null;
  responses: SosResponse[];
};

function toResponse(value: unknown, index: number): SosResponse | null {
  if (!isRecord(value)) return null;
  const user = isRecord(value.user) ? value.user : {};
  const message = str(value.message).trim();
  if (!message) return null;
  return {
    id: str(value._id) || `${str(value.createdAt)}-${index}`,
    userId: str(value.userId) || str(user._id),
    name: str(user.name).trim(),
    message,
    createdAt: str(value.createdAt),
  };
}

/** Newest first, like the old details modal. */
export function sortResponses(list: SosResponse[]): SosResponse[] {
  return [...list].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

function addressOf(value: unknown): string {
  if (!isRecord(value)) return typeof value === "string" ? value.trim() : "";
  const full = str(value.fullAddress).trim();
  if (full) return full;
  return [value.street, value.city, value.state, value.country].map(str).map((part) => part.trim()).filter(Boolean).join(", ");
}

export function toSos(value: unknown): Sos | null {
  if (!isRecord(value)) return null;
  const id = str(value._id);
  if (!id) return null;
  const sender = isRecord(value.sender) ? value.sender : {};
  const coordinates = isRecord(value.location) && Array.isArray(value.location.coordinates) ? value.location.coordinates : [];
  const longitude = Number(coordinates[0]);
  const latitude = Number(coordinates[1]);
  const located = coordinates.length >= 2 && Number.isFinite(latitude) && Number.isFinite(longitude) && !(latitude === 0 && longitude === 0);
  const supervisors = Array.isArray(value.siteSupervisors) ? value.siteSupervisors.map(name).filter(Boolean) : [];
  const single = name(value.siteSupervisor);
  return {
    id,
    message: str(value.message).trim(),
    createdAt: str(value.alertTime) || str(value.createdAt),
    sender: {
      id: str(sender._id) || str(value.userId),
      name: str(sender.name).trim(),
      photo: str(sender.profileImage),
      userType: Number(sender.userType) || 0,
      roleName: str(sender.roleName).trim(),
      guardType: str(sender.guardTypeTitle).trim(),
    },
    company: name(value.company),
    site: name(value.siteManagement),
    supervisors: supervisors.length > 0 ? supervisors : single ? [single] : [],
    address: addressOf(value.address),
    latitude: located ? latitude : null,
    longitude: located ? longitude : null,
    responses: sortResponses(
      (Array.isArray(value.responses) ? value.responses : []).map(toResponse).filter((entry): entry is SosResponse => entry !== null),
    ),
  };
}

export function toSosList(value: unknown): Sos[] {
  return (Array.isArray(value) ? value : []).map(toSos).filter((entry): entry is Sos => entry !== null);
}

/** `sosAlert`: `{ type: "new", data: <sos> }` or `{ type: "reply", data: { sosId, reply } }`. */
export type SosEvent = { type: "new"; sos: Sos } | { type: "reply"; sosId: string; response: SosResponse } | null;

export function readSosEvent(payload: unknown): SosEvent {
  if (!isRecord(payload) || !isRecord(payload.data)) return null;
  if (payload.type === "new") {
    const sos = toSos(payload.data);
    return sos ? { type: "new", sos } : null;
  }
  if (payload.type === "reply") {
    const sosId = str(payload.data.sosId);
    const response = toResponse(payload.data.reply, 0);
    return sosId && response ? { type: "reply", sosId, response } : null;
  }
  return null;
}

/* ---------------------------------------------------------------------------------------------- */

export type SosFilters = { start: string; end: string; page: number; limit: number };

export function readSosFilters(params: SearchParams): SosFilters {
  const { page, limit } = readListParams(params);
  let start = isoDay(first(params.start));
  let end = isoDay(first(params.end));
  if (start && end && start > end) [start, end] = [end, start];
  return { start, end, page, limit };
}

export const replySchema = z.object({
  message: z.string().trim().min(REPLY_MIN, "sos.errors.replyShort").max(REPLY_MAX, "sos.errors.replyLong"),
});

/** Who sent it, in words: guard type, role name, or the account type. */
export function senderRoleKey(userType: number): "guard" | "site" | "supervisor" | "company" | "staff" | "account" {
  switch (userType) {
    case 5:
      return "guard";
    case 6:
      return "site";
    case 8:
      return "supervisor";
    case 3:
      return "company";
    case 4:
      return "staff";
    default:
      return "account";
  }
}
