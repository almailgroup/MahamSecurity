import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";
import moment from "moment";
// 🔹 Base Schema
const baseSchedulingSchema = (req: Request) =>
  z.object({
    siteId: objectIdValidator(req, "siteId"),
    shiftId: objectIdValidator(req, "shiftingId"),
    guardId: objectIdValidator(req, "guardId"),
    fromDate: z.string({
      required_error: req.t("validation.from_date_required"),
    }),
    toDate: z.string({ required_error: req.t("validation.to_date_required") }),
    instructions: z.array(objectIdValidator(req, "instructionId")).default([]),
  });

function validateDateRange(
  req: Request,
  data: { fromDate?: string; toDate?: string },
  ctx: z.RefinementCtx
) {
  const today = moment().startOf("day").utc().valueOf();
  const utcFromDate = moment(data.fromDate).startOf("day").utc().toDate();
  const utcToDate = moment(data.toDate).endOf("day").utc().toDate();
  const from = utcFromDate ? utcFromDate.getTime() : null;
  const to = utcToDate ? utcToDate.getTime() : null;
  
  if (from !== null && isNaN(from)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.invalid_date_format"),
      path: ["fromDate"],
    });
  } else if (from !== null && from < today) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.from_date_must_be_future"),
      path: ["fromDate"],
    });
  }

  if (to !== null && isNaN(to)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.invalid_date_format"),
      path: ["toDate"],
    });
  } else if (to !== null && to < today) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.to_date_must_be_future"),
      path: ["toDate"],
    });
  }

  if (from !== null && to !== null && from > to) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.from_must_be_less_than_to"),
      path: ["fromDate"],
    });
  }
}

//  Create Validator
const schedulingValidator = (req: Request) =>
  baseSchedulingSchema(req).superRefine(async (data, ctx) => {
    validateDateRange(req, data, ctx);
  });

// Update Validator
const updateSchedulingValidator = (req: Request) =>
  baseSchedulingSchema(req)
    .partial() // all fields optional
    .extend({
      schedulingId: objectIdValidator(req, "schedulingId"),
    })
    .superRefine(async (data, ctx) => {
      // Only validate if at least one date is present
      if (data.fromDate || data.toDate) {
        // validateDateRange(req, data, ctx);
      }
    });

export default {
  schedulingValidator,
  updateSchedulingValidator,
};
