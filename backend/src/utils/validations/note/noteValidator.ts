import { z } from "zod";
import { Request } from "express";
import { isEmpty } from "lodash";
import mongoose from "mongoose";

const documentItemSchema = z.object({
  name:      z.string().optional(),
  path:      z.string().optional(),   // upload endpoint returns "path"
  fileUrl:   z.string().optional(),   // some clients send "fileUrl"
  url:       z.string().optional(),   // fallback
  type:      z.string().optional(),
  size:      z.union([z.string(), z.number()]).optional(),
  thumbnail: z.string().nullable().optional(),
  description: z.string().optional(),
});

export const noteCreteAndUpdateValidator = (req: Request) =>
  z.object({
    noteId:             z.string().optional(),
    title: z
      .string()
      .min(1, req.t("note.title_required"))
      .max(255, req.t("note.title_max")),
    description:        z.string().optional(),
    date:               z.string().optional(),
    document:           z.array(documentItemSchema).optional(),   // images + files both
  }).superRefine((data, ctx) => {
    if (!isEmpty(data.noteId) && !mongoose.Types.ObjectId.isValid(data.noteId)) {
      ctx.addIssue({
        path: ["noteId"],
        code: z.ZodIssueCode.custom,
        message: req.t("note.noteId_invalid"),
      });
    }
  });

export default {
  noteCreteAndUpdateValidator,
};
