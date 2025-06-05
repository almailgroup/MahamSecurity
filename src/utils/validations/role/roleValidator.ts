import { z } from "zod";
import mongoose from "mongoose";
import { Request } from "express";

export const adminRoleValidator = (req: Request) =>
  z.object({
    roleName: z
      .string({ required_error: req.t("role.roleName_required") })
      .min(1, req.t("role.roleName_required")),
    permissionIds: z
      .array(
        z.string().refine(
          (id) => mongoose.Types.ObjectId.isValid(id),
          { message: req.t("role.permissionIds_invalid") }
        )
      )
      .min(1, req.t("role.permissionIds_required"))
      .optional(),
  });

export default {
  adminRoleValidator,
};
