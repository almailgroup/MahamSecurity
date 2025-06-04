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
              from: z.number().optional(),
              to: z.number().optional(),
            }),
            rate: z.number()
              .min(0, req.t("validation.rate_invalid"))
              .max(100, req.t("validation.rate_invalid")),
          })
        )
        .min(1, req.t("validation.tax_slabs_required"))
        .superRefine((slabs, ctx) => {
          const errors: z.ZodIssue[] = [];

          for (let i = 0; i < slabs.length; i++) {
            const { slab, rate } = slabs[i];
            const isFirst = i === 0;
            const isLast = i === slabs.length - 1;
            const hasFrom = typeof slab.from === 'number';
            const hasTo = typeof slab.to === 'number';

            // First slab: must only have `to`
            if (isFirst) {
              if (hasFrom) {
                errors.push({
                  code: z.ZodIssueCode.custom,
                  path: ["from"],
                  message: req.t("validation.slab_from_should_be_empty_first"),
                });
              }
              if (!hasTo) {
                errors.push({
                  code: z.ZodIssueCode.custom,
                  path: ["to"],
                  message: req.t("validation.slab_to_required_first"),
                });
              }
            }

            // Last slab: must only have `from`
            else if (isLast) {
              if (!hasFrom) {
                errors.push({
                  code: z.ZodIssueCode.custom,
                  path: ["from"],
                  message: req.t("validation.slab_from_required_last"),
                });
              }
              if (hasTo) {
                errors.push({
                  code: z.ZodIssueCode.custom,
                  path: ["to"],
                  message: req.t("validation.slab_to_should_be_empty_last"),
                });
              }
            }

            // Middle slabs: must have both `from` and `to`
            else {
              if (!hasFrom) {
                errors.push({
                  code: z.ZodIssueCode.custom,
                  path: ["from"],
                  message: req.t("validation.slab_from_required"),
                });
              }
              if (!hasTo) {
                errors.push({
                  code: z.ZodIssueCode.custom,
                  path: ["to"],
                  message: req.t("validation.slab_to_required"),
                });
              }

              if (hasFrom && hasTo && slab.from >= slab.to) {
                errors.push({
                  code: z.ZodIssueCode.custom,
                  path: ["slab"],
                  message: req.t("validation.slab_range_invalid"),
                });
              }
            }

            if (typeof rate !== 'number' || isNaN(rate) || rate < 0 || rate > 100) {
              errors.push({
                code: z.ZodIssueCode.custom,
                path: ["rate"],
                message: req.t("validation.rate_invalid"),
              });
            }
          }

          // Check for overlaps between slabs
          for (let i = 1; i < slabs.length; i++) {
            const prev = slabs[i - 1].slab;
            const curr = slabs[i].slab;

            if (
              typeof prev.to === 'number' &&
              typeof curr.from === 'number' &&
              prev.to >= curr.from
            ) {
              errors.push({
                code: z.ZodIssueCode.custom,
                path: ["from"],
                message: req.t("validation.slab_overlap"),
              });
            }
          }

          if (errors.length > 0) {
            throw new z.ZodError(errors);
          }
        }),
    });
};

export default {
  taxSettingValidator,
};
