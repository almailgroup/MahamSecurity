/**
 * Attachments on news, announcements and emails: the old portal's rules (at most 5 files; PNG, JPG,
 * WebP or PDF; 5 MB each). Files go to storage first (presigned address → browser PUT), then the
 * save sends their storage keys. Pure helpers shared by the browser, the server actions and tests.
 */

export const MAX_FILES = 5;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const FILE_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"] as const;
export const FILE_ACCEPT = ".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf";
/** The storage folder the old portal uploads attachments to. */
export const FILE_FOLDER = "document";

/** A file that is already in storage. `key` is its storage key (the backend's `fileUrl`). */
export type StoredFile = {
  key: string;
  name: string;
  type: string;
  size: number;
  /** Storage key of a small preview (images only), or "". */
  thumbnail: string;
};

export type FileProblem = "tooMany" | "wrongType" | "tooBig";

/** The type, guessed from the name when the browser gives none. */
export function fileType(name: string, type: string): string {
  if (type) return type;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", pdf: "application/pdf" }[ext] ?? "";
}

export function isImageType(type: string): boolean {
  return type.startsWith("image/");
}

/** The first problem with adding `incoming` files to `current` ones, or null. */
export function checkNewFiles(
  current: number,
  incoming: ReadonlyArray<{ name: string; type: string; size: number }>,
): FileProblem | null {
  if (current + incoming.length > MAX_FILES) return "tooMany";
  for (const file of incoming) {
    if (!(FILE_TYPES as readonly string[]).includes(fileType(file.name, file.type))) return "wrongType";
    if (!(file.size > 0 && file.size <= MAX_FILE_BYTES)) return "tooBig";
  }
  return null;
}

/** A storage key the backend made for an attachment (`document/1700000000000_<md5>.pdf`). */
export const STORED_KEY = /^document\/\d+_[a-f0-9]{32}\.(png|jpe?g|webp|pdf)$/i;
/** Its thumbnail (`document/thumbnail/1700000000000_<md5>.webp`). */
export const THUMBNAIL_KEY = /^document\/thumbnail\/\d+_[a-f0-9]{32}\.webp$/i;

/** A name that is safe to show and store: no folders, no control characters, at most 255 characters. */
export function cleanFileName(name: string): string {
  const base = String(name ?? "").split(/[\\/]/).pop() ?? "";
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (clean || "file").slice(0, 255);
}

/** "2.4 MB", "830 KB". */
export function formatSize(bytes: number, formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string): {
  value: string;
  unit: "mb" | "kb";
} {
  if (bytes >= 1024 * 1024) return { value: formatNumber(bytes / (1024 * 1024), { maximumFractionDigits: 1 }), unit: "mb" };
  return { value: formatNumber(Math.max(1, Math.round(bytes / 1024))), unit: "kb" };
}

/** The backend's document records (`Document` model: name, fileUrl, fileType, fileSize, thumbnail). */
export function readStoredFiles(value: unknown): StoredFile[] {
  if (!Array.isArray(value)) return [];
  const out: StoredFile[] = [];
  for (const row of value) {
    if (typeof row !== "object" || row === null) continue;
    const record = row as Record<string, unknown>;
    const key = [record.fileUrl, record.path, record.url].find((item) => typeof item === "string" && item) as
      | string
      | undefined;
    if (!key) continue;
    const name =
      [record.name, record.fileName].find((item) => typeof item === "string" && item) ?? key.split("/").pop() ?? "file";
    const type = String(record.fileType ?? record.type ?? record.mimeType ?? "");
    out.push({
      key,
      name: String(name),
      type: fileType(String(name), type),
      size: Number(record.fileSize ?? record.size) || 0,
      thumbnail: typeof record.thumbnail === "string" ? record.thumbnail : "",
    });
  }
  return out;
}
