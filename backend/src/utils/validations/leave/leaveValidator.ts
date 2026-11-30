import { z } from "zod";
import { Request } from "express";
import { UserPayload } from "../../interface/user";
import { LeaveDurationType, LeaveStatus, UserType } from "../../enum";
import { isEmpty } from "lodash";
import mongoose from "mongoose";
import { objectIdValidator } from "../common/commonValidator";

const leaveDurationTypeValues = Object.values(LeaveDurationType).filter(
  (value): value is LeaveDurationType => typeof value === "number"
);

const isLeaveDurationType = (value: number): value is LeaveDurationType =>
  leaveDurationTypeValues.includes(value as LeaveDurationType);

const approveLeaveStatusValues = [
  LeaveStatus.PENDING,
  LeaveStatus.APPROVED,
  LeaveStatus.REJECTED,
] as const;

const bulkApproveLeaveStatusValues = [LeaveStatus.APPROVED, LeaveStatus.REJECTED] as const;

export const leaveValidator = (req: Request) =>
  z.object({
    _id: z.string().optional(),
    /** Subject User id (Employee / Guard or Site Supervisor). */
    assigneeId: z.string().optional(),
    companyLeaveTypeId: objectIdValidator(req, "companyLeaveTypeId"),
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
          if (!item.durationType || !isLeaveDurationType(item.durationType)) {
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
    const subjectId = data.assigneeId;

    if (
      [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR].includes(userType) &&
      !isEmpty(subjectId) &&
      !mongoose.Types.ObjectId.isValid(subjectId!)
    ) {
      ctx.addIssue({
        path: ["assigneeId"],
        code: z.ZodIssueCode.custom,
        message: req.t("validation.guardId_invalid")
      });
    }
    // Company/role always need a subject; Site Supervisor may omit for self-leave.
    if (
      [UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType) &&
      isEmpty(subjectId)
    ) {
      ctx.addIssue({
        path: ["assigneeId"],
        code: z.ZodIssueCode.custom,
        message: req.t("validation.guardId_required")
      });
    }

    const { attachments, removeAttachments } = req.body as {
      attachments?: unknown;
      removeAttachments?: unknown;
    };

    if (attachments !== undefined && attachments !== null && !Array.isArray(attachments)) {
      ctx.addIssue({
        path: ["attachments"],
        code: z.ZodIssueCode.custom,
        message: req.t("leave.attachments_must_be_array"),
      });
    }

    if (
      removeAttachments !== undefined &&
      removeAttachments !== null &&
      !Array.isArray(removeAttachments)
    ) {
      ctx.addIssue({
        path: ["removeAttachments"],
        code: z.ZodIssueCode.custom,
        message: req.t("leave.remove_attachments_must_be_array"),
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
        .refine((val): val is (typeof approveLeaveStatusValues)[number] =>
          approveLeaveStatusValues.includes(val as (typeof approveLeaveStatusValues)[number]), {
          message: req.t("validation.status_invalid")
        })
    ),

    rejectionReason: z.string().optional()
  }).superRefine((data, ctx) => {
    if (data.status === LeaveStatus.REJECTED) {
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

export const leaveEditValidator = (req: Request) =>
  z.object({
    companyLeaveTypeId: objectIdValidator(req, "companyLeaveTypeId", true).optional(),
    leaveDate: z
      .array(
        z.object({
          date: z.string(),
          durationType: z
            .number()
            .int()
            .refine(isLeaveDurationType, req.t("validation.durationType_invalid")),
        })
      )
      .min(1, req.t("validation.required")),
    reason: z.string().min(2).max(300).optional(),
  });

export const leaveCancelValidator = (req: Request) =>
  z.object({}).superRefine((_data, ctx) => {
    const leaveIdParam = req.params.leaveId;
    const leaveId = Array.isArray(leaveIdParam) ? leaveIdParam[0] : leaveIdParam;
    if (!leaveId || !mongoose.Types.ObjectId.isValid(leaveId)) {
      ctx.addIssue({
        path: ["leaveId"],
        code: z.ZodIssueCode.custom,
        message: req.t("validation.leaveId_invalid"),
      });
    }
  });

export const bulkApproveLeaveValidator = (req: Request) =>
  z.object({
    leaves: z.array(z.object({
      leaveId: z.string({
        required_error: req.t("validation.leaveId_required"),
        invalid_type_error: req.t("validation.leaveId_invalid")
      }).min(1, req.t("validation.leaveId_required")),

      status: z
        .number({ required_error: req.t("validation.status_required") })
        .int()
        .int(req.t("validation.status_invalid"))
        .refine((val): val is (typeof bulkApproveLeaveStatusValues)[number] =>
          bulkApproveLeaveStatusValues.includes(val as (typeof bulkApproveLeaveStatusValues)[number]), {
          message: req.t("validation.status_invalid"),
        }),

      rejectionReason: z.string().optional()
    }), { required_error: req.t("leave.Leaves_required") }).min(1, req.t("validation.leave_array_required"))
  }).superRefine((data, ctx) => {
    data.leaves.forEach((leave, index) => {
      if (leave.status === LeaveStatus.REJECTED && (!leave.rejectionReason || leave.rejectionReason.trim().length < 2)) {
        ctx.addIssue({
          path: ["leaves", index, "rejectionReason"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.rejectionReason_required")
        });
      }
    });
  });

export default {
  leaveValidator,
  approveLeaveValidator,
  leaveEditValidator,
  leaveCancelValidator,
  bulkApproveLeaveValidator
};
