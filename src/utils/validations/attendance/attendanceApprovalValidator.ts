import { z } from "zod";
import { Request } from "express";
import { objectIdValidator } from "../common/commonValidator";

const approveAttendanceApprovalValidator = (req: Request) =>
  z.object({
    approvalRequestId: objectIdValidator(req, "approvalRequestId"),
  });

const rejectAttendanceApprovalValidator = (req: Request) =>
  z.object({
    approvalRequestId: objectIdValidator(req, "approvalRequestId"),
    rejectionReason: z
      .string({
        required_error: req.t("validation.rejectionReason_required"),
        invalid_type_error: req.t("validation.rejectionReason_invalid"),
      })
      .min(2, req.t("validation.rejectionReason_too_short"))
      .max(500),
  });

export default {
  approveAttendanceApprovalValidator,
  rejectAttendanceApprovalValidator,
};
