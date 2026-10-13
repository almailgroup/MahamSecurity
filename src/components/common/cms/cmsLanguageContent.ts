import DOMPurify from "dompurify";
import { CONTENT_POLICY_LANGS, type ContentPolicyLang } from "@/constants/contentPolicyLanguages";

export type CmsLanguageDrafts = Record<ContentPolicyLang, string>;

export const emptyCmsDrafts = (): CmsLanguageDrafts => ({
    en: "",
    ar: "",
    hi: "",
    ur: "",
});

/** An image with a real src is content even when the editor has no text. */
const hasCmsImage = (html: string) => {
    const imgTags = html.match(/<img\b[^>]*>/gi) ?? [];
    return imgTags.some((tag) => {
        const src = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/i);
        const value = (src?.[1] ?? src?.[2] ?? src?.[3] ?? "").trim();
        return value.length > 0;
    });
};

export const CMS_DESCRIPTION_MAX = 5000;

export const cmsPlainTextLength = (value: string | undefined) => {
    const cleanValue = DOMPurify.sanitize(value || "", { ALLOWED_TAGS: [] })
        .replace(/\u00a0/g, " ")
        .trim();
    return cleanValue.length;
};

export const isCmsRichTextEmpty = (value: string | undefined) => {
    const html = value || "";
    if (hasCmsImage(html)) return false;
    const cleanValue = DOMPurify.sanitize(html, { ALLOWED_TAGS: [] })
        .replace(/\u00a0/g, " ")
        .trim();
    return cleanValue.length === 0;
};

export const draftsFromCms = (cms: any): CmsLanguageDrafts => ({
    en: cms?.en?.description || "",
    ar: cms?.ar?.description || "",
    hi: cms?.hi?.description || "",
    ur: cms?.ur?.description || "",
});

/** Each language keeps its own text. Save is blocked while any language is empty or over the limit. */
export const resolveCmsDescriptions = (drafts: CmsLanguageDrafts) => {
    const descriptions: CmsLanguageDrafts = { ...drafts };
    const missing = CONTENT_POLICY_LANGS.filter((lang) => isCmsRichTextEmpty(descriptions[lang]));
    const tooLong = CONTENT_POLICY_LANGS.filter((lang) => cmsPlainTextLength(descriptions[lang]) > CMS_DESCRIPTION_MAX);
    return { descriptions, missing, tooLong };
};
