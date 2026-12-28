/**
 * Small pieces the operations pages share: stored files, names in the page language, people,
 * a company-zone date and time as an instant, and the files each form accepts (the old portal's
 * limits and the server's where it has them). Pure, so the server maps once and tests can check it.
 */
import { isoDay, zonedMidnightIso } from "@/lib/companies/dates";
import { extensionOf, fileUrl } from "@/lib/media/files";
import { arr, idOf, num, obj, str } from "@/lib/time/read";

export const OBJECT_ID = /^[a-f0-9]{24}$/i;
export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export type Ref = { id: string; name: string };

export type FileShape = "image" | "pdf" | "video" | "document" | "file";

/** A stored file: its key (sent back as it is on edit), a full address to open it, and what it is. */
export type OpsFile = { id: string; name: string; key: string; url: string | null; type: string; size: number; shape: FileShape };

const IMAGE = ["jpg", "jpeg", "png", "webp", "gif", "svg"];
const VIDEO = ["mp4", "mov", "avi", "mkv"];

export function shapeOf(name: string, type = ""): FileShape {
  const lower = type.toLowerCase();
  const extension = extensionOf(name);
  if (lower.startsWith("image/") || IMAGE.includes(extension)) return "image";
  if (lower === "application/pdf" || extension === "pdf") return "pdf";
  if (lower.startsWith("video/") || VIDEO.includes(extension)) return "video";
  if (["doc", "docx"].includes(extension) || lower.includes("word")) return "document";
  return "file";
}

/** `document` / `documents` / `photos` rows: `{ _id, name, fileUrl | path, fileType | type, fileSize | size }`. */
export function toFiles(value: unknown, imageBase: string): OpsFile[] {
  return arr(value)
    .map((entry) => {
      const row = obj(entry);
      const key = str(row.fileUrl ?? row.path ?? row.url).trim();
      const name = str(row.name).trim() || key.split("/").pop() || "";
      const type = str(row.fileType ?? row.type);
      return {
        id: idOf(row) || key,
        name,
        key,
        url: key ? fileUrl(imageBase, key) : null,
        type,
        size: num(row.fileSize ?? row.size) ?? 0,
        shape: shapeOf(key || name, type),
      };
    })
    .filter((file) => file.key);
}

/** A full address for one stored key, or null. */
export const fileUrlOf = (key: unknown, imageBase: string): string | null => {
  const text = str(key).trim();
  return text ? fileUrl(imageBase, text) : null;
};

/** A title stored in several languages (`{ en, ar, hi, ur }`) or as one text, in the page language. */
export function localText(value: unknown, lang: string): string {
  if (typeof value === "string") return value;
  const record = obj(value);
  return str(record[lang]) || str(record.en) || str(record.ar) || "";
}

/** `{ _id, name }` or an id. */
export function person(value: unknown): Ref | null {
  const record = obj(value);
  const id = idOf(value);
  const name = str(record.name ?? record.companyName);
  return id || name ? { id, name } : null;
}

/** A day and a time of day in the company's zone as an ISO instant ("" when either is missing). */
export function zonedInstant(ymd: string, hhmm: string, zone: string): string {
  if (!isoDay(ymd) || !HHMM.test(hhmm)) return "";
  const midnight = zonedMidnightIso(ymd, zone);
  if (!midnight) return "";
  const [hours, minutes] = hhmm.split(":").map(Number) as [number, number];
  return new Date(Date.parse(midnight) + hours * 3_600_000 + minutes * 60_000).toISOString();
}

/** A body document the backend reads (`path` for most, `fileUrl` for deliveries and assets). */
export type UploadedFile = { name: string; key: string; type: string; size: number };

export function documentBody(file: UploadedFile) {
  return { name: file.name, path: file.key, fileUrl: file.key, type: file.type, fileType: file.type, size: file.size, fileSize: file.size, thumbnail: null };
}

/* ------------------------------------------------------------------------------------------ */
/* Files each form accepts                                                                    */
/* ------------------------------------------------------------------------------------------ */

const MB = 1024 * 1024;

export type UploadPlace = "incident" | "task" | "note" | "delivery" | "asset" | "complaint";

export type UploadRule = {
  maxFiles: number;
  /** Mime types and the extensions that go with them. */
  types: readonly string[];
  extensions: readonly string[];
  /** Per file; videos may have their own limit. */
  maxBytes: number;
  videoBytes?: number;
  /** All files together (tasks: 5 MB in all, as the old form). */
  totalBytes?: number;
  folder: "document" | "asset";
};

const IMAGES = ["image/jpeg", "image/png", "image/webp"] as const;
const PDF = ["application/pdf"] as const;
const WORD = ["application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"] as const;
const VIDEOS = ["video/mp4", "video/quicktime", "video/x-msvideo", "video/avi"] as const;

export const uploadRules: Record<UploadPlace, UploadRule> = {
  /** IncidentReportForm: png, jpg, jpeg, webp, pdf; 5 MB each; up to 5. */
  incident: { maxFiles: 5, types: [...IMAGES, ...PDF], extensions: ["png", "jpg", "jpeg", "webp", "pdf"], maxBytes: 5 * MB, folder: "document" },
  /** TaskModal: the same kinds, 5 MB each and 5 MB in all. */
  task: { maxFiles: 5, types: [...IMAGES, ...PDF], extensions: ["png", "jpg", "jpeg", "webp", "pdf"], maxBytes: 5 * MB, totalBytes: 5 * MB, folder: "document" },
  /** NoteFormModal: images or pdf, 5 MB each, up to 5. */
  note: { maxFiles: 5, types: [...IMAGES, ...PDF], extensions: ["png", "jpg", "jpeg", "webp", "pdf"], maxBytes: 5 * MB, folder: "document" },
  /** deliveryValidator: png, jpg, jpeg, webp, pdf, doc, docx; the form keeps 5 MB each; up to 5. */
  delivery: { maxFiles: 5, types: [...IMAGES, ...PDF, ...WORD], extensions: ["png", "jpg", "jpeg", "webp", "pdf", "doc", "docx"], maxBytes: 5 * MB, folder: "document" },
  /** assetValidator: photos (jpeg, png, webp), 5 MB, up to 5, folder `asset`. */
  asset: { maxFiles: 5, types: [...IMAGES], extensions: ["png", "jpg", "jpeg", "webp"], maxBytes: 5 * MB, folder: "asset" },
  /** ComplainModal: images 5 MB and videos (mp4, mov, avi) 30 MB, up to 5. */
  complaint: {
    maxFiles: 5,
    types: [...IMAGES, ...VIDEOS],
    extensions: ["png", "jpg", "jpeg", "webp", "mp4", "mov", "avi"],
    maxBytes: 5 * MB,
    videoBytes: 30 * MB,
    folder: "document",
  },
};

export type UploadProblem =
  | { kind: "tooMany"; max: number }
  | { kind: "wrongType"; name: string }
  | { kind: "tooBig"; name: string; maxMb: number }
  | { kind: "tooBigTogether"; maxMb: number };

export function isUploadPlace(value: unknown): value is UploadPlace {
  return typeof value === "string" && value in uploadRules;
}

/** The type to send for a file (the browser's, else from its name). */
export function uploadType(place: UploadPlace, file: { name: string; type?: string }): string {
  const rule = uploadRules[place];
  if (file.type && rule.types.includes(file.type)) return file.type;
  const extension = extensionOf(file.name);
  const byExtension: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    mp4: "video/mp4",
    mov: "video/quicktime",
    avi: "video/x-msvideo",
  };
  return byExtension[extension] ?? file.type ?? "";
}

/** Checks files about to join `already` (count and bytes of the files the form holds). */
export function checkUploads(
  place: UploadPlace,
  files: readonly { name: string; type?: string; size: number }[],
  already: { count: number; bytes: number } = { count: 0, bytes: 0 },
): UploadProblem | null {
  const rule = uploadRules[place];
  if (already.count + files.length > rule.maxFiles) return { kind: "tooMany", max: rule.maxFiles };
  let total = already.bytes;
  for (const file of files) {
    const type = uploadType(place, file);
    if (!rule.types.includes(type) || !rule.extensions.includes(extensionOf(file.name))) return { kind: "wrongType", name: file.name };
    const max = type.startsWith("video/") && rule.videoBytes ? rule.videoBytes : rule.maxBytes;
    if (file.size <= 0 || file.size > max) return { kind: "tooBig", name: file.name, maxMb: Math.round(max / MB) };
    total += file.size;
  }
  if (rule.totalBytes && total > rule.totalBytes) return { kind: "tooBigTogether", maxMb: Math.round(rule.totalBytes / MB) };
  return null;
}

export const acceptFor = (place: UploadPlace) => uploadRules[place].extensions.map((extension) => `.${extension}`).join(",");

/** Files sent with a form as a hidden JSON field: `[{ name, key, type, size }]`, checked. */
export function readUploaded(value: unknown, max = 5): UploadedFile[] | null {
  let list: unknown = value;
  if (typeof value === "string") {
    if (!value.trim()) return [];
    try {
      list = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(list) || list.length > max) return null;
  const out: UploadedFile[] = [];
  for (const entry of list) {
    const row = obj(entry);
    const key = str(row.key).trim();
    // Storage keys only (folder/name), never an address from elsewhere.
    if (!/^[\w-]+(\/[\w.-]+)+$/.test(key) || key.includes("..")) return null;
    out.push({ name: str(row.name).slice(0, 200) || key.split("/").pop() || "file", key, type: str(row.type).slice(0, 120), size: num(row.size) ?? 0 });
  }
  return out;
}

/** Ids of kept files sent as a hidden field ("a,b"). */
export const idList = (value: unknown): string[] =>
  String(typeof value === "string" ? value : "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => OBJECT_ID.test(id));
