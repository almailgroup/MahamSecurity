/** ISO-style codes used for CMS / leave-policy rich-text variants (API `lang` query/body). */
export const CONTENT_POLICY_LANGS = ["en", "ar", "hi", "ur"] as const;
export type ContentPolicyLang = (typeof CONTENT_POLICY_LANGS)[number];
