import { z } from "zod";
import { Request } from "express";
import { isEmpty } from "lodash";
import mongoose from "mongoose";

export const noteCreteAndUpdateValidator = (req: Request) =>
  z.object({
    noteId: z.string().optional(),
    title: z
      .string()
      .min(1, req.t("note.title_required"))
      .max(255, req.t("note.title_max")),
  }).superRefine((data, ctx) => {
    if (!isEmpty(data.noteId) && !mongoose.Types.ObjectId.isValid(data.noteId)) {
      ctx.addIssue({
        path: ["noteId"],
        code: z.ZodIssueCode.custom,
        message: req.t("note.noteId_invalid")
      });
    }
  });

export default {
  noteCreteAndUpdateValidator,
};
