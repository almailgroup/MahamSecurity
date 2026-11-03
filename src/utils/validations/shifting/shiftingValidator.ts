import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";
import { findShiftById } from "../../helper/userHelper";
import { findOverlappingShift } from "../../helper/shiftTimeConflictHelper";

const baseShiftingSchema = (req: Request) =>
  z.object({
    siteId: objectIdValidator(req, "siteId").optional(),
    siteManagementId: objectIdValidator(req, "siteManagementId").optional(),
    shiftName: z
      .string({
        required_error: req.t("validation.shift_name_required"),
        invalid_type_error: req.t("validation.shift_name_string"),
      })
      .min(2, req.t("validation.shift_name_min_length"))
      .max(55, req.t("validation.shift_name_max_length"))
      .regex(/^[\p{L}\p{M}0-9\s:_().-]+$/u, {
        message: req.t("validation.shift_name_format"),
      })
      .transform((val) => val.trim()),
    startTime: z
      .string({ required_error: req.t("validation.start_time_required") })
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, req.t("validation.time_format")),
    endTime: z
      .string({ required_error: req.t("validation.end_time_required") })
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, req.t("validation.time_format")),
    description: z.string().optional(),
  });

const shiftingValidator = (req: Request) =>
  baseShiftingSchema(req).superRefine(async (data, ctx) => {
    const siteManagementId = data.siteManagementId || data.siteId;
    if (!siteManagementId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.siteId_required") || "Site is required",
        path: ["siteManagementId"],
      });
      return;
    }
    // Same name / partial overlap allowed. Block only identical start+end on same site.
    if (data.startTime === data.endTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.start_time_and_end_time_cannot_be_same"),
        path: ["endTime"],
      });
      return;
    }
    const overlap = await findOverlappingShift({
      siteManagementId,
      startTime: data.startTime,
      endTime: data.endTime,
    });
    if (overlap) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          req.t("shifting.Shift_conflict") ||
          "A shift with the same start and end time already exists for this site.",
        path: ["startTime"],
      });
    }
  });

const updateShiftingValidator = (req: Request) =>
  baseShiftingSchema(req)
    .partial()
    .extend({
      shiftingId: objectIdValidator(req, "shiftingId"),
    })
    .superRefine(async (data, ctx) => {
      const existing = await findShiftById(data?.shiftingId);
      const siteManagementId =
        data?.siteManagementId ||
        data?.siteId ||
        (existing?.siteManagementId != null
          ? String(existing.siteManagementId)
          : undefined);
      const startTime = data.startTime || existing?.startTime;
      const endTime = data.endTime || existing?.endTime;

      if (startTime && endTime && startTime === endTime) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.start_time_and_end_time_cannot_be_same"),
          path: ["endTime"],
        });
        return;
      }

      if (siteManagementId && startTime && endTime) {
        const overlap = await findOverlappingShift({
          siteManagementId,
          startTime,
          endTime,
          excludeId: data.shiftingId,
        });
        if (overlap) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              req.t("shifting.Shift_conflict") ||
              "A shift with the same start and end time already exists for this site.",
            path: ["startTime"],
          });
        }
      }
    });

export default { shiftingValidator, updateShiftingValidator };
