/*
 * ONLY_EMAIL_TO: for a test copy of the server, which runs on a copy of the real data.
 * When it is set (a comma-separated list of addresses), emails go only to those addresses and
 * every other email is skipped, so testing never reaches real customers.
 * Not set: every email is sent, as before.
 */

type Env = Record<string, string | undefined>;

/** The bare, lower-case address from "Name <a@b.com>" or "a@b.com". */
function bareAddress(value: string): string {
    const trimmed = value.trim();
    const match = trimmed.match(/<([^>]+)>/);
    return (match?.[1] ?? trimmed).trim().toLowerCase();
}

function addressList(value: unknown): string[] {
    const items = Array.isArray(value) ? value : [value];
    return items
        .flatMap((item) => (typeof item === "string" ? item.split(",") : []))
        .map(bareAddress)
        .filter(Boolean);
}

/** The ONLY_EMAIL_TO list, or null when it is not set. */
export function emailAllowlist(env: Env = process.env): Set<string> | null {
    const list = addressList(env.ONLY_EMAIL_TO ?? "");
    return list.length > 0 ? new Set(list) : null;
}

/**
 * True when an email to these recipients may be sent: always when ONLY_EMAIL_TO is not set,
 * otherwise only when every recipient is on the list.
 */
export function emailAllowed(to: unknown, env: Env = process.env): boolean {
    const allowlist = emailAllowlist(env);
    if (!allowlist) return true;
    const recipients = addressList(to);
    return recipients.length > 0 && recipients.every((address) => allowlist.has(address));
}

/** "a***@example.com", for log lines that must not hold whole addresses. */
export function maskEmail(value: unknown): string {
    const address = typeof value === "string" ? bareAddress(value) : "";
    const [user, domain] = address.split("@");
    if (!user || !domain) return "(no address)";
    return `${user[0]}***@${domain}`;
}

/** Skips the email with one log line when ONLY_EMAIL_TO does not allow it. */
export function allowOrSkipEmail(to: unknown, what: string, env: Env = process.env): boolean {
    if (emailAllowed(to, env)) return true;
    console.info(`Email skipped (${what} to ${maskEmail(Array.isArray(to) ? to[0] : to)}): not on ONLY_EMAIL_TO.`);
    return false;
}
