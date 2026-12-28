import type Redis from "ioredis";

/*
 * Who may delete a stored file through POST /upload/delete-s3-file.
 *
 * Upload keys carry no owner ("<folder>/<13-digit time>_<md5>.<ext>"), so before this anyone
 * signed in could delete any stored file whose name they knew. Now the server remembers, for
 * 30 days, which account it gave each upload key to (getUploadSignedUrl), and the delete only
 * removes files whose key that same account was given. That covers what the apps use the
 * route for: removing a file the person just added and then took out of a form, and their
 * own recent uploads. Thumbnails keep the original's name, so they follow the same rule.
 * Anything else is left in storage and the request still succeeds, so no app shows an error.
 */
export const UPLOAD_OWNER_SECONDS = 30 * 24 * 60 * 60;

const TOKEN = /(\d{13}_[a-f0-9]{32})/i;

/** The "<time>_<md5>" part of an upload key, a stored URL or a thumbnail key. */
export function uploadToken(keyOrUrl: unknown): string | null {
    if (typeof keyOrUrl !== "string") return null;
    const match = TOKEN.exec(keyOrUrl);
    return match ? match[1].toLowerCase() : null;
}

const ownerKey = (token: string) => `upload_owner:${token}`;

export function createUploadOwnership(redis: Pick<Redis, "set" | "get">) {
    /** Remembers that this account was given this upload key. */
    async function record(fileKey: string, userId: string): Promise<void> {
        const token = uploadToken(fileKey);
        if (!token || !userId) return;
        await redis.set(ownerKey(token), userId, "EX", UPLOAD_OWNER_SECONDS);
    }

    /** True only for a file whose upload key this account was given in the last 30 days. */
    async function mayDelete(keyOrUrl: unknown, userId: string): Promise<boolean> {
        const token = uploadToken(keyOrUrl);
        if (!token || !userId) return false;
        return (await redis.get(ownerKey(token))) === userId;
    }

    return { record, mayDelete };
}

/**
 * The full path of a file in the local uploads folder, or null when the name would reach
 * outside it (such as "../.env"), is absolute, or is empty.
 */
export function pathInsideFolder(folder: string, name: unknown, resolve: (...parts: string[]) => string, sep: string): string | null {
    if (typeof name !== "string" || !name.trim() || name.includes("\0")) return null;
    const root = resolve(folder);
    const full = resolve(root, name);
    return full.startsWith(root + sep) ? full : null;
}
