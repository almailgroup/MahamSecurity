import { Request } from "express";
import { z } from "zod";
import { objectIdValidator } from "../common/commonValidator";
import {
  findUserByType,
  getCompanyId,
  shiftExists,
  findSchedulingById,
} from "../../helper/userHelper";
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
    const site = await findUserByType(data.siteId, UserType.SITES);
    if (!site) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.site_not_found"),
        path: ["siteId"],
      });
    }

    const shift = await shiftExists(data.shiftId);
    if (!shift) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.shift_not_found"),
        path: ["shiftId"],
      });
    }

    const guard = await findUserByType(data.guardId, UserType.GUARD);
    if (!guard) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.guard_not_found"),
        path: ["guardId"],
      });
    }

    // 🔸 Additional Match Check for Company & Site (if both site and shift exist)
    const companyId = await getCompanyId(req);
    if (shift && site) {
      if (
        shift?.companyId?.toString() !== companyId?.toString() ||
        shift?.siteId?.toString() !== data.siteId
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.shift_site_company_mismatch"),
          path: ["shiftId"],
        });
      }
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

// 🔹 Cancel Validator
const cancelSchedulingValidator = (req: Request) =>
  z
    .object({
      schedulingId: objectIdValidator(req, "schedulingId"),
    })
    .superRefine(async (data, ctx) => {
      const companyId = await getCompanyId(req);
      const scheduling = await findSchedulingById(data.schedulingId, companyId);

      if (!scheduling) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.scheduling_not_found"),
          path: ["schedulingId"],
        });
        return;
      }

      // Check if scheduling is already cancelled
      if (scheduling.isCancel === 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.scheduling_already_cancelled"),
          path: ["schedulingId"],
        });
        return;
      }

      // Check if scheduling is in the past
      const currentDate = new Date();
      if (new Date(scheduling.fromDate) < currentDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("scheduling.Cannot_cancel_past_scheduling"),
          path: ["schedulingId"],
        });
      }
    });

export default {
  schedulingValidator,
  updateSchedulingValidator,
  cancelSchedulingValidator,
};
