import { z } from "zod";
import { Request } from "express";
import { Permission } from "../../../models/permissionModel";

export const adminPermissionValidator = (req: Request) =>

  z.object({
    permissionName: z
      .string({ required_error: req.t("permission.permissionName_required") })
      .min(1, req.t("permission.permissionName_required"))
      .superRefine(async (permissionName, ctx) => {
        const userId = req.user?._id;
        const exists = await Permission.findOne({
          permissionName: { $regex: `^${permissionName}$`, $options: "i" },
          userId,
          isDeleted: 0,
        });
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("permission.Permission_name_already_exists"),
          });
        }
      }),
    showName: z
      .string({ required_error: req.t("permission.showName_required") })
      .min(1, req.t("permission.showName_required")),
    moduleName: z
      .string({ required_error: req.t("permission.moduleName_required") })
      .min(1, req.t("permission.moduleName_required")),
  });

export default {
  adminPermissionValidator,
};
