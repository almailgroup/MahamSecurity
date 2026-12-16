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
};

const text = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));

/** Keeps only the small summary the session needs. */
export function toSessionUser(user: BackendUser): SessionUser {
  return {
    id: text(user._id),
    name: text(user.name),
    email: text(user.email),
    mobile: text(user.mobile),
    photo: text(user.profileImage),
    userType: Number(user.userType) || 0,
    roleId: text(user.roleId),
    twoFactor: Number(user.google2faStatus) === 1,
  };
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
