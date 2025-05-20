import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";
import {
  findUserByType,
  findShiftByName,
  shiftExists,
} from "../../helper/userHelper";
import { UserType } from "../../enum";

const baseShiftingSchema = (req: Request) =>
  z.object({
    siteId: objectIdValidator(req, "siteId"),
    shiftName: z
      .string({
        required_error: req.t("validation.shift_name_required"),
      })
      .min(1, req.t("validation.shift_name_required")),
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
    const toMinutes = (time: string) => {
      const [h, m] = time.split(":").map(Number);
      return h * 60 + m;
    };
    if (toMinutes(data.startTime) >= toMinutes(data.endTime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.start_must_be_less_than_end"),
        path: ["startTime"],
      });
    }

    // 🔸 DB Existence Checks
    if (!(await findUserByType(data.siteId, UserType.SITES))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.site_not_found"),
        path: ["siteId"],
      });
    }

    // Check for duplicate shift name in the same site
    const existingShift = await findShiftByName(data.siteId, data.shiftName);

    if (existingShift) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.shift_name_already_exists"),
        path: ["shiftName"],
      });
    }
  });

// Now for update, extend base schema first
const updateShiftingValidator = (req: Request) =>
  baseShiftingSchema(req)
    .partial() // all fields optional
    .extend({
      shiftingId: objectIdValidator(req, "shiftingId"),
    })
    .superRefine(async (data, ctx) => {
      const shift = await shiftExists(data.shiftingId);
      if (!shift) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.shift_not_found"),
          path: ["shiftId"],
        });
      }

      // Only check if both startTime and endTime present in update payload
      if (data.startTime && data.endTime) {
        const toMinutes = (time: string) => {
          const [h, m] = time.split(":").map(Number);
          return h * 60 + m;
        };
        if (toMinutes(data.startTime) >= toMinutes(data.endTime)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.start_must_be_less_than_end"),
            path: ["startTime"],
          });
        }
      }

      // Check existence if IDs are present
      if (data.siteId && !(await findUserByType(data.siteId, UserType.SITES))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.site_not_found"),
          path: ["siteId"],
        });
      }

      // Check for duplicate shift name in the same site (excluding current shift)
      const newSiteId: any = data.siteId ?? shift.siteId;
      if (data.shiftName) {
        const existingShift = await findShiftByName(
          newSiteId,
          data.shiftName,
          data.shiftingId
        );

        if (existingShift) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.shift_name_already_exists"),
            path: ["shiftName"],
          });
        }
      }
    });

export default { shiftingValidator, updateShiftingValidator };
