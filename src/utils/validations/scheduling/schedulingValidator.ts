import { Request } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import { objectIdValidator } from "../common/commonValidator";
import moment from "moment-timezone";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../helper/userHelper";
import { Scheduling } from "../../../models/schedulingModel";
import { UserType } from "../../enum";

const assigneeUserTypeSchema = (req: Request) =>
  z
    .coerce
    .number({
      invalid_type_error: req.t("validation.assignee_user_type_invalid") || "Invalid assignee type",
    })
    .refine((v) => v === UserType.GUARD || v === UserType.SITE_SUPERVISOR, {
      message: req.t("validation.assignee_user_type_invalid") || "Invalid assignee type",
    })
    .optional();

// 🔹 Base Schema
const baseSchedulingSchema = (req: Request) =>
  z.object({
    siteId: objectIdValidator(req, "siteId").optional(),
    siteManagementId: objectIdValidator(req, "siteManagementId").optional(),
    shiftId: objectIdValidator(req, "shiftingId"),
    /** Subject User id (Employee / Guard or Site Supervisor). */
    assigneeId: objectIdValidator(req, "assigneeId").optional(),
    assigneeUserType: assigneeUserTypeSchema(req),
    fromDate: z.string({
      required_error: req.t("validation.from_date_required"),
    }),
    toDate: z.string({ required_error: req.t("validation.to_date_required") }),
    instructions: z.array(objectIdValidator(req, "instructionId")).default([]),
  });

type DateRangeValidationOptions = {
  skipFromFutureCheck?: boolean;
  skipToFutureCheck?: boolean;
};

function isSameSchedulingDay(
  dateValue: string | Date,
  storedDate: Date,
  timezone: string,
  boundary: "start" | "end"
) {
  const submitted =
    boundary === "start"
      ? moment.tz(dateValue, timezone).startOf("day")
      : moment.tz(dateValue, timezone).endOf("day");
  const stored = moment(storedDate).tz(timezone);
  const normalizedStored =
    boundary === "start" ? stored.clone().startOf("day") : stored.clone().endOf("day");
  return submitted.isSame(normalizedStored, "day");
}

async function validateDateRange(
  req: Request,
  data: { fromDate?: string; toDate?: string },
  ctx: z.RefinementCtx,
  options?: DateRangeValidationOptions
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
  } else if (fromValue !== null && fromValue < today && !options?.skipFromFutureCheck) {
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
  } else if (toValue !== null && toValue < today && !options?.skipToFutureCheck) {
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

async function getUpdateDateRangeOptions(
  req: Request,
  data: { schedulingId?: string; fromDate?: string; toDate?: string }
): Promise<DateRangeValidationOptions | undefined> {
  if (!data.schedulingId) return undefined;

  const companyId: any = await getCompanyId(req);
  const companyTimezone = await getCompanyAttendanceTimezone(companyId);
  const scheduling = await Scheduling.findOne({
    _id: new Types.ObjectId(data.schedulingId),
    companyId: new Types.ObjectId(companyId),
    isDeleted: 0,
  });

  if (!scheduling) return undefined;

  const options: DateRangeValidationOptions = {};

  // Edit: past from/to date unchanged → allow update without future-date error
  if (data.fromDate && isSameSchedulingDay(data.fromDate, scheduling.fromDate, companyTimezone, "start")) {
    options.skipFromFutureCheck = true;
  }
  if (data.toDate && isSameSchedulingDay(data.toDate, scheduling.toDate, companyTimezone, "end")) {
    options.skipToFutureCheck = true;
  }

  return options;
}

//  Create Validator
const schedulingValidator = (req: Request) =>
  baseSchedulingSchema(req)
    .superRefine(async (data, ctx) => {
      if (!data.assigneeId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.guardId_required") || "Assignee is required",
          path: ["assigneeId"],
        });
      }
      const siteManagementId = data.siteManagementId || data.siteId;
      if (!siteManagementId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.siteId_required") || "Site is required",
          path: ["siteManagementId"],
        });
      }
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
      if (!data.fromDate && !data.toDate) return;

      const dateOptions = await getUpdateDateRangeOptions(req, data);
      await validateDateRange(req, data, ctx, dateOptions);
    });

const timeHHmm = (req: Request) =>
  z
    .string({ required_error: req.t("validation.time_required") || "Time is required" })
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, {
      message: req.t("validation.time_format") || "Time must be in HH:mm format.",
    });

const changePeriodSchedulingValidator = (req: Request) =>
  z
    .object({
      assigneeIds: z.array(objectIdValidator(req, "assigneeId")).optional(),
      schedulingId: objectIdValidator(req, "schedulingId").optional(),
      siteId: objectIdValidator(req, "siteId").optional(),
      siteManagementId: objectIdValidator(req, "siteManagementId").optional(),
      assigneeUserType: assigneeUserTypeSchema(req),
      fromDate: z.string({ required_error: req.t("validation.from_date_required") }),
      toDate: z.string({ required_error: req.t("validation.to_date_required") }),
      startTime: timeHHmm(req),
      endTime: timeHHmm(req),
      shiftName: z
        .string()
        .trim()
        .max(55)
        .optional()
        .or(z.literal("")),
      instructions: z.array(objectIdValidator(req, "instructionId")).optional().default([]),
    })
    .superRefine(async (data, ctx) => {
      if (!data.assigneeIds?.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.guard_required") || "Select at least one employee",
          path: ["assigneeIds"],
        });
      }
      await validateDateRange(req, data, ctx);
      // Overnight shifts (e.g. 21:00 → 07:00) are allowed; only identical times are invalid.
      if (data.startTime === data.endTime) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            req.t("validation.start_time_and_end_time_cannot_be_same") ||
            "Start time and end time cannot be the same",
          path: ["endTime"],
        });
      }
    });

export default {
  schedulingValidator,
  updateSchedulingValidator,
  changePeriodSchedulingValidator,
};
