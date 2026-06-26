import { z } from "zod";
import { Request } from "express";
import { checkValidPhoneNumber } from "../../helper/commonHelper";
import { mobileExistsForOtherUser } from "../../helper/userHelper";

const sendOtpToOldCredentialValidator = (req: Request) =>
  z.object({
    type: z
      .number({ required_error: req.t("validation.type_required") })
      .int()
      .min(1)
      .max(2),
  });

const changeCredentialValidator = (req: Request) =>
  z
    .object({
      type: z
        .number({ required_error: req.t("validation.type_required") })
        .int()
        .min(1)
        .max(2),
      token: z
        .string({ required_error: req.t("validation.token_required") })
        .min(1, req.t("validation.token_required")),
      mobile: z.string().optional(),
      email: z.string().trim().optional(),
      // email: z.string().email(req.t("validation.invalid_email")).optional(),
    })
    .superRefine(async (data, ctx: any) => {
      if (data?.type == 1 && !data?.mobile) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_required"),
        });
      }
      if (data?.type == 1 && data?.mobile && data.mobile.length < 8) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_min"),
        });
      }
      if (data?.type == 1 && data?.mobile && data.mobile.length > 20) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_max"),
        });
      }
      if (data.type === 2) {
        // Validate email only
        if (!data.email) {
          ctx.addIssue({
            path: ["email"],
            message: req.t("validation.email_required"),
          });
        } else {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(data.email)) {
            ctx.addIssue({
              path: ["email"],
              message: req.t("validation.invalid_email"),
            });
          }
        }
      }

      if (data?.type == 1 && data?.mobile) {
        const existingMobile = await mobileExistsForOtherUser(data.mobile);
        if (existingMobile) {
          ctx.addIssue({
            path: ["mobile"],
            message: req.t("validation.mobile_already_exist"),
          });
        }

        const phoneCheck = checkValidPhoneNumber(data.mobile);
        if (!phoneCheck) {
          ctx.addIssue({
            path: ["mobile"],
            message: req.t("validation.mobile_invalid"),
          });
        }
      }
    });

const accountDeleteRequestApprovalRejectValidator = (req: Request) =>
  z.object({
    requestId: z
      .string({ required_error: req.t("validation.id_required") })
      .min(1, req.t("validation.id_required")),
    status: z
      .number({ required_error: req.t("validation.status_required") })
      .int()
      .min(2)
      .max(3),
    rejectReason: z.string().optional(),
  })
  .superRefine((data, ctx: any) => {
    if (data.status === 3 && (!data.rejectReason || !data.rejectReason.trim())) {
      ctx.addIssue({
        path: ["rejectReason"],
        message: req.t("validation.reject_reason_required") || "Reject reason is required",
      });
    }
  });

export default {
  sendOtpToOldCredentialValidator,
  changeCredentialValidator,
  accountDeleteRequestApprovalRejectValidator,
};
