/**
 * Attachments in support tickets, chat and notes: which files each place accepts (the old portal's
 * limits; the backend's upload address takes any file) and how a stored file is shown.
 */

/** The backend's MessageType (utils/enum.ts). */
export const MessageType = {
  TEXT: 1,
  IMAGE: 2,
  VIDEO: 3,
  AUDIO: 4,
  MULTIPLE: 5,
  LOCATION: 6,
  SYSTEM: 7,
  PDF: 8,
  DOCUMENT: 9,
} as const;

export type FileKind = "image" | "video" | "audio" | "pdf" | "document";

const MB = 1024 * 1024;

type KindRule = { types: readonly string[]; extensions: readonly string[]; maxBytes: number };

const kinds: Record<FileKind, Omit<KindRule, "maxBytes">> = {
  image: { types: ["image/jpeg", "image/png", "image/webp"], extensions: ["jpg", "jpeg", "png", "webp"] },
  video: {
    types: ["video/mp4", "video/x-msvideo", "video/avi", "video/quicktime", "video/x-matroska"],
    extensions: ["mp4", "avi", "mov", "mkv"],
  },
  audio: {
    types: ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/wav", "audio/x-wav", "audio/ogg", "audio/webm"],
    extensions: ["mp3", "m4a", "aac", "wav", "ogg", "webm"],
  },
  pdf: { types: ["application/pdf"], extensions: ["pdf"] },
  document: {
    types: ["application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    extensions: ["doc", "docx"],
  },
};

export type AttachmentPlace = "support" | "chat" | "notes" | "chatGroup";

/** Per place: allowed kinds with their size limit, how many files, and the upload folder. */
export const attachmentRules: Record<
  AttachmentPlace,
  { maxFiles: number; folder: string; sizes: Partial<Record<FileKind, number>> }
> = {
  // Support ticket chat (ChatPage.tsx): images 5 MB; video, pdf and Word 30 MB; up to 5.
  support: { maxFiles: 5, folder: "support", sizes: { image: 5 * MB, video: 30 * MB, pdf: 30 * MB, document: 30 * MB } },
  // Inbox (InboxPage.tsx): image 5 MB, video 30 MB, audio 15 MB, pdf and Word 30 MB; up to 5.
  chat: {
    maxFiles: 5,
    folder: "chat",
    sizes: { image: 5 * MB, video: 30 * MB, audio: 15 * MB, pdf: 30 * MB, document: 30 * MB },
  },
  // Notes (NoteFormModal.tsx): images or pdf, 5 MB each, up to 5.
  notes: { maxFiles: 5, folder: "document", sizes: { image: 5 * MB, pdf: 5 * MB } },
  // Chat group picture (InboxPage.tsx): one image up to 5 MB, in the "profile" folder.
  chatGroup: { maxFiles: 1, folder: "profile", sizes: { image: 5 * MB } },
};

export function extensionOf(name: string): string {
  const clean = name.split(/[?#]/)[0] ?? "";
  const dot = clean.lastIndexOf(".");
  return dot >= 0 ? clean.slice(dot + 1).toLowerCase() : "";
}

/** The kind of a file from its type, or its name when the browser gives no type. */
export function kindOf(file: { type?: string; name: string }): FileKind | null {
  const type = (file.type ?? "").toLowerCase();
  const extension = extensionOf(file.name);
  for (const [kind, rule] of Object.entries(kinds) as [FileKind, (typeof kinds)[FileKind]][]) {
    if (type && rule.types.includes(type)) return kind;
  }
  for (const [kind, rule] of Object.entries(kinds) as [FileKind, (typeof kinds)[FileKind]][]) {
    if (rule.extensions.includes(extension)) return kind;
  }
  return null;
}

/** The kind of a stored file (an S3 key or address), from its extension. */
export function kindOfKey(key: string): FileKind | "file" {
  return kindOf({ name: key }) ?? "file";
}

/** A type to send with the upload when the browser gave none. */
export function contentTypeOf(file: { type?: string; name: string }): string {
  if (file.type) return file.type;
  const kind = kindOf(file);
  const extension = extensionOf(file.name);
  if (!kind) return "application/octet-stream";
  const index = kinds[kind].extensions.indexOf(extension);
  return kinds[kind].types[Math.max(0, Math.min(index, kinds[kind].types.length - 1))] ?? "application/octet-stream";
}

export type FileProblem =
  | { kind: "tooMany"; max: number }
  | { kind: "wrongType"; name: string }
  | { kind: "tooBig"; name: string; maxMb: number };

/** Checks files about to be added to `already` attachments. The first problem, or null. */
export function checkFiles(
  place: AttachmentPlace,
  files: readonly { type?: string; name: string; size: number }[],
  already = 0,
): FileProblem | null {
  const rule = attachmentRules[place];
  if (already + files.length > rule.maxFiles) return { kind: "tooMany", max: rule.maxFiles };
  for (const file of files) {
    const kind = kindOf(file);
    const max = kind ? rule.sizes[kind] : undefined;
    if (!kind || max === undefined) return { kind: "wrongType", name: file.name };
    if (file.size <= 0 || file.size > max) return { kind: "tooBig", name: file.name, maxMb: Math.round(max / MB) };
  }
  return null;
}

/** The `accept` list for a file picker. */
export function acceptFor(place: AttachmentPlace): string {
  const allowed = Object.keys(attachmentRules[place].sizes) as FileKind[];
  return allowed.flatMap((kind) => [...kinds[kind].types, ...kinds[kind].extensions.map((extension) => `.${extension}`)]).join(",");
}

/** The message type for a set of attachments, as the old screens chose it. */
export function messageTypeFor(files: readonly FileKind[], place: AttachmentPlace): number {
  if (files.length === 0) return MessageType.TEXT;
  // The inbox marks several files as MULTIPLE; support tickets go by the first file.
  if (place === "chat" && files.length > 1) return MessageType.MULTIPLE;
  switch (files[0]) {
    case "video":
      return MessageType.VIDEO;
    case "audio":
      return MessageType.AUDIO;
    case "pdf":
      return MessageType.PDF;
    case "document":
      return MessageType.DOCUMENT;
    default:
      return MessageType.IMAGE;
  }
}

/** The file name to show for a stored key: `support/1700_ab-report.pdf` → `1700_ab-report.pdf`. */
export function fileNameOf(key: string): string {
  const clean = key.split(/[?#]/)[0] ?? "";
  return decodeURIComponent(clean.slice(clean.lastIndexOf("/") + 1)) || clean;
}

/** Full address of a stored file. Full addresses pass through; anything odd gives null. */
export function fileUrl(baseUrl: string, key: string): string | null {
  if (!key || typeof key !== "string") return null;
  if (/^https?:\/\//i.test(key)) return key;
  if (/^[a-z]+:/i.test(key) || key.includes("..")) return null;
  return `${baseUrl.replace(/\/+$/, "")}/${key.replace(/^\/+/, "")}`;
}

/** A safe file name for the upload address request. */
export function uploadName(name: string): string {
  return name.replace(/[^\w.-]+/g, "_").slice(0, 120) || "file";
}
