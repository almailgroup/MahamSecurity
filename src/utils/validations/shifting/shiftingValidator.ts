import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";
import { findShiftById, findShiftByName } from "../../helper/userHelper";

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
      .regex(/^[a-zA-Z0-9\s:_().-]+$/, {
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
    const existing = await findShiftByName(siteManagementId, data.shiftName);
    if (existing) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.shift_name_already_exists"),
        path: ["shiftName"],
      });

    }
    if (data.startTime === data.endTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.start_time_and_end_time_cannot_be_same"),
        path: ["endTime"],
      });
    }
    // const toMinutes = (time: string) => {
    //   const [h, m] = time.split(":").map(Number);
    //   return h * 60 + m;
    // };
    // if (toMinutes(data.startTime) >= toMinutes(data.endTime)) {
    //   ctx.addIssue({
    //     code: z.ZodIssueCode.custom,
    //     message: req.t("validation.start_must_be_less_than_end"),
    //     path: ["startTime"],
    //   });
    // }
  });

// Now for update, extend base schema first
const updateShiftingValidator = (req: Request) =>
  baseShiftingSchema(req)
    .partial() // all fields optional
    .extend({
      shiftingId: objectIdValidator(req, "shiftingId"),
    })
    .superRefine(async (data, ctx) => {
      const shif = await findShiftById(data?.shiftingId)
      if (data.shiftName) {
        const existing = await findShiftByName(
          data?.siteManagementId ||
            data?.siteId ||
            (shif as any)?.siteManagementId,
          data.shiftName,
          data.shiftingId
        );
        if (existing) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.shift_name_already_exists"),
            path: ["shiftName"],
          });
        }
      }
      if (data.startTime && data.endTime && data.startTime === data.endTime) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.start_time_and_end_time_cannot_be_same"),
          path: ["endTime"],
        });
      }
      // Only check if both startTime and endTime present in update payload
      // if (data.startTime && data.endTime) {
      //   const toMinutes = (time: string) => {
      //     const [h, m] = time.split(":").map(Number);
      //     return h * 60 + m;
      //   };
      //   if (toMinutes(data.startTime) >= toMinutes(data.endTime)) {
      //     ctx.addIssue({
      //       code: z.ZodIssueCode.custom,
      //       message: req.t("validation.start_must_be_less_than_end"),
      //       path: ["startTime"],
      //     });
      //   }
      // }
    });

export default { shiftingValidator, updateShiftingValidator };
