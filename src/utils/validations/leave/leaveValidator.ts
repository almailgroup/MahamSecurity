import { z } from "zod";
import { Request } from "express";
import { UserPayload } from "../../interface/user";
import { UserType } from "../../enum";
import { isEmpty } from "lodash";
import mongoose from "mongoose";

export const leaveValidator = (req: Request) =>
  z.object({
    _id: z.string().optional(),
    guardId: z.string().optional(),
    leaveType: z.preprocess(
      val => val === "" ? undefined : Number(val),
      z.number({
        required_error: req.t("validation.leaveType_required"),
        invalid_type_error: req.t("validation.leaveType_invalid")
      })
        .int(req.t("validation.leaveType_invalid"))
        .positive(req.t("validation.leaveType_positive"))
    ),
    startDate: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.startDate_required"),
        invalid_type_error: req.t("validation.startDate_invalid")
      }).refine((val) => !isNaN(Date.parse(val)), {
        message: req.t("validation.startDate_invalid")
      })
      //     .refine((val) => {
      //   const start = new Date(val);
      //   const today = new Date();
      //   today.setHours(0, 0, 0, 0); // normalize to midnight
      //   return start >= today;
      // }, {
      //   message: req.t("validation.startDate_past_not_allowed") // Add this key in your translation files
      // })
    ),

    endDate: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.endDate_required"),
        invalid_type_error: req.t("validation.endDate_invalid")
      }).refine((val) => !isNaN(Date.parse(val)), {
        message: req.t("validation.endDate_invalid")
      })
    ),

    durationType: z.preprocess(
      val => val === "" ? undefined : Number(val),
      z.number({
        required_error: req.t("validation.durationType_required"),
        invalid_type_error: req.t("validation.durationType_invalid")
      })
        .int(req.t("validation.durationType_invalid"))
        .refine(val => [1, 2, 3, 4].includes(val), {
          message: req.t("validation.durationType_invalid")
        })
    ),

    reason: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.reason_required"),
        invalid_type_error: req.t("validation.reason_invalid")
      })
        .min(2, req.t("validation.reason_too_short"))
        .max(300, req.t("validation.reason_too_long"))
    )
  }).refine((data) => {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    return start <= end;
  }, {
    message: req.t("validation.date_range_invalid"),
    path: ["endDate"]
  }).superRefine((data, ctx) => {
    const { userType } = req.user as UserPayload;
    if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType) && !isEmpty(data.guardId) && !mongoose.Types.ObjectId.isValid(data.guardId)) {
      ctx.addIssue({
        path: ["guardId"],
        code: z.ZodIssueCode.custom,
        message: req.t("validation.guardId_invalid")
      });
    }
    if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType) && isEmpty(data.guardId)) {
      ctx.addIssue({
        path: ["guardId"],
        code: z.ZodIssueCode.custom,
        message: req.t("validation.guardId_required")
      });
    }
  });


export const approveLeaveValidator = (req: Request) =>
  z.object({
    leaveId: z.string({
      required_error: req.t("validation.leaveId_required"),
      invalid_type_error: req.t("validation.leaveId_invalid")
    }).min(1, req.t("validation.leaveId_required")),

    status: z.preprocess(
      val => val === "" ? undefined : Number(val),
      z.number({
        required_error: req.t("validation.status_required"),
        invalid_type_error: req.t("validation.status_invalid")
      })
        .int(req.t("validation.status_invalid"))
        .refine(val => [1, 2, 3].includes(val), {
          message: req.t("validation.status_invalid")
        })
    ),

    rejectionReason: z.string().optional()
  }).superRefine((data, ctx) => {
    if (data.status === 3) { // 3 = REJECTED
      if (!data.rejectionReason || data.rejectionReason.trim().length === 0) {
        ctx.addIssue({
          path: ["rejectionReason"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.rejectionReason_required")
        });
      } else if (data.rejectionReason.trim().length < 2) {
        ctx.addIssue({
          path: ["rejectionReason"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.rejectionReason_too_short")
        });
      }
    }
  });


export default {
  leaveValidator,
  approveLeaveValidator
};
