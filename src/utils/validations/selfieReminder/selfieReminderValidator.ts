import { z } from "zod";
import { Request } from "express";
import {
  objectIdValidator,
  uploadRelativePathValidator,
} from "../common/commonValidator";

export const sendSelfieReminderValidator = (req: Request) =>
  z.object({
    guardId: objectIdValidator(req, "guardId"),
  });

export const uploadSelfieReminderValidator = (req: Request) =>
  z.object({
    selfieReminderId: objectIdValidator(req, "selfieReminderId"),
    // Must be relative fileKey from /upload/get-upload-signed-url (e.g. images/….jpg), not a full URL
    selfieImage: uploadRelativePathValidator(req, "validation.image_required").refine(
      (val) => !/^(https?:|data:|blob:|s3:)/i.test(val) && !val.includes("://"),
      { message: req.t("validation.image_required") }
    ),
    // GeoJSON order: [longitude, latitude]
    coordinates: z
      .array(z.number(), {
        required_error: req.t("validation.coordinates_required"),
        invalid_type_error: req.t("validation.coordinates_array_invalid"),
      })
      .length(2, req.t("validation.coordinates_length")),
  });

export default {
  sendSelfieReminderValidator,
  uploadSelfieReminderValidator,
};
