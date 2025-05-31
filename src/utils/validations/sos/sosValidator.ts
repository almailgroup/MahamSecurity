  import { z } from "zod";
  import { Request } from "express";
import { UserType } from "../../enum";

  // Helper to handle empty values
  const preprocessEmptyToUndefined = (val: unknown) =>
    val === "" || val === null ? undefined : val;

  export const sosValidator = (req: Request) =>
    z.object({
      alertType: z
        .preprocess(preprocessEmptyToUndefined, z.string())
        .optional()
        .default("emergency")
        .refine((val) => val === "emergency", {
          message: req.t("validation.invalid_alert_type") || "Invalid alert type",
        }),

      alertTime: z
        .preprocess(preprocessEmptyToUndefined, z.coerce.date())
        .optional(),

      address: z
        .string({
          invalid_type_error: req.t("validation.address_string"),
        })
        .min(2, req.t("validation.address_min"))
        .max(255, req.t("validation.address_max"))
        .optional(),
      city: z
        .string({
          invalid_type_error: req.t("validation.city_string"),
        })
        .min(2, req.t("validation.city_min"))
        .max(50, req.t("validation.city_max"))
        .optional(),
      state: z
        .string({
          invalid_type_error: req.t("validation.state_string"),
        })
        .min(2, req.t("validation.state_min"))
        .max(50, req.t("validation.state_max"))
        .optional(),
      country: z
        .string({
          invalid_type_error: req.t("validation.country_string"),
        })
        .min(2, req.t("validation.country_min"))
        .max(50, req.t("validation.country_max"))
        .optional(),
      street: z
        .string({
          invalid_type_error: req.t("validation.street_string"),
        })
        .min(2, req.t("validation.street_min"))
        .max(50, req.t("validation.street_max"))
        .optional(),
      zipcode: z
        .string({
          invalid_type_error: req.t("validation.zipcode_string"),
        })
        .min(4, { message: req.t("validation.zipcode_min") })
        .max(10, { message: req.t("validation.zipcode_max") })
        .regex(/^[0-9A-Za-z\s-]+$/, {
          message: req.t("validation.zipcode_format"),
        })
        .optional(),

      location: z.object({
        coordinates: z
          .array(z.number(), {
            required_error: req.t("validation.coordinates_required"),
          })
          .length(2, {
            message: req.t("validation.coordinates_invalid_length") || "Coordinates must be a [lng, lat] pair",
          }),
      }),

      notes: z
        .preprocess(preprocessEmptyToUndefined, z.string())
        .optional(),
    });

export const notificationValidator = (req: Request) =>
  z.object({
    userId: z
      .string({
        required_error: req.t("validation.user_id_required"),
        invalid_type_error: req.t("validation.user_id_string"),
      })
      .min(1, req.t("validation.user_id_required")),

    userType: z
      .number({
        required_error: req.t("validation.user_type_required"),
        invalid_type_error: req.t("validation.user_type_number"),
      })
      .refine((val) => Object.values(UserType).includes(val), {
        message: req.t("validation.user_type_invalid") || "Invalid user type",
      }),

    title: z
      .string({
        required_error: req.t("validation.title_required"),
        invalid_type_error: req.t("validation.title_string"),
      })
      .min(1, req.t("validation.title_required")),

    senderType: z
      .number({
        required_error: req.t("validation.sender_type_required"),
        invalid_type_error: req.t("validation.sender_type_number"),
      })
      .refine((val) => Object.values(UserType).includes(val), {
        message: req.t("validation.sender_type_invalid") || "Invalid sender type",
      }),

    description: z
      .string({
        required_error: req.t("validation.description_required"),
        invalid_type_error: req.t("validation.description_string"),
      })
      .min(1, req.t("validation.description_required")),

    notificationType: z
      .string()
      .optional()
      .default("info")
      .refine((val) => ["alert", "warning", "info", "success"].includes(val), {
        message: req.t("validation.notification_type_invalid") || "Invalid notification type",
      }),
  });

  export default {
    notificationValidator,
    sosValidator,
  };
