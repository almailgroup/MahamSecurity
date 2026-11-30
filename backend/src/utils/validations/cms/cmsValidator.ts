import { z } from "zod";
import { Request } from "express";
import { CmsType } from "../../enum";

const CMS_DESCRIPTION_MAX = 5000;
const CMS_TYPES = [CmsType.PRIVACY_POLICY, CmsType.TERMS_AND_CONDITIONS, CmsType.EULA];

/** An image with a real src is content even when the description has no text. */
const hasCmsImage = (html: string) => {
    const imgTags = html.match(/<img\b[^>]*>/gi) ?? [];
    return imgTags.some((tag) => {
        const src = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/i);
        const value = (src?.[1] ?? src?.[2] ?? src?.[3] ?? "").trim();
        return value.length > 0;
    });
};

const cmsPlainText = (value: string) => value.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").trim();

const cmsDescriptionSchema = (req: Request) =>
    z.preprocess(
        (val) => (typeof val === "string" ? val.trim() : val),
        z
            .string({
                required_error: req.t("validation.description_required"),
            })
            .refine((value) => {
                if (hasCmsImage(value)) return true;
                return cmsPlainText(value).length > 0;
            }, req.t("validation.description_required"))
            .refine(
                (value) => cmsPlainText(value).length <= CMS_DESCRIPTION_MAX,
                req.t("validation.cms_description_max")
            )
    );

export const cmsValidator = (req: Request) =>
    z.object({
        type: z
            .number({
                required_error: req.t("validation.type_required"),
                invalid_type_error: req.t("validation.type_invalid"),
            })
            .int(req.t("validation.type_invalid"))
            .refine((value) => CMS_TYPES.includes(value), req.t("validation.type_invalid")),
        descriptions: z.object({
            en: cmsDescriptionSchema(req),
            ar: cmsDescriptionSchema(req),
            hi: cmsDescriptionSchema(req),
            ur: cmsDescriptionSchema(req),
        }),
    });

export default {
    cmsValidator
};
