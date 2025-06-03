import { z } from "zod";
import { Request } from "express";

export const taxSettingValidator = (req: Request) => {
  return z
    .object({
      countryId: z
        .string({
          required_error: req.t("validation.country_required"),
          invalid_type_error: req.t("validation.country_invalid"),
        })
        .min(1, req.t("validation.country_required")),

      taxSlabs: z
        .array(
          z.object({
            slab: z.object({
              from: z.any(),
              to: z.any().optional(),
            }),
            rate: z.any(),
          })
        )
        .min(1, req.t("validation.tax_slabs_required"))
        .transform((slabs, ctx) => {
          const errors: z.ZodIssue[] = [];

          slabs.forEach((slabEntry) => {
            const from = slabEntry?.slab?.from;
            const to = slabEntry?.slab?.to;
            const rate = slabEntry?.rate;

            if (typeof from !== 'number' || isNaN(from) || from < 0) {
              errors.push({
                code: z.ZodIssueCode.custom,
                path: ['from'],
                message: req.t("validation.slab_from_required"),
              });
            }

            if (to !== undefined && (typeof to !== 'number' || isNaN(to))) {
              errors.push({
                code: z.ZodIssueCode.custom,
                path: ['to'],
                message: req.t("validation.slab_to_invalid"),
              });
            }

            if (typeof rate !== 'number' || rate < 0 || rate > 100 || isNaN(rate)) {
              errors.push({
                code: z.ZodIssueCode.custom,
                path: ['rate'],
                message: req.t("validation.rate_invalid"),
              });
            }
          });

          if (errors.length > 0) {
            throw new z.ZodError(errors);
          }

          return slabs;
        }),
    });
};

export default {
    taxSettingValidator
};
