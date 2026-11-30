import { z } from "zod";
import { Request } from "express";
import mongoose from "mongoose";

const objectId = (req: Request) =>
  z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: req.t("validation.invalid_id"),
  });

export const assignPeerVerificationValidator = (req: Request) =>
  z.object({
    siteId: objectId(req),
    guardId: objectId(req),
    colleagueIds: z
      .array(objectId(req))
      .min(1, req.t("peer_verification.colleagues_required"))
      .max(20, req.t("peer_verification.too_many_colleagues")),
    deadlineMinutes: z.coerce
      .number()
      .int()
      .min(5, req.t("peer_verification.deadline_range"))
      .max(240, req.t("peer_verification.deadline_range"))
      .optional(),
  });

export const reassignPeerVerificationValidator = (req: Request) =>
  z.object({
    colleagueIds: z
      .array(objectId(req))
      .min(1, req.t("peer_verification.colleagues_required"))
      .max(20, req.t("peer_verification.too_many_colleagues")),
    deadlineMinutes: z.coerce
      .number()
      .int()
      .min(5, req.t("peer_verification.deadline_range"))
      .max(240, req.t("peer_verification.deadline_range"))
      .optional(),
  });

export const closePeerVerificationValidator = (req: Request) =>
  z.object({
    reviewNote: z
      .string()
      .trim()
      .max(500, req.t("peer_verification.review_note_too_long"))
      .optional(),
  });

export const submitPeerVerificationValidator = (req: Request) =>
  z
    .object({
      peerVerificationId: objectId(req),
      photo: z.string().trim().optional(),
      note: z
        .string()
        .trim()
        .max(500, req.t("peer_verification.submit_note_too_long"))
        .optional(),
      coordinates: z
        .array(z.number(), {
          required_error: req.t("validation.coordinates_required"),
          invalid_type_error: req.t("validation.coordinates_array_invalid"),
        })
        .length(2, req.t("validation.coordinates_length"))
        .refine(
          (coords) => {
            const longitude = coords[0];
            const latitude = coords[1];
            return (
              Number.isFinite(latitude) &&
              Number.isFinite(longitude) &&
              latitude >= -90 &&
              latitude <= 90 &&
              longitude >= -180 &&
              longitude <= 180
            );
          },
          { message: req.t("peer_verification.coordinates_invalid") }
        ),
    })
    .superRefine((data, ctx) => {
      const photo = String(data.photo || "").trim().replace(/\\/g, "/");
      const note = String(data.note || "").trim();
      if (!photo && !note) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["photo"],
          message: req.t("peer_verification.photo_or_note_required"),
        });
        return;
      }
      if (photo) {
        const prefix = `peer-verification/${data.peerVerificationId}/`;
        if (
          /^(https?:|data:|blob:|s3:)/i.test(photo) ||
          photo.includes("://") ||
          !photo.startsWith(prefix) ||
          photo.includes("..") ||
          !/\.(jpe?g|png|webp)$/i.test(photo)
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["photo"],
            message: req.t("peer_verification.invalid_photo_path"),
          });
        }
      }
    });

export default {
  assignPeerVerificationValidator,
  reassignPeerVerificationValidator,
  closePeerVerificationValidator,
  submitPeerVerificationValidator,
};
