import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";
import moment from "moment-timezone";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../helper/userHelper";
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

async function validateDateRange(
  req: Request,
  data: { fromDate?: string; toDate?: string },
  ctx: z.RefinementCtx
) {
  const companyId: any = await getCompanyId(req);
  const companyTimezone = await getCompanyAttendanceTimezone(companyId);
  const today = moment.tz(companyTimezone).startOf("day").utc().valueOf();
  const fromValue = data.fromDate
    ? moment.tz(data.fromDate, companyTimezone).startOf("day").utc().valueOf()
    : null;
  const toValue = data.toDate
    ? moment.tz(data.toDate, companyTimezone).endOf("day").utc().valueOf()
    : null;
  
  if (fromValue !== null && isNaN(fromValue)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.invalid_date_format"),
      path: ["fromDate"],
    });
  } else if (fromValue !== null && fromValue < today) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.from_date_must_be_future"),
      path: ["fromDate"],
    });
  }

  if (toValue !== null && isNaN(toValue)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.invalid_date_format"),
      path: ["toDate"],
    });
  } else if (toValue !== null && toValue < today) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.to_date_must_be_future"),
      path: ["toDate"],
    });
  }

  if (fromValue !== null && toValue !== null && fromValue > toValue) {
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
    await validateDateRange(req, data, ctx);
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
        await validateDateRange(req, data, ctx);
      }
    });

export default {
  schedulingValidator,
  updateSchedulingValidator,
};
