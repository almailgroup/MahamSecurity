import { z } from "zod";
import { Request } from "express";
import { UserPayload } from "../../interface/user";
import { UserType } from "../../enum";
import { isEmpty } from "lodash";
import mongoose from "mongoose";
import { objectIdValidator } from "../common/commonValidator";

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
    leaveDate: z.array(
      z.object({
        date: z.string().optional(),
        durationType: z.number().optional()
      })
    ).min(1, req.t("validation.required"))
      .transform((dates) => {
        // Move validation to transform to avoid nested paths
        const errors: { path: string[]; message: string }[] = [];

        for (const item of dates) {
          if (!item.date || isNaN(Date.parse(item.date))) {
            errors.push({
              path: ["date"],
              message: req.t("validation.date_required")
            });
          }
          if (!item.durationType || ![1, 2, 3].includes(item.durationType)) {
            errors.push({
              path: ["durationType"],
              message: req.t("validation.durationType_invalid")
            });
          }
        }

        if (errors.length > 0) {
          throw new z.ZodError(errors.map(err => ({
            code: z.ZodIssueCode.custom,
            path: err.path,
            message: err.message
          })));
        }

        // Check date range
        const sortedDates = dates.map(d => new Date(d.date!)).sort((a, b) => a.getTime() - b.getTime());
        if (sortedDates[0] > sortedDates[sortedDates.length - 1]) {
          throw new z.ZodError([{
            code: z.ZodIssueCode.custom,
            path: ["leaveDate"],
            message: req.t("validation.date_range_invalid")
          }]);
        }

        return dates;
      }),
    reason: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.reason_required"),
        invalid_type_error: req.t("validation.reason_invalid")
      })
        .min(2, req.t("validation.reason_too_short"))
        .max(300, req.t("validation.reason_too_long"))
    )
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

export const bulkApproveLeaveValidator = (req: Request) =>
  z.object({
    leaveIds: z
      .array(objectIdValidator(req, "leaveId"), { required_error: req.t("leave.leaveId_must_be_array") })
      .min(1, req.t("validation.leave_array_required")),

    status: z
      .number({ required_error: req.t("validation.status_required") })
      .int()
      .int(req.t("validation.status_invalid"))
      .refine(val => [2, 3].includes(val), {
        message: req.t("validation.status_invalid"),
      }),

    rejectionReason: z.string().optional()
  })
// .superRefine((data, ctx) => {
//   if (data.status === 3) {
//     if (!data.rejectionReason || data.rejectionReason.trim().length === 0) {
//       ctx.addIssue({
//         path: ["rejectionReason"],
//         code: z.ZodIssueCode.custom,
//         message: req.t("validation.rejectionReason_required"),
//       });
//     } else if (data.rejectionReason.trim().length < 2) {
//       ctx.addIssue({
//         path: ["rejectionReason"],
//         code: z.ZodIssueCode.custom,
//         message: req.t("validation.rejectionReason_too_short"),
//       });
//     }
//   }
// });


export default {
  leaveValidator,
  approveLeaveValidator,
  bulkApproveLeaveValidator
};
