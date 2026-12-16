import { isLocale, stripLocale } from "@/i18n/config";

/** Pages a person is never sent back to after signing in. */
const NOT_A_DESTINATION = ["/login", "/forgot-password"];

/**
 * The page to open after signing in, from the `next` query value. Only same-site relative paths
 * (`/en/companies?page=2`) are accepted; anything else (other sites, `//host`, `/\host`, scripts,
 * the sign-in pages) gives null, and the caller opens the Dashboard.
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || value.length > 1000) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value, "http://same.invalid");
  } catch {
    return null;
  }
  if (url.origin !== "http://same.invalid") return null;
  const first = url.pathname.split("/")[1];
  if (!isLocale(first)) return null;
  const rest = stripLocale(url.pathname);
  if (NOT_A_DESTINATION.some((path) => rest === path || rest.startsWith(`${path}/`))) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}
