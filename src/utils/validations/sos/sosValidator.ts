import { z } from "zod";
import { Request } from "express";

export const sosAlertValidator = (req: Request) =>
  z.object({
    address: z
      .string({
        required_error: req.t("validation.address_required"),
        invalid_type_error: req.t("validation.address_string"),
      })
      .min(2, req.t("validation.address_min"))
      .max(255, req.t("validation.address_max")),
    country: z
      .string({
        required_error: req.t("validation.country_required"),
        invalid_type_error: req.t("validation.country_string"),
      })
      .min(2, req.t("validation.country_min"))
      .max(50, req.t("validation.country_max")),
    // city: z
    //   .string({
    //     invalid_type_error: req.t("validation.city_string"),
    //   })
    //   .min(2, req.t("validation.city_min"))
    //   .max(50, req.t("validation.city_max"))
    //   .optional(),

    // state: z
    //   .string({
    //     invalid_type_error: req.t("validation.state_string"),
    //   })
    //   .min(2, req.t("validation.state_min"))
    //   .max(50, req.t("validation.state_max"))
    //   .optional(),

    // street: z
    //   .string({
    //     required_error: req.t("validation.street_required"),
    //     invalid_type_error: req.t("validation.street_string"),
    //   })
    //   .min(2, req.t("validation.street_min"))
    //   .max(50, req.t("validation.street_max")),

    // zipcode: z
    //   .string({
    //     required_error: req.t("validation.zipcode_required"),
    //     invalid_type_error: req.t("validation.zipcode_string"),
    //   })
    //   .min(4, { message: req.t("validation.zipcode_min") })
    //   .max(10, { message: req.t("validation.zipcode_max") })
    //   .regex(/^[0-9A-Za-z\s-]+$/, {
    //     message: req.t("validation.zipcode_format"),
    //   }),

    // coordinates: z
    //   .array(z.number(), {
    //     required_error: req.t("validation.coordinates_required"),
    //     invalid_type_error: req.t("validation.coordinates_array_invalid"),
    //   })
    //   .length(2, req.t("validation.coordinates_length")),
    message: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.message_required"),
      })
        .min(2, req.t("validation.message_too_short"))
    ).optional()
  });


export const sosResponseValidator = (req: Request) =>
  z.object({
    message: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.message_required"),
      })
        .min(2, req.t("validation.message_too_short"))
        .max(255, req.t("ticket.msg_too_long"))
    ),
    sosId: z.string({
      required_error: req.t("validation.sos_id_required"),
    }).optional()
  });

export default {
  sosAlertValidator,
  sosResponseValidator,
};
