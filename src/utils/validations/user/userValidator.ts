import { z } from "zod";
import { Request } from "express";
import { UserType } from "../../enum";

const createUserValidator = (req: Request) =>
  z
    .object({
      name: z
        .string({ required_error: req.t("validation.name_required") })
        .min(1, req.t("validation.name_required")),
      email: z
        .string({ required_error: req.t("validation.email_required") })
        .email(req.t("validation.invalid_email")),
      mobile: z.preprocess(
        (value) =>
          typeof value === "string" ? value.replace(/[\s+]/g, "") : value,
        z
          .string({ required_error: req.t("validation.mobile_required") })
          .min(8, req.t("validation.mobile_min"))
          .max(14, req.t("validation.mobile_max"))
      ),
      password: z
        .string({ required_error: req.t("validation.password_required") })
        .min(6, req.t("validation.password_min")),
      profileImage: z.string().nullable().optional(),
      userType: z.nativeEnum(UserType, {
        required_error: req.t("validation.user_type_required"),
      }),
      roleId: z.string().optional(),

      address: z
        .object({
          fullAddress: z.string({
            required_error: req.t("validation.full_address_required"),
          }),
          country: z.string({
            required_error: req.t("validation.country_required"),
          }),
          state: z.string({
            required_error: req.t("validation.state_required"),
          }),
          city: z.string({
            required_error: req.t("validation.city_required"),
          }),
          street: z.string({
            required_error: req.t("validation.street_required"),
          }),
          zipCode: z.string({
            required_error: req.t("validation.zip_required"),
          }),
        })
        .optional(),

      countryId: z.string().optional(),
      stateId: z.string().optional(),
      cityId: z.string().optional(),
    })
    .superRefine((data, ctx: any) => {
      if (
        [UserType.ADMIN,UserType.SUB_ADMIN, UserType.COMPANY].includes(data.userType)
      ) {
        ctx.addIssue({
          path: ["userType"],
          message: req.t("validation.invalid_user_type"),
        });
      }
    });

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
      mobile: z.preprocess((value) => {
        return typeof value === "string" ? value.replace(/[\s+]/g, "") : value;
      }, z.string().optional()),
      email: z.string().optional(),
      // email: z.string().email(req.t("validation.invalid_email")).optional(),
    })
    .superRefine((data, ctx: any) => {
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
      if (data?.type == 1 && data?.mobile && data.mobile.length > 14) {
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
    });

export default {
  createUserValidator,
  sendOtpToOldCredentialValidator,
  changeCredentialValidator,
};
