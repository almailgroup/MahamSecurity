import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";
import { findUserByType, shiftExists } from "../../helper/userHelper";
import { UserType } from "../../enum";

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
  });

// 🔹 Create Validator
const schedulingValidator = (req: Request) =>
  baseSchedulingSchema(req).superRefine(async (data, ctx) => {
    const from = new Date(data.fromDate).getTime();
    const to = new Date(data.toDate).getTime();
    if (isNaN(from) || isNaN(to)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.invalid_date_format"),
        path: ["fromDate"],
      });
    } else if (from > to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.from_must_be_less_than_to"),
        path: ["fromDate"],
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

    if (!(await shiftExists(data.shiftId))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.shift_not_found"),
        path: ["shiftId"],
      });
    }

    if (!(await findUserByType(data.guardId, UserType.GUARD))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.guard_not_found"),
        path: ["guardId"],
      });
    }
  });

// 🔹 Update Validator
const updateSchedulingValidator = (req: Request) =>
  baseSchedulingSchema(req)
    .partial() // all fields optional
    .extend({
      schedulingId: objectIdValidator(req, "schedulingId"),
    })
    .superRefine(async (data, ctx) => {
      if (data.fromDate && data.toDate) {
        const from = new Date(data.fromDate).getTime();
        const to = new Date(data.toDate).getTime();
        if (isNaN(from) || isNaN(to)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.invalid_date_format"),
            path: ["fromDate"],
          });
        } else if (from > to) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("validation.from_must_be_less_than_to"),
            path: ["fromDate"],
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

      if (data.shiftId && !(await shiftExists(data.shiftId))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.shift_not_found"),
          path: ["shiftId"],
        });
      }

      if (
        data.guardId &&
        !(await findUserByType(data.guardId, UserType.GUARD))
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.guard_not_found"),
          path: ["guardId"],
        });
      }
    });

export default {
  schedulingValidator,
  updateSchedulingValidator,
};
