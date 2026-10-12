export type GraceTranslate = (key: string, options?: Record<string, unknown>) => string;

export function graceText(
  t: GraceTranslate | undefined,
  key: string,
  fallback: string,
  options?: Record<string, unknown>
) {
  if (!t) return fallback;
  return String(t(`grace_settings.${key}`, { defaultValue: fallback, ...(options || {}) }));
}
