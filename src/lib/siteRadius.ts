/** Leaflet circle uses meters; when the form is empty, show a small default ring. */
export const MAP_PREVIEW_FALLBACK_METERS = 100;

/** API and MongoDB store `allowedRadius` in kilometers. */
export const MIN_RADIUS_KM = 0.001;
export const MAX_RADIUS_KM = 100;

/** Defensive fallback if parse runs after failed validation (should not happen). */
export const DEFAULT_SITE_RADIUS_KM = 0.1;

/**
 * Strip letters/symbols while typing; allow digits and at most one `.` or `,` as decimal separator.
 */
export function sanitizeKmRadiusInput(raw: string): string {
    const s = String(raw ?? "").replace(/[^\d.,]/g, "");
    let sepUsed = false;
    let out = "";
    for (const ch of s) {
        if (ch >= "0" && ch <= "9") {
            out += ch;
        } else if ((ch === "." || ch === ",") && !sepUsed) {
            sepUsed = true;
            out += ch;
        }
    }
    return out;
}

/**
 * Form string → number stored in API/DB (kilometers).
 */
export function parseKmInputToStoredKm(input: unknown): number {
    const raw = String(input ?? "").trim();
    if (raw === "") return DEFAULT_SITE_RADIUS_KM;
    const km = Number(raw.replace(",", "."));
    if (!Number.isFinite(km) || km < MIN_RADIUS_KM || km > MAX_RADIUS_KM) {
        return DEFAULT_SITE_RADIUS_KM;
    }
    return km;
}

/**
 * API value (km) → string for the form field.
 */
export function storedKmToInputString(km: unknown): string {
    if (km == null || km === undefined) return "";
    const n = Number(km);
    if (!Number.isFinite(n)) return "";
    return String(n);
}

/**
 * Form km input → meters for `SiteLocationPicker` (Google Maps circle preview).
 */
export function kmInputToMetersForMapPreview(kmInput: unknown): number {
    const raw = String(kmInput ?? "").trim();
    if (raw === "") return MAP_PREVIEW_FALLBACK_METERS;
    const km = Number(raw.replace(",", "."));
    if (!Number.isFinite(km) || km < MIN_RADIUS_KM) return MAP_PREVIEW_FALLBACK_METERS;
    return Math.min(MAX_RADIUS_KM * 1000, Math.max(MIN_RADIUS_KM * 1000, km * 1000));
}
