import { z } from "zod";
import mongoose from "mongoose";
import { Request } from "express";
import { Role } from "../../../models/roleModel";

export const adminRoleValidator = (req: Request) =>
  z.object({
    roleName: z
      .string({ required_error: req.t("role.roleName_required") })
      .min(1, req.t("role.roleName_required"))
    .superRefine(async (roleName, ctx) => {
        const userId = req.user?._id 
        const exists = await Role.findOne({
          roleName: { $regex: `^${roleName}$`, $options: "i" },
          userId: userId,
          isDeleted: 0,
        });
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.role_name_already_exists"),
          });
        }
      }),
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
