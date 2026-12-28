import type { SessionUser } from "./types";

/** The user object the backend returns at sign-in (`data.user`) and from GET /user/get-profile. */
export type BackendUser = {
  _id?: unknown;
  name?: unknown;
  email?: unknown;
  mobile?: unknown;
  profileImage?: unknown;
  userType?: unknown;
  roleId?: unknown;
  google2faStatus?: unknown;
  attendanceTimezone?: unknown;
  /** GET /user/get-profile for a company owner: the company's own details. */
  companyDetails?: unknown;
};

const text = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));

/** Keeps only the small summary the session needs. */
export function toSessionUser(user: BackendUser): SessionUser {
  const summary: SessionUser = {
    id: text(user._id),
    name: text(user.name),
    email: text(user.email),
    mobile: text(user.mobile),
    photo: text(user.profileImage),
    userType: Number(user.userType) || 0,
    roleId: text(user.roleId),
    twoFactor: Number(user.google2faStatus) === 1,
  };
  if (user.attendanceTimezone !== undefined) summary.attendanceTimezone = text(user.attendanceTimezone);
  // A company owner's account is the company (companyId is the owner's own id in the backend).
  if (summary.userType === 3) summary.company = { id: summary.id, name: companyNameOf(user) || summary.name };
  return summary;
}

/** The company name from get-profile's `companyDetails` (`companyName` or `name`), or "". */
export function companyNameOf(user: BackendUser): string {
  const details = user.companyDetails;
  if (typeof details !== "object" || details === null) return "";
  const record = details as Record<string, unknown>;
  return text(record.companyName ?? record.name).trim();
}

/** Full address of a stored image: the backend keeps keys like `profile/123-photo.webp`. */
export function imageUrl(baseUrl: string, keyOrUrl: string): string | null {
  if (!keyOrUrl) return null;
  if (/^https?:\/\//i.test(keyOrUrl)) return keyOrUrl;
  return `${baseUrl}/${keyOrUrl.replace(/^\/+/, "")}`;
}

/**
 * Where the backend puts a photo's thumbnail: `profile/1700_ab.png` → `profile/thumbnail/1700_ab.webp`
 * (buildS3ThumbnailKey in the backend). Null for full addresses and empty values.
 */
export function thumbnailKey(key: string): string | null {
  if (!key || /^https?:\/\//i.test(key)) return null;
  const slash = key.lastIndexOf("/");
  const folder = slash >= 0 ? key.slice(0, slash) : "";
  const file = key.slice(slash + 1);
  const base = file.includes(".") ? file.slice(0, file.lastIndexOf(".")) : file;
  if (!base) return null;
  return `${folder ? `${folder}/` : ""}thumbnail/${base}.webp`;
}
