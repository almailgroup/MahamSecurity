import { z } from "zod";
import { Request } from "express";

export const leaveValidator = (req: Request) =>
  z.object({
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

    totalDays: z.preprocess(
      val => val === "" ? undefined : Number(val),
      z.number({
        required_error: req.t("validation.totalDays_required"),
        invalid_type_error: req.t("validation.totalDays_invalid")
      }).positive(req.t("validation.totalDays_positive"))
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
  });


  export const approveLeaveValidator = (req: Request) =>
  z.object({
    leaveId: z.string({
      required_error: req.t("validation.leaveId_required"),
      invalid_type_error: req.t("validation.leaveId_invalid")
    }).min(1, req.t("validation.leaveId_required")),

    approvedBy: z.string({
      required_error: req.t("validation.approvedBy_required"),
      invalid_type_error: req.t("validation.approvedBy_invalid")
    }).min(1, req.t("validation.approvedBy_required"))
  });

  export const rejectLeaveValidator = (req: Request) =>
  z.object({
    leaveId: z.string({
      required_error: req.t("validation.leaveId_required"),
      invalid_type_error: req.t("validation.leaveId_invalid")
    }).min(1, req.t("validation.leaveId_required")),

    approvedBy: z.string({
      required_error: req.t("validation.approvedBy_required"),
      invalid_type_error: req.t("validation.approvedBy_invalid")
    }).min(1, req.t("validation.approvedBy_required")),

    rejectionReason: z.string({
      required_error: req.t("validation.rejectionReason_required"),
      invalid_type_error: req.t("validation.rejectionReason_invalid")
    }).min(2, req.t("validation.rejectionReason_too_short"))
  });


export default {
    leaveValidator,
    approveLeaveValidator,
    rejectLeaveValidator
};
